import { format, isSameDay } from 'date-fns';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { IconBell, IconClock, IconMap, IconPin } from '@/components/icons';
import { DraftNotice } from '@/components/draft-notice';
import type { Place } from '@/components/location-picker';
import { MonthCalendar } from '@/components/month-calendar';
import { Button, Card, Chip, Field, IconBadge, Page, Spinner, Switch, TextArea, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useCreateDate, useDate, useRescheduleDate, useSaveWish, useSetDateStatus } from '@/hooks/data';
import type { CoupleDate } from '@/lib/database.types';
import { firstName, fmt, toIso } from '@/lib/dates';
import { clearDraft, useDraftState } from '@/lib/draft';

// El mapa (Leaflet) se descarga solo cuando se abre
const LocationPicker = lazy(() => import('@/components/location-picker'));

const CATEGORIES = ['Cena', 'Cine', 'Viaje', 'En casa', 'Aventura', 'Otro'];
const REMINDERS = [
  { label: '1 semana antes', min: 10080 },
  { label: '1 día antes', min: 1440 },
  { label: '3 h antes', min: 180 },
  { label: '1 h antes', min: 60 },
  { label: '30 min antes', min: 30 },
  { label: 'A la hora', min: 0 },
];
const QUICK_TIMES = ['12:00', '13:00', '19:00', '20:00', '21:00'];

type Mode = 'new' | 'counter' | 'edit';

/**
 * /cita/nueva            → crear cita (puede venir prellenada desde un deseo)
 * /cita/:id/otra-fecha   → contrapropuesta a una cita que te propusieron
 * /cita/:id/editar       → modificar una cita tuya (si ya estaba aceptada y cambias día/hora/lugar, vuelve como "Reprogramada")
 */
export default function NuevaCita({ mode = 'new' }: { mode?: Mode }) {
  const { id } = useParams();
  const existing = useDate(id);
  if (id && !existing.data) return <Spinner />;
  return <DateForm key={`${mode}-${id ?? 'new'}`} mode={mode} existing={existing.data ?? null} />;
}

function DateForm({ existing, mode }: { existing: CoupleDate | null; mode: Mode }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { userId, couple, partner } = useApp();
  const create = useCreateDate();
  const reschedule = useRescheduleDate();
  const setStatus = useSetDateStatus();
  const saveWish = useSaveWish();
  const start = existing ? new Date(existing.starts_at) : null;
  const fromWish = params.get('deseo');
  const lat = params.get('lat');
  const lng = params.get('lng');

  const [now] = useState(() => new Date());
  // Solo una cita nueva "en blanco" guarda borrador (al editar o venir de un deseo los datos ya existen)
  const draft = mode === 'new' && !params.get('titulo') ? 'cita:' : null;
  const k = (name: string) => (draft ? draft + name : null);
  const [title, setTitle] = useDraftState(k('title'), existing?.title ?? params.get('titulo') ?? '');
  const [category, setCategory] = useDraftState(k('category'), existing?.category ?? 'Cena');
  const [day, setDay] = useDraftState<Date | null>(k('day'), start && start > now ? start : null, (raw) => {
    const d = raw ? new Date(raw as string) : null;
    // un día ya pasado del borrador no sirve
    return d && d.getTime() >= new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() ? d : null;
  });
  const [time, setTime] = useDraftState(k('time'), start ? format(start, 'HH:mm') : '20:00');
  const [placeName, setPlaceName] = useDraftState(k('place'), existing?.place_name ?? params.get('lugar') ?? '');
  const [coords, setCoords] = useDraftState<{ lat: number; lng: number } | null>(k('coords'), 
    existing?.place_lat != null && existing.place_lng != null
      ? { lat: existing.place_lat, lng: existing.place_lng }
      : lat && lng
        ? { lat: Number(lat), lng: Number(lng) }
        : null,
  );
  const [mapOpen, setMapOpen] = useState(false);
  const [reminders, setReminders] = useDraftState<number[]>(k('reminders'), existing?.remind_offsets ?? [1440, 60]);
  const [weekly, setWeekly] = useDraftState(k('weekly'), existing?.repeats_weekly ?? false);
  const [notes, setNotes] = useDraftState(k('notes'), existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const toggleReminder = (min: number) =>
    setReminders((r) => (r.includes(min) ? r.filter((x) => x !== min) : [...r, min].sort((a, b) => b - a)));

  // El botón siempre está activo: si falta algo, se explica qué (en vez de quedar gris sin aviso)
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!couple || !userId) return setError('Aún no estás vinculado con tu pareja.');
    if (!title.trim()) return setError('Escribe qué van a hacer (por ejemplo, "Cena en Barranco").');
    if (!day) return setError('Elige el día en el calendario.');
    const startsAt = toIso(format(day, 'yyyy-MM-dd'), time);
    if (new Date(startsAt) <= new Date()) return setError('Esa hora ya pasó. Elige una hora futura.');
    const values = {
      couple_id: couple.id, created_by: userId, title: title.trim(), category, starts_at: startsAt,
      place_name: placeName.trim() || null, place_lat: coords?.lat ?? null, place_lng: coords?.lng ?? null,
      remind_offsets: reminders, repeats_weekly: weekly, notes: notes.trim() || null,
    };
    const done = { onSuccess: () => navigate('/agenda', { replace: true }), onError: (err: Error) => setError(err.message) };
    if (existing) {
      // Contrapropuesta, o edición que cambia día/hora/lugar: vuelve a la pareja como "Reprogramada"
      const moved = startsAt !== new Date(existing.starts_at).toISOString() || (placeName.trim() || null) !== existing.place_name || coords?.lat !== (existing.place_lat ?? undefined);
      reschedule.mutate({ id: existing.id, ...values, reprogram: mode === 'counter' || moved }, done);
    } else {
      create.mutate(values, {
        ...done,
        // Si venía de la lista de deseos, el deseo queda marcado como agendado
        onSuccess: (d) => {
          clearDraft('cita:');
          if (fromWish) saveWish.mutate({ id: fromWish, date_id: d.id });
          navigate('/agenda', { replace: true });
        },
      });
    }
  };

  const onPlace = (p: Place) => {
    setPlaceName(p.name);
    setCoords({ lat: p.lat, lng: p.lng });
    setMapOpen(false);
  };

  return (
    <Page size="full">
      <TopBar title={mode === 'counter' ? 'Proponer otra fecha' : mode === 'edit' ? 'Modificar cita' : 'Nueva cita'} close />
      {draft ? <DraftNotice scope={draft} /> : null}
      {mode !== 'new' ? (
        <p className="rounded-2xl bg-plum-soft px-4 py-3 text-sm text-ink2">
          {mode === 'edit' && existing?.status === 'accepted'
            ? `Si cambias el día, la hora o el lugar, ${firstName(partner?.full_name) || 'tu pareja'} tendrá que aceptarla de nuevo (aparecerá como "Reprogramada").`
            : `Cambia el día, la hora o el lugar. ${firstName(partner?.full_name) || 'Tu pareja'} recibirá la nueva propuesta para aceptarla.`}
        </p>
      ) : null}
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-5 md:grid md:grid-cols-2 md:items-start md:gap-8">
        <div className="flex flex-col gap-5">
        <Field label="¿Qué van a hacer?" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. cena, cine, picnic en el parque…" />

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => <Chip key={c} label={c} selected={category === c} onClick={() => setCategory(c)} />)}
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold text-muted">Día</h2>
          <Card className="rounded-[26px] px-3">
            <MonthCalendar size="lg" selected={day} onSelect={setDay} minDate={now} />
          </Card>
          <p className="px-1 text-sm font-semibold first-letter:uppercase">
            {day ? fmt(day, "EEEE d 'de' MMMM") : <span className="text-muted">Toca un día del calendario</span>}
          </p>
        </section>

        </div>
        <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted"><IconClock size={15} /> Hora</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              aria-label="Hora"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-[46px] rounded-xl border border-line bg-surface px-3 text-base font-bold outline-none focus:border-accent-fg"
            />
            {QUICK_TIMES.map((t) => (
              <Chip key={t} label={fmt(`2000-01-01T${t}:00`, 'h:mm a')} selected={time === t} onClick={() => setTime(t)} />
            ))}
          </div>
          {day && isSameDay(day, now) ? <p className="px-1 text-xs text-muted">Es para hoy: elige una hora después de las {fmt(now, 'h:mm a')}.</p> : null}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted"><IconPin size={15} /> Lugar</h2>
          <div className="flex gap-2">
            <input
              aria-label="Lugar"
              value={placeName}
              onChange={(e) => {
                setPlaceName(e.target.value);
                setCoords(null);
              }}
              placeholder="Escribe el lugar (opcional)"
              className="h-[50px] min-w-0 flex-1 rounded-[14px] border border-line bg-surface px-4 text-[15px] outline-none placeholder:text-muted focus:border-accent-fg"
            />
            <button type="button" onClick={() => setMapOpen(true)} className="flex h-[50px] shrink-0 items-center gap-2 rounded-[14px] bg-plum-soft px-4 text-sm font-bold text-plum-fg">
              <IconMap size={18} /> Mapa
            </button>
          </div>
          {coords ? (
            <p className="flex items-center gap-1.5 px-1 text-xs font-semibold text-green-text">
              <IconPin size={14} /> Ubicación marcada en el mapa
              <button type="button" onClick={() => setCoords(null)} className="ml-1 text-muted underline">quitar</button>
            </p>
          ) : null}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted"><IconBell size={15} /> Recordatorios <span className="font-normal">(puedes elegir varios)</span></h2>
          <div className="flex flex-wrap gap-2">
            {REMINDERS.map((r) => <Chip key={r.min} label={r.label} selected={reminders.includes(r.min)} onClick={() => toggleReminder(r.min)} />)}
          </div>
          {!reminders.length ? <p className="px-1 text-xs text-muted">Sin recordatorios para esta cita.</p> : null}
        </section>

        <Card className="flex items-center gap-3.5 py-3">
          <IconBadge tone="plum"><IconClock size={18} /></IconBadge>
          <span className="flex-1 text-[15px] font-semibold">Repetir cada semana</span>
          <Switch checked={weekly} onChange={setWeekly} label="Repetir cada semana" />
        </Card>

        <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reservar mesa en la terraza" />
        </div>
        </div>

        {error ? <p role="alert" className="rounded-2xl bg-red-soft px-4 py-3 text-sm font-semibold text-red-text">{error}</p> : null}
        <Button type="submit" loading={create.isPending || reschedule.isPending}>
          {mode === 'counter' ? 'Enviar nueva propuesta' : mode === 'edit' ? 'Guardar cambios' : 'Proponer cita'}
        </Button>
        {mode === 'edit' && existing ? (
          <button
            type="button"
            onClick={() => {
              if (confirm(`¿Cancelar "${existing.title}"? ${firstName(partner?.full_name) || 'Tu pareja'} recibirá el aviso.`))
                setStatus.mutate({ id: existing.id, status: 'cancelled' }, { onSuccess: () => navigate('/agenda', { replace: true }) });
            }}
            className="h-12 rounded-2xl text-sm font-bold text-red-text">
            Cancelar esta cita
          </button>
        ) : null}
        <p className="-mt-2 text-center text-xs text-muted">{firstName(partner?.full_name) || 'Tu pareja'} recibirá un aviso para aceptarla</p>
      </form>

      {mapOpen ? (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-bg"><Spinner /></div>}>
          <LocationPicker initial={coords ? { ...coords, name: placeName } : null} onClose={() => setMapOpen(false)} onConfirm={onPlace} />
        </Suspense>
      ) : null}
    </Page>
  );
}
