// Textos de las notificaciones push: qué aviso le llega a la otra persona según el cambio.
import { describe, expect, it } from 'vitest';

import { eventMessage, offsetLabel } from '../functions/push/messages';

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
  it.each([
    [0, '¡Es ahora!'],
    [30, 'En 30 min'],
    [60, 'En 1 h'],
    [180, 'En 3 h'],
    [1440, 'Mañana'],
    [10080, 'En 7 días'],
  ])('%i min antes → %s', (min, label) => expect(offsetLabel(min)).toBe(label));
});
