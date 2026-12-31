import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { IconBell, IconCalendar, IconCheck, IconClock, IconClose, IconEdit, IconImage, IconPin } from '@/components/icons';
import { Avatar, Card, Page, Spinner, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useDate, useMemories, useSetDateStatus } from '@/hooks/data';
import { useNow } from '@/hooks/now';
import { cx } from '@/lib/cx';
import { firstName, fmt, untilLabel } from '@/lib/dates';
import { mapsUrl, reminderText } from '@/lib/reminders';

/**
 * Detalle de una cita (propuesta, reprogramada o aceptada): todos sus datos y lo que se puede hacer con ella.
 * - Propuesta de la pareja: aceptar, otra fecha o rechazar.
 * - Propia: modificar o cancelar.
 * - Aceptada de la pareja: solo quien la propuso la modifica; se puede cancelar.
 * - Ya pasó: guardar un recuerdo de esa cita.
 */
export default function Cita() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userId, me, partner, couple } = useApp();
  const q = useDate(id);
  const setStatus = useSetDateStatus();
  const memories = useMemories(couple?.id);
  const now = useNow();
  const date = q.data;

  if (q.isError) {
    return (
      <Page size="lg">
        <TopBar title="Cita" close />
        <Card className="text-sm text-ink2">Esta cita ya no existe o fue eliminada.</Card>
      </Page>
    );
  }
  if (!date) return <Spinner />;

  const mine = date.created_by === userId;
  const author = mine ? me : partner;
  const partnerName = partner?.nickname || firstName(partner?.full_name) || 'tu pareja';
  const start = new Date(date.starts_at);
  const past = start < now;
  const proposed = date.status === 'proposed';
  const cancelled = date.status === 'cancelled';
  const maps = mapsUrl(date.place_name, date.place_lat, date.place_lng);
  const linkedMemories = (memories.data ?? []).filter((m) => m.date_id === date.id);

  const status = cancelled
    ? { text: 'Cancelada', cls: 'bg-red-soft text-red-text' }
    : !proposed
      ? { text: past ? 'Ya pasó' : 'Aceptada', cls: past ? 'bg-soft text-muted' : 'bg-green-soft text-green-text' }
      : mine
        ? { text: date.rescheduled_at ? 'Reprogramada · esperando' : `Esperando a ${partnerName}`, cls: 'bg-soft text-muted' }
        : date.rescheduled_at
          ? { text: 'Reprogramada', cls: 'bg-amber-soft text-amber-text' }
          : { text: 'Por aceptar', cls: 'bg-plum-soft text-plum-fg' };

  const cancel = (question: string) => {
    if (confirm(question)) setStatus.mutate({ id: date.id, status: 'cancelled' }, { onSuccess: () => navigate('/agenda', { replace: true }) });
  };

  // min-h fija: dentro de una columna flex-1 los aplastaría
  const btn = 'flex min-h-12 flex-1 basis-auto items-center justify-center gap-2 rounded-2xl px-3 text-sm font-bold transition active:scale-[0.98]';

  return (
    <Page size="lg">
      <TopBar title="Cita" close />

      <div className="flex flex-col gap-2">
        <span className={cx('w-fit rounded-full px-3 py-1 text-xs font-bold', status.cls)}>{status.text}</span>
        <h2 className="text-[28px] leading-tight font-extrabold tracking-tight">{date.title}</h2>
        <div className="flex items-center gap-2 text-[13px] text-muted">
          <Avatar name={author?.full_name} size={24} tone={mine ? 'accent' : 'plum'} />
          <span>
            {mine ? 'La propusiste tú' : `La propuso ${partnerName}`} · {date.category}
          </span>
        </div>
      </div>

      <Card className="flex flex-col gap-3.5">
        <Detail icon={<IconCalendar size={18} />} label="Día">
          <span className="first-letter:uppercase">{fmt(start, "EEEE d 'de' MMMM yyyy")}</span>
        </Detail>
        <Detail icon={<IconClock size={18} />} label="Hora">
          {fmt(start, 'h:mm a')}
          {!past && !cancelled ? <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent-fg">{untilLabel(start, now)}</span> : null}
          {date.repeats_weekly ? <span className="block text-xs text-muted">Se repite cada semana</span> : null}
        </Detail>
        <Detail icon={<IconPin size={18} />} label="Lugar">
          {date.place_name ?? <span className="text-muted">Sin lugar</span>}
          {maps ? (
            <a href={maps} target="_blank" rel="noreferrer" className="mt-1 flex min-h-8 w-fit items-center gap-1 text-[13px] font-bold text-accent-fg">
              Cómo llegar ›
            </a>
          ) : null}
        </Detail>
        <Detail icon={<IconBell size={18} />} label="Recordatorios">
          {date.remind_offsets.length ? date.remind_offsets.map(reminderText).join(' · ') : <span className="text-muted">Sin recordatorios</span>}
        </Detail>
      </Card>

      {date.notes ? (
        <Card>
          <p className="text-[13px] font-semibold text-muted">Notas</p>
          <p className="mt-1 text-[15px] whitespace-pre-line text-ink2">{date.notes}</p>
        </Card>
      ) : null}

      {linkedMemories.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold text-muted">Recuerdos de esta cita</h2>
          {linkedMemories.map((m) => (
            <Link key={m.id} to={`/recuerdo/${m.id}`} className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 py-3 font-bold shadow-card dark:shadow-none">
              <IconImage size={18} className="text-plum-fg" /> {m.title}
            </Link>
          ))}
        </section>
      ) : null}

      {/* Acciones según quién la propuso y en qué estado está */}
      {cancelled ? null : proposed && !mine ? (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => setStatus.mutate({ id: date.id, status: 'accepted' })} className={cx(btn, 'bg-plum text-white')}>
            <IconCheck size={18} /> Aceptar
          </button>
          <div className="flex gap-2">
            <Link to={`/cita/${date.id}/otra-fecha`} className={cx(btn, 'bg-plum-soft text-plum-fg')}>
              <IconCalendar size={17} /> Otra fecha
            </Link>
            <button type="button" onClick={() => cancel(`¿Rechazar "${date.title}"? ${partnerName} recibirá el aviso.`)} className={cx(btn, 'bg-soft text-ink')}>
              <IconClose size={16} /> Rechazar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {past && !proposed ? (
            <Link to={`/recuerdo/nuevo?cita=${date.id}`} className={cx(btn, 'bg-accent text-white')}>
              <IconImage size={18} /> Guardar un recuerdo de esta cita
            </Link>
          ) : null}
          {!past ? (
            <div className="flex gap-2">
              {mine ? (
                <Link to={`/cita/${date.id}/editar`} className={cx(btn, 'bg-inverse text-white dark:bg-accent')}>
                  <IconEdit size={17} /> Modificar
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => cancel(`¿Cancelar "${date.title}"? ${mine ? partnerName : 'Quien la propuso'} recibirá el aviso.`)}
                className={cx(btn, 'bg-red-soft text-red-text')}>
                <IconClose size={16} /> Cancelar cita
              </button>
            </div>
          ) : null}
          {!mine && !proposed && !past ? (
            <p className="text-center text-xs text-muted">Solo {partnerName} puede cambiar el día, la hora o el lugar.</p>
          ) : null}
        </div>
      )}
    </Page>
  );
}

function Detail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-soft text-ink2">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-muted">{label}</p>
        <div className="text-[15px] font-semibold">{children}</div>
      </div>
    </div>
  );
}
