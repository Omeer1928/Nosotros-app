import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatches, useNavigate } from 'react-router';

import { useApp } from '@/hooks/app';
import { useDates, useSignedUrls } from '@/hooks/data';
import { useIsDesktop } from '@/hooks/media';
import { cx } from '@/lib/cx';
import { firstName, relationshipStats } from '@/lib/dates';
import { AVATARS_BUCKET } from '@/lib/supabase';
import Agenda from '@/routes/agenda';
import Album from '@/routes/album';
import Deseos from '@/routes/deseos';
import Inicio from '@/routes/inicio';
import Perfil from '@/routes/perfil';

import { IconCalendar, IconHeart, IconHome, IconImage, IconPlus, IconStar, IconUser } from './icons';
import { Avatar } from './ui';

const tabs = [
  { to: '/', label: 'Inicio', Icon: IconHome, end: true, Page: Inicio },
  { to: '/agenda', label: 'Agenda', Icon: IconCalendar, Page: Agenda },
  { to: '/deseos', label: 'Deseos', Icon: IconStar, Page: Deseos },
  { to: '/album', label: 'Álbum', Icon: IconImage, Page: Album },
  { to: '/perfil', label: 'Perfil', Icon: IconUser, Page: Perfil },
];

/** Última pestaña visitada: es la que se ve detrás de las ventanas en escritorio. */
let lastTab = '/';

export type ModalHandle = { modal: 'md' | 'lg' | 'xl' };
const modalOf = (handle: unknown) => (handle && typeof handle === 'object' && 'modal' in handle ? (handle as ModalHandle).modal : null);

/**
 * Marco de la app:
 * - Celular (< 768 px): barra flotante abajo con botón central para crear cita.
 * - Tablet (768–1023 px): barra lateral solo con íconos.
 * - PC (≥ 1024 px): barra lateral completa con logo, menú y la pareja.
 */
export function TabLayout() {
  const { pathname } = useLocation();
  const isModal = useMatches().some((m) => modalOf(m.handle));

  useEffect(() => {
    if (tabs.some((t) => t.to === pathname)) lastTab = pathname;
  }, [pathname]);

  const item = (t: (typeof tabs)[number]) => (
    <NavLink
      key={t.to}
      to={t.to}
      end={t.end}
      className={({ isActive }) =>
        cx('flex min-w-[48px] flex-col items-center gap-0.5 py-1.5 text-[10px]', isActive ? 'font-bold text-accent-fg' : 'font-semibold text-muted')
      }>
      <t.Icon />
      {t.label}
    </NavLink>
  );

  return (
    <>
      <Sidebar />
      <div className="md:pl-[88px] lg:pl-64">
        <Outlet />
      </div>
      {isModal ? null : (
        <nav
          aria-label="Navegación principal"
          className="fixed inset-x-0 z-40 mx-auto flex h-[66px] w-[calc(100%-32px)] max-w-md items-center justify-around rounded-[33px] bg-surface px-1.5 shadow-float md:hidden"
          style={{ bottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
          {tabs.slice(0, 2).map(item)}
          <Link to="/cita/nueva" aria-label="Crear cita" className="flex size-[50px] items-center justify-center rounded-full bg-accent text-white transition active:scale-95">
            <IconPlus />
          </Link>
          {tabs.slice(2).map(item)}
        </nav>
      )}
    </>
  );
}

function Sidebar() {
  const { userId, me, partner, couple } = useApp();
  const dates = useDates(couple?.id);
  const avatars = useSignedUrls(AVATARS_BUCKET, [me?.avatar_path, partner?.avatar_path]);
  const pending = (dates.data ?? []).filter((d) => d.status === 'proposed' && d.created_by !== userId).length;
  const [now] = useState(() => new Date());
  const stats = relationshipStats(couple?.together_since ?? null, now);
  const src = (p?: string | null) => (p ? avatars.data?.[p] : null);

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[88px] flex-col gap-6 overflow-y-auto border-r [&>*]:shrink-0 border-line bg-surface px-3 py-7 md:flex lg:w-64 lg:px-5">
      <Link to="/" className="flex items-center justify-center gap-2.5 lg:justify-start lg:px-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white">
          <IconHeart filled size={20} />
        </span>
        <span className="sr-only text-[21px] font-extrabold tracking-tight lg:not-sr-only">Nosotros</span>
      </Link>

      <Link
        to="/cita/nueva"
        aria-label="Nueva cita"
        className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-accent text-[15px] font-bold text-white transition hover:brightness-95 active:scale-[0.98]">
        <IconPlus size={18} />
        <span className="hidden lg:inline">Nueva cita</span>
      </Link>

      <nav aria-label="Navegación principal" className="flex flex-col gap-1">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            title={t.label}
            className={({ isActive }) =>
              cx(
                'flex h-11 items-center justify-center gap-3 rounded-xl px-3.5 text-[15px] transition lg:justify-start',
                isActive ? 'bg-accent-soft font-bold text-accent-fg' : 'font-semibold text-ink2 hover:bg-soft',
              )
            }>
            <span className="relative">
              <t.Icon size={20} />
              {t.to === '/agenda' && pending ? <span className="absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-surface bg-plum lg:hidden" /> : null}
            </span>
            <span className="sr-only lg:not-sr-only">{t.label}</span>
            {t.to === '/agenda' && pending ? <span className="sr-only">, {pending === 1 ? '1 propuesta por responder' : `${pending} propuestas por responder`}</span> : null}
            {t.to === '/agenda' && pending ? (
              <span aria-hidden="true" className="ml-auto hidden h-5 min-w-5 items-center justify-center rounded-full bg-plum px-1.5 text-[11px] font-bold text-white lg:flex">{pending}</span>
            ) : null}
          </NavLink>
        ))}
      </nav>

      <Link to="/perfil" className="mt-auto flex items-center justify-center gap-3 rounded-2xl p-2 hover:bg-soft lg:justify-start lg:bg-bg lg:p-3.5">
        <div className="flex" aria-hidden="true">
          <Avatar name={me?.full_name} src={src(me?.avatar_path)} size={34} />
          <span className="-ml-2.5 hidden lg:block">
            <Avatar name={partner?.full_name} src={src(partner?.avatar_path)} size={34} tone="plum" />
          </span>
        </div>
        <div className="sr-only min-w-0 lg:not-sr-only">
          <p className="truncate text-sm font-bold">
            {firstName(me?.full_name)} y {firstName(partner?.full_name)}
          </p>
          <p className="text-xs text-muted">{stats ? `${stats.days} días juntos` : 'Juntos'}</p>
        </div>
      </Link>
    </aside>
  );
}

/**
 * Formularios y detalle (nueva cita, recuerdo, deseo…):
 * en el celular son pantallas completas; en escritorio se abren como ventana
 * encima de la última pestaña visitada.
 */
export function ModalLayout() {
  const desktop = useIsDesktop();
  const navigate = useNavigate();
  const matches = useMatches();
  const size = matches.map((m) => modalOf(m.handle)).find(Boolean) ?? 'md';

  const close = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(lastTab);
  };

  // El mapa de ubicación tiene su propio cierre con Esc
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !document.querySelector('[aria-label="Elegir ubicación"]')) close();
  });

  useEffect(() => {
    if (!desktop) return;
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [desktop]);

  if (!desktop) return <Outlet />;

  const Background = (tabs.find((t) => t.to === lastTab) ?? tabs[0]).Page;
  const width = { md: 'max-w-2xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];

  return (
    <>
      <div inert aria-hidden="true">
        <Background />
      </div>
      <ModalShell width={width} onClose={close}>
        <Outlet />
      </ModalShell>
    </>
  );
}

function ModalShell({ children, width, onClose }: { children: ReactNode; width: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[45] flex items-start justify-center overflow-y-auto bg-[rgb(31_26_28/0.45)] p-6 lg:p-10" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cx('my-auto w-full rounded-[28px] bg-bg py-4 shadow-[0_30px_80px_rgb(31_26_28/0.3)]', width)}>
        {children}
      </div>
    </div>
  );
}
