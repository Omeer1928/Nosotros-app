// Textos de las notificaciones (sin dependencias, para poder probarlos).
export type Row = Record<string, unknown>;
export type Message = { title: string; body: string; url: string; tag?: string };

/** Aviso para la otra persona según el cambio; null si ese cambio no avisa. `who` es quien hizo el cambio. */
export function eventMessage(table: string, op: string, record: Row, old: Row | null, who: string, memoryTitle?: string): Message | null {
  const title = String(record.title ?? '');
  const tag = `date-${record.id}`;

  if (table === 'dates' && op === 'INSERT') {
    return record.status === 'proposed' ? { title: `${who} te propone una cita`, body: `${title} · toca para responder`, url: '/', tag } : null;
  }
  if (table === 'dates' && op === 'UPDATE') {
    const moved = old?.starts_at !== record.starts_at;
    const changed = old?.status !== record.status;
    if (record.status === 'proposed' && moved) return { title: `${who} reprogramó la cita`, body: `${title} · toca para responder`, url: '/', tag };
    if (changed && record.status === 'accepted') return { title: `${who} aceptó la cita`, body: `${title} ya está en la agenda`, url: '/agenda', tag };
    if (changed && record.status === 'cancelled') return { title: `${who} canceló la cita`, body: title, url: '/agenda', tag };
    return null;
  }
  if (table === 'wishes' && op === 'INSERT') return { title: `${who} agregó un deseo`, body: `${title} · ${record.category}`, url: '/deseos' };
  if (table === 'memories' && op === 'INSERT') return { title: `${who} guardó un recuerdo`, body: title, url: `/recuerdo/${record.id}` };
  if (table === 'memory_comments' && op === 'INSERT') {
    const text = String(record.body ?? '');
    return {
      title: `${who} comentó en "${memoryTitle ?? 'un recuerdo'}"`,
      body: text.length > 120 ? `${text.slice(0, 119)}…` : text,
      url: `/recuerdo/${record.memory_id}`,
      tag: `comments-${record.memory_id}`,
    };
  }
  return null;
}

/** Día de calendario (YYYY-MM-DD) en una zona horaria. */
const dayIn = (d: Date, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/**
 * Título del recordatorio según lo que REALMENTE falta (no según el recordatorio elegido):
 * una cita de hoy en 1 hora dice "En 1 h", nunca "Mañana".
 */
export function reminderLabel(start: Date, now: Date, timeZone = 'America/Lima') {
  const min = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (min <= 2) return '¡Es ahora!';
  if (min < 60) return `En ${min} min`;
  const days = Math.round((Date.parse(dayIn(start, timeZone)) - Date.parse(dayIn(now, timeZone))) / 86_400_000);
  if (days === 0) {
    if (min >= 180) return 'Hoy';
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m >= 5 ? `En ${h} h ${m} min` : `En ${h} h`;
  }
  if (days === 1) return 'Mañana';
  return `En ${days} días`;
}

/**
 * Qué recordatorio enviar ahora. Los que vencieron hace más de 15 min (porque la cita se creó o aceptó
 * tarde, p. ej. el de "1 día antes" para una cita de hoy) se marcan como enviados sin avisar.
 * Devuelve los minutos a marcar y si hay que avisar.
 */
export function dueReminders(offsets: number[], sent: number[], start: Date, now: Date) {
  const due = offsets.filter((o) => !sent.includes(o) && start.getTime() - o * 60_000 <= now.getTime());
  const fresh = due.filter((o) => now.getTime() - (start.getTime() - o * 60_000) <= 15 * 60_000);
  return { mark: due, notify: fresh.length > 0 };
}
