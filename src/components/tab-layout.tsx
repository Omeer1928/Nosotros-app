import { Link, NavLink, Outlet } from 'react-router';

import { IconCalendar, IconHome, IconImage, IconPlus, IconStar, IconUser } from './icons';
import { cx } from '@/lib/cx';

const tabs = [
  { to: '/', label: 'Inicio', Icon: IconHome, end: true },
  { to: '/agenda', label: 'Agenda', Icon: IconCalendar },
  { to: '/deseos', label: 'Deseos', Icon: IconStar },
  { to: '/album', label: 'Álbum', Icon: IconImage },
  { to: '/perfil', label: 'Perfil', Icon: IconUser },
];

/** Pantallas principales con barra de navegación flotante y botón central para crear cita. */
export function TabLayout() {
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
      <Outlet />
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 z-40 mx-auto flex h-[66px] w-[calc(100%-32px)] max-w-md items-center justify-around rounded-[33px] bg-surface px-1.5 shadow-float"
        style={{ bottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
        {tabs.slice(0, 2).map(item)}
        <Link to="/cita/nueva" aria-label="Crear cita" className="flex size-[50px] items-center justify-center rounded-full bg-accent text-white transition active:scale-95">
          <IconPlus />
        </Link>
        {tabs.slice(2).map(item)}
      </nav>
    </>
  );
}
