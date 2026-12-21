import { differenceInCalendarDays, format, isValid, parse } from 'date-fns';
import { es } from 'date-fns/locale';

/** "03/05/2002" → "2002-05-03" (o null si no es válida) */
export function toIsoDate(ddmmyyyy: string) {
  const d = parse(ddmmyyyy.trim(), 'dd/MM/yyyy', new Date());
  return isValid(d) ? format(d, 'yyyy-MM-dd') : null;
}

export const fmt = (d: Date | string, pattern: string) =>
  format(typeof d === 'string' ? new Date(d) : d, pattern, { locale: es });

/** Días juntos y días al próximo aniversario a partir de together_since (YYYY-MM-DD). */
export function relationshipStats(since: string | null) {
  if (!since) return null;
  const start = new Date(`${since}T00:00:00`);
  const today = new Date();
  const days = differenceInCalendarDays(today, start);
  let next = new Date(today.getFullYear(), start.getMonth(), start.getDate());
  if (differenceInCalendarDays(next, today) < 0) next = new Date(today.getFullYear() + 1, start.getMonth(), start.getDate());
  const toNext = differenceInCalendarDays(next, today);
  const years = next.getFullYear() - start.getFullYear();
  return { days, toNext, years, nextDate: next, progress: Math.min(1, (365 - toNext) / 365) };
}
