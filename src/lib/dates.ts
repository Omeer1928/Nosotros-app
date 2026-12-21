import { differenceInCalendarDays, format } from 'date-fns';
import { es } from 'date-fns/locale';

export const fmt = (d: Date | string, pattern: string) =>
  format(typeof d === 'string' ? new Date(d.length === 10 ? `${d}T00:00:00` : d) : d, pattern, { locale: es });

/** Días juntos y días al próximo aniversario a partir de together_since (YYYY-MM-DD). */
export function relationshipStats(since: string | null, today = new Date()) {
  if (!since) return null;
  const start = new Date(`${since}T00:00:00`);
  const days = differenceInCalendarDays(today, start);
  let next = new Date(today.getFullYear(), start.getMonth(), start.getDate());
  if (differenceInCalendarDays(next, today) < 0) next = new Date(today.getFullYear() + 1, start.getMonth(), start.getDate());
  const toNext = differenceInCalendarDays(next, today);
  return { days, toNext, years: next.getFullYear() - start.getFullYear(), nextDate: next, progress: Math.min(1, (365 - toNext) / 365) };
}

/** "2026-12-19" + "20:00" → ISO en la zona horaria del dispositivo */
export const toIso = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString();

export const firstName = (name?: string | null) => name?.trim().split(' ')[0] ?? '';
