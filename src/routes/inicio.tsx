import { useState } from 'react';
import { Link } from 'react-router';

import { ProposalCard } from '@/components/date-cards';
import { catOf } from '@/components/wish-categories';
import { IconBell, IconCalendar, IconChevron, IconGift, IconImage, IconPlus, IconStar } from '@/components/icons';
import { InstallBanner } from '@/components/install-banner';
import { Avatar, Card, Page, Title } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { coverOf, useDates, useMemories, useSignedUrls, useSpecialDates, useWishes } from '@/hooks/data';
import { firstName, fmt, relationshipStats } from '@/lib/dates';
import { daysLabel, upcomingSpecialDates } from '@/lib/special';
import { AVATARS_BUCKET, MEMORIES_BUCKET } from '@/lib/supabase';

export default function Inicio() {
  const { userId, me, partner, couple } = useApp();
  const dates = useDates(couple?.id);
  const memories = useMemories(couple?.id);
  const [now] = useState(() => new Date());
  const avatars = useSignedUrls(AVATARS_BUCKET, [me?.avatar_path, partner?.avatar_path]);
  const special = useSpecialDates(couple?.id);
  const wishes = useWishes(couple?.id);
  const nextSpecial = upcomingSpecialDates(special.data ?? [], me, partner, couple, now)[0];
  const openWishes = (wishes.data ?? []).filter((w) => !w.done_at);
  const pendingWishes = openWishes.length;

  const all = dates.data ?? [];
  const pending = all.filter((d) => d.status === 'proposed' && d.created_by !== userId);
  const next = all.find((d) => d.status === 'accepted' && new Date(d.starts_at) > now);
  const stats = relationshipStats(couple?.together_since ?? null, now);

  // "Hace un año": recuerdo de esta misma semana del año pasado
  const lastYear = (memories.data ?? []).find((m) => {
    const d = new Date(`${m.memory_date}T00:00:00`);
    const sameYearAgo = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
    return d.getFullYear() === now.getFullYear() - 1 && Math.abs(sameYearAgo.getTime() - now.getTime()) <= 3 * 86400_000;
  });
  const cover = lastYear ? coverOf(lastYear) : undefined;
  // Últimos recuerdos: solo se muestran en el panel de escritorio
  const recent = (memories.data ?? []).slice(0, 4);
  const coverUrl = useSignedUrls(MEMORIES_BUCKET, [cover, ...recent.map(coverOf)]);

  const daysTo = next ? Math.ceil((new Date(next.starts_at).getTime() - now.getTime()) / 86400_000) : 0;

  return (
    <Page tabs>
      <div className="flex items-center justify-between">
        <Title sub={fmt(now, "EEEE, d 'de' MMMM")}>Hola, {me?.nickname || firstName(me?.full_name)}</Title>
        <div className="flex items-center gap-2.5">
          <Link to="/recuerdo/nuevo" className="hidden h-[46px] items-center gap-2 rounded-[14px] border border-line bg-surface px-4 text-sm font-bold xl:flex">
            <IconImage size={18} className="text-plum-fg" /> Subir recuerdo
          </Link>
          <Link to="/agenda" aria-label={pending.length ? `${pending.length} propuestas pendientes` : 'Agenda'} className="relative flex size-[46px] items-center justify-center rounded-full bg-surface shadow-card xl:rounded-[14px] xl:border xl:border-line xl:shadow-none dark:shadow-none">
            <IconBell />
            {pending.length ? <span className="absolute top-[11px] right-3 size-[9px] rounded-full border-2 border-surface bg-accent" /> : null}
          </Link>
        </div>
      </div>

      <InstallBanner />

      {/* Celular y tablet: una columna. PC (≥ 1280 px): panel en cuadrícula de 12 columnas */}
      <div className="flex flex-col gap-4 xl:grid xl:grid-flow-row-dense xl:grid-cols-12 xl:gap-5">
      {pending.length ? (
        <div className="flex flex-col gap-4 xl:order-3 xl:col-span-7">
          {pending.map((d) => (
            <ProposalCard key={d.id} date={d} from={partner} />
          ))}
        </div>
      ) : null}

      <Card className="flex flex-col justify-between rounded-[28px] p-[22px] xl:order-1 xl:col-span-7 xl:p-7">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-muted">
              {firstName(me?.full_name)} y {firstName(partner?.full_name)} llevan
            </p>
            <p className="text-[44px] leading-[1.1] font-extrabold tracking-tighter text-accent-fg min-[375px]:text-[52px] xl:text-[72px]">
              {stats?.days ?? '—'} <span className="text-lg font-bold tracking-normal whitespace-nowrap text-ink">días juntos</span>
            </p>
          </div>
          <div className="hidden min-[360px]:flex">
            <Avatar name={me?.full_name} src={me?.avatar_path ? avatars.data?.[me.avatar_path] : null} />
            <span className="-ml-3">
              <Avatar name={partner?.full_name} src={partner?.avatar_path ? avatars.data?.[partner.avatar_path] : null} tone="plum" />
            </span>
          </div>
        </div>
        {stats ? (
          <>
            <div className="mt-[18px] h-1.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={Math.round(stats.progress * 100)} aria-label="Avance al próximo aniversario">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(stats.progress * 100)}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-muted">
              {stats.toNext === 0 ? '¡Hoy es su aniversario!' : `${stats.toNext} días para su aniversario n.° ${stats.years} · ${fmt(stats.nextDate, 'd MMM')}`}
            </p>
          </>
        ) : (
          <Link to="/perfil" className="mt-1 block py-1.5 text-[13px] font-semibold text-accent-fg">Agrega en Perfil desde cuándo están juntos →</Link>
        )}
      </Card>

      <div className="grid grid-cols-3 xl:hidden">
        {[
          { to: '/cita/nueva', label: 'Nueva cita', cls: 'bg-accent-soft text-accent-fg', Icon: IconCalendar },
          { to: '/recuerdo/nuevo', label: 'Recuerdo', cls: 'bg-plum-soft text-plum-fg', Icon: IconImage },
          { to: '/deseos', label: pendingWishes ? `Deseos · ${pendingWishes}` : 'Deseos', cls: 'bg-amber-soft text-amber-text', Icon: IconStar },
        ].map(({ to, label, cls, Icon }) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-2 text-[13px] font-semibold">
            <span className={`flex size-14 items-center justify-center rounded-[20px] transition active:scale-95 ${cls}`}>
              <Icon />
            </span>
            {label}
          </Link>
        ))}
      </div>

      <section className="flex flex-col gap-3 xl:order-2 xl:col-span-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Próxima cita</h2>
          <Link to="/agenda" className="-my-1 py-1.5 text-[13px] font-semibold text-accent-fg">Ver todo</Link>
        </div>
        {next ? (
          <Link to="/agenda" className="flex items-center gap-3.5 rounded-[22px] bg-inverse p-[18px] text-white xl:flex-1 xl:rounded-[26px] xl:p-6">
            <div className="flex h-16 w-[58px] shrink-0 flex-col items-center justify-center rounded-2xl bg-white/10">
              <span className="text-[11px] font-semibold uppercase opacity-80">{fmt(next.starts_at, 'EEE')}</span>
              <span className="text-2xl leading-tight font-extrabold">{fmt(next.starts_at, 'd')}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold">{next.title}</p>
              <p className="mt-0.5 truncate text-[13px] opacity-75">
                {fmt(next.starts_at, 'h:mm a')}
                {next.place_name ? ` · ${next.place_name}` : ''}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-accent px-2.5 py-1.5 text-xs font-bold">
              {daysTo <= 0 ? 'hoy' : daysTo === 1 ? 'mañana' : `en ${daysTo} días`}
            </span>
          </Link>
        ) : (
          <Card className="text-[13px] font-semibold text-muted">Aún no hay citas aceptadas. ¡Propón una!</Card>
        )}
      </section>

      {nextSpecial && nextSpecial.days <= 60 ? (
        <Link to="/deseos?tab=fechas" className="xl:order-4 xl:col-span-5">
          <Card className="flex items-center gap-3.5 p-3.5 xl:h-full xl:p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-soft text-amber-text">
              <IconGift size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-amber-text">Próxima fecha importante</p>
              <p className="mt-0.5 truncate text-[15px] font-bold">{nextSpecial.title}</p>
              <p className="text-[13px] text-muted first-letter:uppercase">{fmt(nextSpecial.next, "EEEE d 'de' MMMM")}</p>
            </div>
            <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-white">{daysLabel(nextSpecial.days)}</span>
          </Card>
        </Link>
      ) : null}

      {lastYear ? (
        <Link to={`/recuerdo/${lastYear.id}`} className="xl:order-6 xl:col-span-5">
          <Card className="flex items-center gap-3.5 p-3 xl:h-full">
            <div className="size-[76px] shrink-0 overflow-hidden rounded-2xl bg-plum-soft">
              {cover && coverUrl.data?.[cover] ? <img src={coverUrl.data[cover]} alt="" className="size-full object-cover" /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-plum-fg">Hace un año</p>
              <p className="mt-0.5 truncate text-[15px] font-bold">{lastYear.title}</p>
              <p className="text-[13px] text-muted">{fmt(lastYear.memory_date, 'd MMM yyyy')}</p>
            </div>
            <IconChevron className="text-muted" />
          </Card>
        </Link>
      ) : null}

      <section className="hidden flex-col gap-3.5 xl:order-5 xl:col-span-7 xl:flex">
        <Card className="flex flex-col gap-3.5 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Deseos pendientes</h2>
            <Link to="/deseos" className="-my-1 py-1.5 text-[13px] font-bold text-accent-fg">{pendingWishes ? `Ver los ${pendingWishes}` : 'Agregar'}</Link>
          </div>
          {openWishes.length ? (
            <div className="grid grid-cols-3 gap-3">
              {openWishes.slice(0, 3).map((w) => {
                const c = catOf(w.category);
                return (
                  <Link key={w.id} to="/deseos" className="flex flex-col gap-2 rounded-2xl border border-line p-3.5 hover:bg-soft">
                    <span className={`flex size-9 items-center justify-center rounded-xl ${c.tone}`}><c.Icon size={18} /></span>
                    <p className="truncate text-sm font-bold">{w.title}</p>
                    <p className="truncate text-xs text-muted">{w.category}</p>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-[13px] font-semibold text-muted">Agreguen lugares que quieran conocer juntos.</p>
          )}
        </Card>
      </section>

      <section className="hidden flex-col gap-3.5 xl:order-7 xl:col-span-12 xl:flex">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Últimos recuerdos</h2>
          <Link to="/album" className="-my-1 py-1.5 text-[13px] font-bold text-accent-fg">Ir al álbum</Link>
        </div>
        {recent.length ? (
          <div className="grid grid-cols-4 gap-4">
            {recent.map((m) => {
              const p = coverOf(m);
              return (
                <Link key={m.id} to={`/recuerdo/${m.id}`} className="flex flex-col gap-2">
                  <div className="aspect-[4/3] overflow-hidden rounded-[18px] bg-plum-soft">
                    {p && coverUrl.data?.[p] ? <img src={coverUrl.data[p]} alt="" loading="lazy" className="size-full object-cover" /> : null}
                  </div>
                  <p className="truncate px-1 text-sm font-bold">{m.title}</p>
                </Link>
              );
            })}
          </div>
        ) : (
          <Link to="/recuerdo/nuevo" className="flex items-center gap-3 rounded-[22px] border border-dashed border-line p-5 text-sm font-semibold text-muted hover:bg-soft">
            <IconPlus size={18} /> Suban su primer recuerdo juntos
          </Link>
        )}
      </section>
      </div>
    </Page>
  );
}
