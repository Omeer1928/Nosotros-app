import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { IconCalendar, IconCheck, IconGift, IconHeart, IconLink, IconPin, IconPlus, IconStar, IconTrash } from '@/components/icons';
import { WISH_CATEGORIES, catOf } from '@/components/wish-categories';
import { Button, Card, Chip, Empty, Field, Page, Switch, Title } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useDeleteSpecialDate, useDeleteWish, useSaveSpecialDate, useSaveWish, useSignedUrls, useSpecialDates, useWishes } from '@/hooks/data';
import { cx } from '@/lib/cx';
import type { Wish } from '@/lib/database.types';
import { firstName, fmt } from '@/lib/dates';
import { daysLabel, upcomingSpecialDates } from '@/lib/special';
import { clearDraft, hasDraft, useDraftState } from '@/lib/draft';
import { WISHES_BUCKET } from '@/lib/supabase';

export default function Deseos() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'fechas' ? 'fechas' : 'lugares';

  return (
    <Page tabs>
      <div className="flex items-center justify-between">
        <Title>Deseos</Title>
        {tab === 'lugares' ? (
          <Link to="/deseos/nuevo" aria-label="Agregar deseo" className="flex size-[46px] items-center justify-center rounded-full bg-accent text-white shadow-float">
            <IconPlus />
          </Link>
        ) : null}
      </div>

      <div className="flex rounded-[14px] bg-soft p-1 lg:w-fit" role="tablist">
        {[
          { id: 'lugares', label: 'Lugares y planes' },
          { id: 'fechas', label: 'Fechas importantes' },
        ].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'fechas' ? { tab: 'fechas' } : {}, { replace: true })}
            className={cx('h-10 flex-1 rounded-[11px] text-sm whitespace-nowrap lg:px-5', tab === t.id ? 'bg-surface font-bold shadow-card dark:shadow-none' : 'font-semibold text-muted')}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'lugares' ? <Wishes /> : <SpecialDates />}
    </Page>
  );
}

// ─── Lugares y planes ────────────────────────────────────
function Wishes() {
  const { couple, userId, partner } = useApp();
  const wishes = useWishes(couple?.id);
  const [cat, setCat] = useState<string>('Todos');
  const [showDone, setShowDone] = useState(false);

  const all = useMemo(() => wishes.data ?? [], [wishes.data]);
  const list = all.filter((w) => (cat === 'Todos' || w.category === cat) && (showDone ? !!w.done_at : !w.done_at));
  // Primera foto de cada deseo (una sola consulta para toda la lista)
  const covers = useSignedUrls(WISHES_BUCKET, list.map((w) => w.photos?.[0]));
  const count = (name: string) => all.filter((w) => !w.done_at && (name === 'Todos' || w.category === name)).length;

  return (
    <>
      <div className="-mx-5 flex snap-x gap-2.5 overflow-x-auto scroll-px-5 px-5 py-1.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {['Todos', ...WISH_CATEGORIES.map((c) => c.name)].map((name) => (
          <Chip key={name} label={`${name}${count(name) ? ` · ${count(name)}` : ''}`} selected={cat === name} onClick={() => setCat(name)} />
        ))}
      </div>

      <div className="flex items-center justify-between px-1">
        <p className="text-[13px] font-semibold text-muted">{showDone ? 'Ya lo hicimos' : 'Pendientes'}</p>
        <label className="flex items-center gap-2 text-[13px] font-semibold text-muted">
          Ver hechos
          <Switch checked={showDone} onChange={setShowDone} label="Ver deseos cumplidos" />
        </label>
      </div>

      {list.length ? (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {list.map((w) => (
            <WishCard key={w.id} wish={w} cover={w.photos?.[0] ? covers.data?.[w.photos[0]] : undefined} mine={w.created_by === userId} partnerName={firstName(partner?.full_name)} />
          ))}
        </div>
      ) : (
        <Empty
          text={
            wishes.isLoading
              ? 'Cargando…'
              : showDone
                ? 'Aún no marcan ningún deseo como cumplido.'
                : 'Agreguen lugares que quieran conocer: restaurantes, parques, viajes…'
          }
        />
      )}
    </>
  );
}

function WishCard({ wish, cover, mine, partnerName }: { wish: Wish; cover?: string; mine: boolean; partnerName: string }) {
  const save = useSaveWish();
  const del = useDeleteWish();
  const { Icon, tone } = catOf(wish.category);
  const schedule = new URLSearchParams({ titulo: wish.title, deseo: wish.id, ...(wish.place_name ? { lugar: wish.place_name } : {}) });
  if (wish.place_lat != null && wish.place_lng != null) {
    schedule.set('lat', String(wish.place_lat));
    schedule.set('lng', String(wish.place_lng));
  }

  return (
    <Card className="relative flex flex-col gap-3">
      {/* Toda la tarjeta abre el detalle; los botones y enlaces quedan encima */}
      <Link to={`/deseos/${wish.id}`} className="absolute inset-0 rounded-[inherit]" aria-label={`Ver deseo ${wish.title}`} />
      <div className="flex items-start gap-3">
        {cover ? (
          <span className="relative size-14 shrink-0">
            <img src={cover} alt="" className="size-full rounded-2xl object-cover" />
            {wish.photos.length > 1 ? <span className="absolute -right-1 -bottom-1 rounded-full bg-inverse px-1.5 text-[10px] font-bold text-white">+{wish.photos.length - 1}</span> : null}
          </span>
        ) : (
          <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-2xl', tone)}>
            <Icon size={20} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug font-bold">{wish.title}</p>
          <p className="mt-0.5 text-xs font-medium text-muted">
            {wish.category} · {mine ? 'lo agregaste tú' : `lo agregó ${partnerName || 'tu pareja'}`}
          </p>
          {wish.place_name ? (
            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-ink2">
              <IconPin size={13} />
              {wish.place_lat != null && wish.place_lng != null ? (
                <a href={`https://www.google.com/maps/search/?api=1&query=${wish.place_lat},${wish.place_lng}`} target="_blank" rel="noreferrer" className="relative z-10 inline-flex min-h-6 items-center underline">
                  {wish.place_name}
                </a>
              ) : (
                wish.place_name
              )}
            </p>
          ) : null}
          {wish.link ? (
            <a href={wish.link} target="_blank" rel="noreferrer" className="relative z-10 mt-0.5 flex min-h-7 w-fit max-w-full items-center gap-1 truncate text-xs font-semibold text-accent-fg">
              <IconLink size={13} /> Ver enlace
            </a>
          ) : null}
          {wish.notes ? <p className="mt-1.5 text-[13px] text-ink2">{wish.notes}</p> : null}
        </div>
        <button
          type="button"
          aria-label={`Eliminar ${wish.title}`}
          onClick={() => confirm(`¿Eliminar "${wish.title}" de la lista?`) && del.mutate(wish)}
          className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full text-muted">
          <IconTrash />
        </button>
      </div>

      {wish.done_at ? (
        <div className="relative z-10 flex items-center justify-between rounded-xl bg-green-soft px-3 py-2 text-xs font-bold text-green-text">
          <span className="flex items-center gap-1.5"><IconCheck size={14} /> Lo hicieron el {fmt(wish.done_at, 'd MMM yyyy')}</span>
          <button type="button" onClick={() => save.mutate({ id: wish.id, done_at: null })} className="inline-flex min-h-6 items-center underline">deshacer</button>
        </div>
      ) : (
        <div className="relative z-10 flex gap-2">
          {wish.date_id ? (
            <Link to={`/cita/${wish.date_id}`} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-soft text-[13px] font-bold">
              <IconCalendar size={15} /> Agendado
            </Link>
          ) : (
            <Link to={`/cita/nueva?${schedule}`} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent text-[13px] font-bold text-white">
              <IconCalendar size={15} /> Agendar cita
            </Link>
          )}
          <button
            type="button"
            onClick={() => save.mutate({ id: wish.id, done_at: new Date().toISOString() })}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-green-soft text-[13px] font-bold text-green-text">
            <IconCheck size={15} /> ¡Lo hicimos!
          </button>
        </div>
      )}
    </Card>
  );
}

// ─── Fechas importantes ──────────────────────────────────
const KINDS = ['Aniversario', 'Cumpleaños', 'Día especial', 'Otro'];
const NOTIFY = [
  { label: '1 semana antes', d: 7 },
  { label: '3 días antes', d: 3 },
  { label: '1 día antes', d: 1 },
  { label: 'El mismo día', d: 0 },
];

function SpecialDates() {
  const { couple, userId, me, partner } = useApp();
  const rows = useSpecialDates(couple?.id);
  const save = useSaveSpecialDate();
  const del = useDeleteSpecialDate();
  const [today] = useState(() => new Date());
  // Si quedó algo escrito (se recargó la app), el formulario se abre solo con eso
  const [adding, setAdding] = useState(() => hasDraft('fecha:'));
  const [title, setTitle] = useDraftState('fecha:title', '');
  const [kind, setKind] = useDraftState('fecha:kind', 'Día especial');
  const [date, setDate] = useDraftState('fecha:date', '');
  const [yearly, setYearly] = useDraftState('fecha:yearly', true);
  const [notify, setNotify] = useDraftState<number[]>('fecha:notify', [7, 0]);
  const [error, setError] = useState<string | null>(null);

  const upcoming = upcomingSpecialDates(rows.data ?? [], me, partner, couple, today);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!couple || !userId) return;
    if (!title.trim()) return setError('Escribe el nombre de la fecha.');
    if (!date) return setError('Elige la fecha.');
    save.mutate(
      { couple_id: couple.id, created_by: userId, title: title.trim(), kind, date, yearly, notify_days: notify },
      {
        onSuccess: () => {
          setAdding(false);
          setTitle('');
          setDate('');
          clearDraft('fecha:');
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.4fr_1fr] lg:items-start lg:gap-6">
      {upcoming.length ? (
        <div className="flex flex-col gap-2.5">
          {upcoming.map((u) => (
            <Card key={u.key} className="flex items-center gap-3 py-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-soft text-amber-text">
                {u.kind === 'Cumpleaños' ? <IconGift size={20} /> : u.kind === 'Aniversario' ? <IconHeart size={20} /> : <IconStar size={20} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[15px] leading-snug font-bold break-words">{u.title}</p>
                <p className="text-xs font-medium text-muted first-letter:uppercase">
                  {fmt(u.next, "EEEE d 'de' MMMM")}
                  {u.years ? ` · cumplen ${u.years} ${u.years === 1 ? 'año' : 'años'}` : ''}
                </p>
                {/* En pantallas angostas los días van debajo para no apretar el título */}
                <span className={cx('mt-1.5 inline-block rounded-full px-2.5 py-1 text-xs font-bold min-[420px]:hidden', u.days <= 7 ? 'bg-accent text-white' : 'bg-soft text-ink')}>{daysLabel(u.days)}</span>
              </div>
              <span className={cx('hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-bold min-[420px]:inline', u.days <= 7 ? 'bg-accent text-white' : 'bg-soft text-ink')}>{daysLabel(u.days)}</span>
              {u.id ? (
                <button type="button" aria-label={`Eliminar ${u.title}`} onClick={() => confirm(`¿Eliminar "${u.title}"?`) && del.mutate(u.id!)} className="-mr-1 flex size-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-soft">
                  <IconTrash />
                </button>
              ) : null}
            </Card>
          ))}
          <p className="px-1 text-xs text-muted">Los cumpleaños y el aniversario se toman de sus perfiles automáticamente.</p>
        </div>
      ) : (
        <Empty text="Agreguen sus cumpleaños en Mis datos y la fecha de inicio en Perfil, o creen una fecha especial." />
      )}

      <div className="flex flex-col gap-4">
      {adding ? (
        <Card className="flex flex-col gap-4">
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <Field label="Nombre" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Primer beso, día que nos mudamos…" />
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => <Chip key={k} label={k} selected={kind === k} onClick={() => setKind(k)} />)}
            </div>
            <Field label="Fecha" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <label className="flex items-center justify-between text-[15px] font-semibold">
              Se repite cada año
              <Switch checked={yearly} onChange={setYearly} label="Se repite cada año" />
            </label>
            <div className="flex flex-col gap-2">
              <p className="text-[13px] font-semibold text-muted">Avisarnos</p>
              <div className="flex flex-wrap gap-2">
                {NOTIFY.map((n) => (
                  <Chip key={n.d} label={n.label} selected={notify.includes(n.d)} onClick={() => setNotify((x) => (x.includes(n.d) ? x.filter((v) => v !== n.d) : [...x, n.d]))} />
                ))}
              </div>
            </div>
            {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
            <Button type="submit" loading={save.isPending}>Guardar fecha</Button>
            <button type="button" onClick={() => setAdding(false)} className="text-sm font-semibold text-muted">Cancelar</button>
          </form>
        </Card>
      ) : (
        <Button kind="soft" onClick={() => setAdding(true)}>
          <IconPlus size={18} /> Agregar fecha importante
        </Button>
      )}
      </div>
    </div>
  );
}
