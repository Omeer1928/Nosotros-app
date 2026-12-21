import { useState } from 'react';
import { Link } from 'react-router';

import { ProposalCard } from '@/components/date-cards';
import { IconBell, IconCalendar, IconChevron, IconGift, IconImage, IconStar } from '@/components/icons';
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
  const pendingWishes = (wishes.data ?? []).filter((w) => !w.done_at).length;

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
  const coverUrl = useSignedUrls(MEMORIES_BUCKET, [cover]);

  const daysTo = next ? Math.ceil((new Date(next.starts_at).getTime() - now.getTime()) / 86400_000) : 0;

  return (
    <Page tabs>
      <div className="flex items-center justify-between">
        <Title sub={fmt(now, "EEEE, d 'de' MMMM")}>Hola, {me?.nickname || firstName(me?.full_name)}</Title>
        <Link to="/agenda" aria-label={pending.length ? `${pending.length} propuestas pendientes` : 'Agenda'} className="relative flex size-[46px] items-center justify-center rounded-full bg-surface shadow-card dark:shadow-none">
          <IconBell />
          {pending.length ? <span className="absolute top-[11px] right-3 size-[9px] rounded-full border-2 border-surface bg-accent" /> : null}
        </Link>
      </div>

      <InstallBanner />

      {pending.map((d) => (
        <ProposalCard key={d.id} date={d} from={partner} />
      ))}

      <Card className="rounded-[28px] p-[22px]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-muted">
              {firstName(me?.full_name)} y {firstName(partner?.full_name)} llevan
            </p>
            <p className="text-[52px] leading-[1.1] font-extrabold tracking-tighter text-accent-fg">
              {stats?.days ?? '—'} <span className="text-lg font-bold tracking-normal text-ink">días juntos</span>
            </p>
          </div>
          <div className="flex">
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
          <Link to="/perfil" className="mt-2 block text-[13px] font-semibold text-accent-fg">Agrega en Perfil desde cuándo están juntos →</Link>
        )}
      </Card>

      <div className="grid grid-cols-3">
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

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Próxima cita</h2>
          <Link to="/agenda" className="text-[13px] font-semibold text-accent-fg">Ver todo</Link>
        </div>
        {next ? (
          <Link to="/agenda" className="flex items-center gap-3.5 rounded-[22px] bg-inverse p-[18px] text-white">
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
        <Link to="/deseos?tab=fechas">
          <Card className="flex items-center gap-3.5 p-3.5">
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
        <Link to={`/recuerdo/${lastYear.id}`}>
          <Card className="flex items-center gap-3.5 p-3">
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
    </Page>
  );
}
