import { addDays, format } from 'date-fns';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { IconBell, IconCalendar, IconClock, IconPin } from '@/components/icons';
import { Button, Card, Chip, IconBadge, Page, Switch, TextArea, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useCreateDate } from '@/hooks/data';
import { firstName, toIso } from '@/lib/dates';

const CATEGORIES = ['Cena', 'Cine', 'Viaje', 'En casa', 'Aventura'];
const REMINDERS = [
  { label: '1 día antes', min: 1440 },
  { label: '2 h antes', min: 120 },
  { label: '30 min antes', min: 30 },
];

export default function NuevaCita() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { userId, couple, partner } = useApp();
  const create = useCreateDate();

  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [title, setTitle] = useState(params.get('titulo') ?? '');
  const [category, setCategory] = useState('Cena');
  const [day, setDay] = useState(() => format(addDays(new Date(), 1), 'yyyy-MM-dd'));
  const [time, setTime] = useState('20:00');
  const [place, setPlace] = useState('');
  const [remind, setRemind] = useState(120);
  const [weekly, setWeekly] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!couple || !userId) return;
    const startsAt = toIso(day, time);
    if (new Date(startsAt) < new Date()) return setError('Elige una fecha y hora futuras');
    create.mutate(
      { couple_id: couple.id, created_by: userId, title: title.trim(), category, starts_at: startsAt, place_name: place.trim() || null, remind_minutes: remind, repeats_weekly: weekly, notes: notes.trim() || null },
      { onSuccess: () => navigate('/agenda', { replace: true }), onError: (err) => setError(err.message) },
    );
  };

  const row = (icon: ReactNode, label: string, control: ReactNode, last = false) => (
    <label className={`flex items-center gap-3.5 py-3 ${last ? '' : 'border-b border-line'}`}>
      {icon}
      <span className="flex-1 text-sm font-medium text-muted">{label}</span>
      {control}
    </label>
  );
  const inline = 'bg-transparent text-right text-[15px] font-semibold text-ink outline-none';

  return (
    <Page className="md:max-w-lg">
      <TopBar title="Nueva cita" close />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <input
          aria-label="Título de la cita"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="¿Qué van a hacer?"
          className="w-full bg-transparent text-[28px] font-extrabold tracking-tight outline-none placeholder:text-muted"
        />

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => <Chip key={c} label={c} selected={category === c} onClick={() => setCategory(c)} />)}
        </div>

        <Card className="py-1">
          {row(<IconBadge><IconCalendar size={18} /></IconBadge>, 'Fecha', <input type="date" required value={day} min={today} onChange={(e) => setDay(e.target.value)} className={inline} />)}
          {row(<IconBadge><IconClock /></IconBadge>, 'Hora', <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={inline} />)}
          {row(<IconBadge><IconPin /></IconBadge>, 'Lugar', <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Opcional" className={`${inline} w-40 placeholder:text-muted`} />)}
          {row(
            <IconBadge tone="plum"><IconBell size={18} /></IconBadge>,
            'Recordatorio',
            <select value={remind} onChange={(e) => setRemind(Number(e.target.value))} className={`${inline} appearance-none`}>
              {REMINDERS.map((r) => <option key={r.min} value={r.min}>{r.label}</option>)}
            </select>,
          )}
          <div className="flex items-center gap-3.5 py-3">
            <IconBadge tone="plum"><IconCalendar size={18} /></IconBadge>
            <span className="flex-1 text-sm font-medium text-muted">Repetir cada semana</span>
            <Switch checked={weekly} onChange={setWeekly} label="Repetir cada semana" />
          </div>
        </Card>

        <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reservar mesa en la terraza" />

        {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
        <Button type="submit" loading={create.isPending} disabled={!title.trim()}>Proponer cita</Button>
        <p className="text-center text-xs text-muted">{firstName(partner?.full_name) || 'Tu pareja'} recibirá un aviso para aceptarla</p>
      </form>
    </Page>
  );
}
