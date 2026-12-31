import { describe, expect, it } from 'vitest';

import { firstName, fmt, relationshipStats, toIso, untilLabel } from './dates';

const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('relationshipStats', () => {
  it('devuelve null sin fecha de inicio', () => {
    expect(relationshipStats(null)).toBeNull();
    expect(relationshipStats('')).toBeNull();
  });

  it.each([
    // since, hoy, días juntos, días al aniversario, n.° de aniversario
    ['2024-09-12', day(2026, 12, 28), 837, 258, 3],
    ['2024-09-12', day(2026, 9, 12), 730, 0, 2],
    ['2024-09-12', day(2026, 9, 11), 729, 1, 2],
    ['2024-09-12', day(2026, 9, 13), 731, 364, 3],
    ['2026-12-28', day(2026, 12, 28), 0, 0, 0],
    ['2025-12-29', day(2026, 12, 28), 364, 1, 1],
    ['2020-01-01', day(2026, 12, 31), 2556, 1, 7],
    ['2020-01-01', day(2027, 1, 1), 2557, 0, 7],
    ['2019-06-15', day(2026, 6, 14, 23), 2556, 1, 7],
    ['2019-06-15', day(2026, 6, 15, 0), 2557, 0, 7],
  ] as const)('desde %s al %s → %i días, faltan %i para el n.° %i', (since, today, days, toNext, years) => {
    const s = relationshipStats(since, today)!;
    expect(s.days).toBe(days);
    expect(s.toNext).toBe(toNext);
    expect(s.years).toBe(years);
    expect(s.progress).toBeGreaterThanOrEqual(0);
    expect(s.progress).toBeLessThanOrEqual(1);
  });

  it('el día del aniversario la barra está completa', () => {
    expect(relationshipStats('2024-09-12', day(2026, 9, 12))!.progress).toBe(1);
  });

  it('la próxima fecha de aniversario cae en el mismo día y mes', () => {
    const s = relationshipStats('2024-09-12', day(2026, 12, 28))!;
    expect([s.nextDate.getFullYear(), s.nextDate.getMonth() + 1, s.nextDate.getDate()]).toEqual([2027, 9, 12]);
  });

  it('un 29 de febrero no rompe el cálculo en años no bisiestos', () => {
    const s = relationshipStats('2024-02-29', day(2026, 2, 27))!;
    expect(s.toNext).toBeGreaterThanOrEqual(0);
    expect(s.toNext).toBeLessThanOrEqual(366);
  });

  it('todo un año de días seguidos da valores coherentes', () => {
    for (let i = 0; i < 400; i++) {
      const today = new Date(2026, 0, 1 + i, 12);
      const s = relationshipStats('2024-09-12', today)!;
      expect(s.toNext).toBeGreaterThanOrEqual(0);
      expect(s.toNext).toBeLessThan(366);
      expect(s.progress).toBeGreaterThanOrEqual(0);
      expect(s.progress).toBeLessThanOrEqual(1);
    }
  });
});

describe('fmt', () => {
  it('una fecha sola (YYYY-MM-DD) no se corre un día por la zona horaria', () => {
    expect(fmt('2026-12-01', 'd MMM yyyy')).toBe('1 dic 2026');
    expect(fmt('2026-01-01', 'd MMMM')).toBe('1 enero');
  });
  it('usa español', () => {
    expect(fmt(day(2026, 12, 28), 'EEEE')).toBe('lunes');
    expect(fmt(day(2026, 12, 26), 'EEE')).toBe('sáb');
  });
  it('acepta fechas ISO completas', () => {
    const iso = new Date(2026, 11, 26, 20, 0).toISOString();
    expect(fmt(iso, 'd/M H:mm')).toBe('26/12 20:00');
  });
});

describe('toIso', () => {
  it.each([
    ['2026-12-26', '20:00'],
    ['2026-01-01', '00:00'],
    ['2026-06-30', '23:59'],
  ])('%s %s vuelve a la misma hora local', (date, time) => {
    const back = new Date(toIso(date, time));
    expect(fmt(back, 'yyyy-MM-dd')).toBe(date);
    expect(fmt(back, 'HH:mm')).toBe(time);
  });
});

describe('firstName', () => {
  it.each([
    ['Ana Torres', 'Ana'],
    ['  Luis   Ramos ', 'Luis'],
    ['María', 'María'],
    ['', ''],
    [null, ''],
    [undefined, ''],
  ])('%j → %j', (input, out) => {
    expect(firstName(input)).toBe(out);
  });
});

describe('untilLabel (cuánto falta para una cita)', () => {
  const now = new Date(2026, 11, 30, 19, 0); // 30 dic, 7:00 p. m.
  it.each([
    [new Date(2026, 11, 30, 20, 0), 'en 1 h'], // el caso reportado: hoy, dentro de una hora
    [new Date(2026, 11, 30, 19, 30), 'en 30 min'],
    [new Date(2026, 11, 30, 19, 0, 20), 'en 1 min'],
    [new Date(2026, 11, 30, 21, 59), 'en 2 h'],
    [new Date(2026, 11, 30, 23, 30), 'hoy'],
    [new Date(2026, 11, 31, 0, 30), 'mañana'], // pasada la medianoche ya es mañana
    [new Date(2026, 11, 31, 22, 0), 'mañana'],
    [new Date(2027, 0, 1, 9, 0), 'en 2 días'],
    [new Date(2027, 0, 6, 20, 0), 'en 7 días'],
    [new Date(2026, 11, 30, 18, 50), 'ahora'],
  ])('%s → %s', (start, label) => expect(untilLabel(start, now)).toBe(label));
  it('acepta la fecha como texto ISO', () => {
    expect(untilLabel(new Date(2026, 11, 30, 20, 0).toISOString(), now)).toBe('en 1 h');
  });
});
