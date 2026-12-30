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

/** "En 1 h", "Mañana"… para los recordatorios (minutos antes de la cita). */
export const offsetLabel = (min: number) =>
  min === 0 ? '¡Es ahora!' : min < 60 ? `En ${min} min` : min < 1440 ? `En ${min / 60} h` : min === 1440 ? 'Mañana' : `En ${Math.round(min / 1440)} días`;
