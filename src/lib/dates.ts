import { differenceInCalendarDays, differenceInMinutes, format } from 'date-fns';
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

/**
 * Cuánto falta para una cita, en palabras: "en 45 min", "hoy", "mañana", "en 3 días".
 * Cuenta días de calendario (una cita de hoy a las 8 p. m. es "hoy", aunque falte menos de un día).
 */
export function untilLabel(start: Date | string, now: Date) {
  const s = typeof start === 'string' ? new Date(start) : start;
  const min = differenceInMinutes(s, now);
  if (min < 0) return 'ahora';
  if (min < 60) return `en ${Math.max(min, 1)} min`;
  const days = differenceInCalendarDays(s, now);
  if (days === 0) return min < 180 ? `en ${Math.floor(min / 60)} h` : 'hoy';
  if (days === 1) return 'mañana';
  return `en ${days} días`;
}
