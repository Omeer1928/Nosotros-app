import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, Outlet, RouterProvider, createBrowserRouter, useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';

import './index.css';

import { LockScreen } from '@/components/pin';
import { ProfileForm } from '@/components/profile-form';
import { TabLayout } from '@/components/tab-layout';
import { Spinner } from '@/components/ui';
import { AppProvider, useApp } from '@/hooks/app';
import { supabaseConfigured } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import Agenda from '@/routes/agenda';
import Album from '@/routes/album';
import Inicio from '@/routes/inicio';
import Login from '@/routes/login';
import NuevaCita from '@/routes/nueva-cita';
import NuevoRecuerdo from '@/routes/nuevo-recuerdo';
import Perfil from '@/routes/perfil';
import Recuerdo from '@/routes/recuerdo';
import SeguridadPin from '@/routes/seguridad-pin';
import Setup from '@/routes/setup';
import Vincular from '@/routes/vincular';
import { useLock, useSettings } from '@/stores/settings';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } } });

/** Decide a qué parte de la app puede entrar el usuario según su estado. */
function Gate() {
  const { ready, signedIn, onboarded, paired } = useApp();
  const { pathname, search } = useLocation();
  const lockEnabled = useSettings((s) => s.lockEnabled);
  const { unlocked, setUnlocked } = useLock();
  useTheme();

  // Se vuelve a bloquear si la app pasa más de 30 s en segundo plano
  const hiddenAt = useRef<number | null>(null);
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > 30_000) setUnlocked(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [setUnlocked]);

  if (!ready) return <Spinner />;

  const at = (p: string) => pathname === p;
  if (!signedIn) return at('/login') ? <Outlet /> : <Navigate to="/login" replace />;
  if (!onboarded) return at('/registro') ? <Outlet /> : <Navigate to="/registro" replace />;
  if (!paired) return at('/vincular') ? <Outlet /> : <Navigate to="/vincular" replace />;
  // Quien mostró su QR también pasa al paso 3 cuando su pareja lo escanea
  if (at('/vincular')) return <Navigate to="/seguridad/pin?registro=1" replace />;
  if (at('/login') || at('/registro')) return <Navigate to="/" replace />;

  const showLock = lockEnabled && !unlocked && !(at('/seguridad/pin') && search.includes('registro'));
  return (
    <>
      <Outlet />
      {showLock ? <LockScreen onUnlock={() => setUnlocked(true)} /> : null}
    </>
  );
}

function Root() {
  // Service worker: la app funciona offline y se actualiza sola al publicar una versión nueva
  useRegisterSW({ immediate: true });
  return (
    <AppProvider>
      <Gate />
    </AppProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <Login /> },
      { path: '/registro', element: <ProfileForm onboarding /> },
      { path: '/vincular', element: <Vincular /> },
      { path: '/seguridad/pin', element: <SeguridadPin /> },
      { path: '/mis-datos', element: <ProfileForm /> },
      { path: '/cita/nueva', element: <NuevaCita /> },
      { path: '/recuerdo/nuevo', element: <NuevoRecuerdo /> },
      { path: '/recuerdo/:id', element: <Recuerdo /> },
      {
        element: <TabLayout />,
        children: [
          { index: true, element: <Inicio /> },
          { path: '/agenda', element: <Agenda /> },
          { path: '/album', element: <Album /> },
          { path: '/perfil', element: <Perfil /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {supabaseConfigured ? (
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    ) : (
      <Setup />
    )}
  </StrictMode>,
);
