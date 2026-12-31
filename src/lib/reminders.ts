/** Opciones de recordatorio de una cita (minutos antes). */
export const REMINDERS = [
  { label: '1 semana antes', min: 10080 },
  { label: '1 día antes', min: 1440 },
  { label: '3 h antes', min: 180 },
  { label: '1 h antes', min: 60 },
  { label: '30 min antes', min: 30 },
  { label: 'A la hora', min: 0 },
];

export const reminderText = (min: number) =>
  REMINDERS.find((r) => r.min === min)?.label ?? (min < 60 ? `${min} min antes` : min < 1440 ? `${min / 60} h antes` : `${Math.round(min / 1440)} días antes`);

/** Enlace para abrir el lugar en Google Maps (por coordenadas o por nombre). */
export const mapsUrl = (name: string | null, lat: number | null, lng: number | null) =>
  lat != null && lng != null
    ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
    : name
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`
      : null;
