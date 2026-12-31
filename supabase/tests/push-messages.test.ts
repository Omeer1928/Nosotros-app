// Textos de las notificaciones push: qué aviso le llega a la otra persona según el cambio.
import { describe, expect, it } from 'vitest';

import { dueReminders, eventMessage, reminderLabel } from '../functions/push/messages';

const date = { id: 'd1', couple_id: 'c', title: 'Cena en Barranco', starts_at: '2027-01-02T01:00:00Z', status: 'proposed' };

describe('Avisos de citas', () => {
  it('nueva propuesta', () => {
    expect(eventMessage('dates', 'INSERT', date, null, 'Luis')).toEqual({ title: 'Luis te propone una cita', body: 'Cena en Barranco · toca para responder', url: '/', tag: 'date-d1' });
  });
  it('una cita creada ya aceptada no avisa', () => {
    expect(eventMessage('dates', 'INSERT', { ...date, status: 'accepted' }, null, 'Luis')).toBeNull();
  });
  it('"Otra fecha" o editar día/hora: reprogramada', () => {
    const m = eventMessage('dates', 'UPDATE', { ...date, starts_at: '2027-01-03T01:00:00Z' }, { ...date, status: 'accepted' }, 'Ana');
    expect(m?.title).toBe('Ana reprogramó la cita');
  });
  it('aceptar avisa con el nombre de quien aceptó', () => {
    expect(eventMessage('dates', 'UPDATE', { ...date, status: 'accepted' }, date, 'Ana')?.title).toBe('Ana aceptó la cita');
  });
  it('cancelar o rechazar', () => {
    expect(eventMessage('dates', 'UPDATE', { ...date, status: 'cancelled' }, { ...date, status: 'accepted' }, 'Ana')?.title).toBe('Ana canceló la cita');
  });
  it('cambiar solo notas o recordatorios no avisa', () => {
    expect(eventMessage('dates', 'UPDATE', { ...date, status: 'accepted', notes: 'x' }, { ...date, status: 'accepted' }, 'Ana')).toBeNull();
  });
  it('todas las de una misma cita comparten etiqueta (se reemplazan en el celular)', () => {
    const tags = [eventMessage('dates', 'INSERT', date, null, 'L'), eventMessage('dates', 'UPDATE', { ...date, status: 'accepted' }, date, 'A')].map((m) => m?.tag);
    expect(new Set(tags).size).toBe(1);
  });
});

describe('Avisos de recuerdos, comentarios y deseos', () => {
  it('nuevo recuerdo abre ese recuerdo', () => {
    expect(eventMessage('memories', 'INSERT', { id: 'm1', title: 'Picnic' }, null, 'Ana')).toEqual({ title: 'Ana guardó un recuerdo', body: 'Picnic', url: '/recuerdo/m1' });
  });
  it('comentario nuevo con el título del recuerdo', () => {
    const m = eventMessage('memory_comments', 'INSERT', { memory_id: 'm1', body: '¡Qué lindo día!' }, null, 'Luis', 'Picnic');
    expect(m).toEqual({ title: 'Luis comentó en "Picnic"', body: '¡Qué lindo día!', url: '/recuerdo/m1', tag: 'comments-m1' });
  });
  it('un comentario largo se acorta a 120 caracteres', () => {
    const m = eventMessage('memory_comments', 'INSERT', { memory_id: 'm1', body: 'a'.repeat(500) }, null, 'Luis', 'Picnic');
    expect(m!.body).toHaveLength(120);
    expect(m!.body.endsWith('…')).toBe(true);
  });
  it('nuevo deseo con su categoría', () => {
    expect(eventMessage('wishes', 'INSERT', { title: 'Viaje a Cusco', category: 'Viajes' }, null, 'Ana')?.body).toBe('Viaje a Cusco · Viajes');
  });
  it('tablas o cambios sin aviso devuelven null', () => {
    expect(eventMessage('wishes', 'UPDATE', { title: 'x' }, null, 'Ana')).toBeNull();
    expect(eventMessage('profiles', 'INSERT', {}, null, 'Ana')).toBeNull();
  });
});

describe('Recordatorios', () => {
  // Hora de Lima = UTC-5
  const lima = (d: number, h: number, m = 0) => new Date(Date.UTC(2026, 11, d, h + 5, m));
  const now = lima(30, 19); // 30 dic, 7:00 p. m.

  it.each([
    [lima(30, 20), 'En 1 h'], // el caso reportado: hoy dentro de una hora (antes decía "Mañana")
    [lima(30, 20, 10), 'En 1 h 10 min'],
    [lima(30, 19, 30), 'En 30 min'],
    [lima(30, 19, 1), '¡Es ahora!'],
    [lima(30, 23), 'Hoy'],
    [lima(31, 0, 30), 'Mañana'],
    [lima(31, 21), 'Mañana'],
    [lima(32, 9), 'En 2 días'], // 1 de enero
  ])('%s → %s', (start, label) => expect(reminderLabel(start, now)).toBe(label));

  it('una cita para dentro de 1 h 10 min: el de "1 día antes" se salta sin avisar', () => {
    expect(dueReminders([1440, 60], [], lima(30, 20, 10), now)).toEqual({ mark: [1440], notify: false });
  });
  it('…y 10 min después llega el de "1 h antes"', () => {
    expect(dueReminders([1440, 60], [1440], lima(30, 20, 10), lima(30, 19, 10))).toEqual({ mark: [60], notify: true });
  });
  it('a tiempo: el de 1 día antes se envía', () => {
    expect(dueReminders([1440, 60], [], lima(31, 18, 58), now)).toEqual({ mark: [1440], notify: true });
  });
  it('no repite los ya enviados', () => {
    expect(dueReminders([1440, 60], [1440, 60], lima(30, 19, 30), now)).toEqual({ mark: [], notify: false });
  });
  it('si vencen varios a la vez, se marcan todos y se avisa una sola vez', () => {
    expect(dueReminders([1440, 60, 30], [], lima(30, 19, 25), now)).toEqual({ mark: [1440, 60, 30], notify: true });
  });
});
