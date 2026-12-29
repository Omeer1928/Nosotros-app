import { describe, expect, it } from 'vitest';

import type { Couple, Profile, SpecialDate } from './database.types';
import { daysLabel, upcomingSpecialDates } from './special';

const today = new Date(2026, 11, 28, 10); // lunes 28 dic 2026

const profile = (id: string, full_name: string, birthday: string | null, nickname: string | null = null) =>
  ({ id, full_name, nickname, birthday, avatar_path: null, created_at: '' }) as unknown as Profile;

const couple = (together_since: string | null) => ({ id: 'c', user_a: 'a', user_b: 'b', together_since, how_we_met: null, created_at: '' }) as unknown as Couple;

const special = (id: string, title: string, date: string, yearly = true) =>
  ({ id, couple_id: 'c', created_by: 'a', title, kind: 'Día especial', date, yearly, notify_days: [7, 0], notified_keys: [], created_at: '' }) as unknown as SpecialDate;

describe('upcomingSpecialDates', () => {
  it('sin datos no devuelve nada', () => {
    expect(upcomingSpecialDates([], null, null, null, today)).toEqual([]);
  });

  it('agrega cumpleaños, aniversario y fechas propias ordenados por cercanía', () => {
    const me = profile('a', 'Ana Torres', '2002-05-03', 'Anita');
    const partner = profile('b', 'Luis Ramos', '2001-01-08');
    const list = upcomingSpecialDates([special('s1', 'Primer beso', '2024-01-06')], me, partner, couple('2024-09-12'), today);
    expect(list.map((u) => u.title)).toEqual(['Primer beso', 'Cumpleaños de Luis', 'Cumpleaños de Anita', 'Nuestro aniversario']);
    expect(list.map((u) => u.days)).toEqual([9, 11, 126, 258]);
    for (let i = 1; i < list.length; i++) expect(list[i].days).toBeGreaterThanOrEqual(list[i - 1].days);
  });

  it('usa el apodo si existe y si no el primer nombre', () => {
    const list = upcomingSpecialDates([], profile('a', 'Ana Torres', '2002-05-03', 'Anita'), profile('b', 'Luis Ramos', '2001-01-08'), null, today);
    expect(list.map((u) => u.title).sort()).toEqual(['Cumpleaños de Anita', 'Cumpleaños de Luis']);
  });

  it('solo las fechas propias se pueden borrar (tienen id)', () => {
    const list = upcomingSpecialDates([special('s1', 'X', '2024-01-06')], profile('a', 'Ana', '2002-05-03'), null, couple('2024-09-12'), today);
    expect(list.filter((u) => u.id).map((u) => u.id)).toEqual(['s1']);
  });

  it('una fecha de hoy cuenta 0 días y dice ¡Hoy!', () => {
    const [u] = upcomingSpecialDates([special('s', 'Hoy', '2020-12-28')], null, null, null, today);
    expect(u.days).toBe(0);
    expect(daysLabel(u.days)).toBe('¡Hoy!');
    expect(u.years).toBe(6);
  });

  it('una fecha anual que ya pasó este año salta al siguiente', () => {
    const [u] = upcomingSpecialDates([special('s', 'Ayer', '2020-12-27')], null, null, null, today);
    expect(u.next.getFullYear()).toBe(2027);
    expect(u.days).toBe(364);
  });

  it('una fecha de una sola vez que ya pasó no aparece', () => {
    expect(upcomingSpecialDates([special('s', 'Pasó', '2026-12-01', false)], null, null, null, today)).toEqual([]);
  });

  it('una fecha de una sola vez futura aparece sin años', () => {
    const [u] = upcomingSpecialDates([special('s', 'Viaje', '2027-02-14', false)], null, null, null, today);
    expect(u.days).toBe(48);
    expect(u.years).toBeNull();
  });

  it('cuenta bien los años que se cumplen', () => {
    const [u] = upcomingSpecialDates([], null, null, couple('2024-09-12'), today);
    expect(u.years).toBe(3);
  });

  it('ningún resultado tiene días negativos en todo un año', () => {
    const rows = [special('a', 'A', '2020-03-15'), special('b', 'B', '2026-07-01', false), special('c', 'C', '2027-07-01', false)];
    for (let i = 0; i < 366; i++) {
      const t = new Date(2026, 0, 1 + i, 9);
      for (const u of upcomingSpecialDates(rows, null, null, couple('2024-02-29'), t)) expect(u.days).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('daysLabel', () => {
  it.each([
    [0, '¡Hoy!'],
    [1, 'Mañana'],
    [2, 'En 2 días'],
    [30, 'En 30 días'],
  ])('%i → %s', (d, label) => expect(daysLabel(d)).toBe(label));
});
