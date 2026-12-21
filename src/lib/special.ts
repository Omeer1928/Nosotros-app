import { differenceInCalendarDays } from 'date-fns';

import type { Couple, Profile, SpecialDate } from './database.types';
import { firstName } from './dates';

export type Upcoming = {
  key: string;
  id?: string; // solo las fechas agregadas a mano se pueden borrar
  title: string;
  kind: string;
  next: Date;
  days: number;
  years: number | null; // años que se cumplen (aniversarios/cumpleaños)
};

/** Próxima ocurrencia (si se repite cada año) y días que faltan. */
function nextOf(date: string, yearly: boolean, today: Date) {
  const [y, m, d] = date.split('-').map(Number);
  let next = yearly ? new Date(today.getFullYear(), m - 1, d) : new Date(y, m - 1, d);
  if (yearly && differenceInCalendarDays(next, today) < 0) next = new Date(today.getFullYear() + 1, m - 1, d);
  return { next, days: differenceInCalendarDays(next, today), years: yearly ? next.getFullYear() - y : null };
}

/**
 * Todas las fechas importantes ordenadas por cercanía:
 * las agregadas a mano + cumpleaños de ambos + aniversario de la relación (automáticos).
 */
export function upcomingSpecialDates(rows: SpecialDate[], me: Profile | null, partner: Profile | null, couple: Couple | null, today = new Date()): Upcoming[] {
  const out: Upcoming[] = [];
  for (const p of [me, partner]) {
    if (p?.birthday) out.push({ key: `bday-${p.id}`, title: `Cumpleaños de ${p.nickname || firstName(p.full_name)}`, kind: 'Cumpleaños', ...nextOf(p.birthday, true, today) });
  }
  if (couple?.together_since) out.push({ key: 'anniv', title: 'Nuestro aniversario', kind: 'Aniversario', ...nextOf(couple.together_since, true, today) });
  for (const r of rows) out.push({ key: r.id, id: r.id, title: r.title, kind: r.kind, ...nextOf(r.date, r.yearly, today) });
  return out.filter((u) => u.days >= 0).sort((a, b) => a.days - b.days);
}

export const daysLabel = (days: number) => (days === 0 ? '¡Hoy!' : days === 1 ? 'Mañana' : `En ${days} días`);
