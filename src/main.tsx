import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, Outlet, RouterProvider, createBrowserRouter, useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';

import './index.css';

import { LockScreen } from '@/components/pin';
import { ProfileForm } from '@/components/profile-form';
import { ModalLayout, TabLayout, type ModalHandle } from '@/components/tab-layout';
import { Spinner } from '@/components/ui';
import { AppProvider, useApp } from '@/hooks/app';
import { supabaseConfigured } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import Agenda from '@/routes/agenda';
import Album from '@/routes/album';
import Deseos from '@/routes/deseos';
import Inicio from '@/routes/inicio';
import Cita from '@/routes/cita';
import Deseo from '@/routes/deseo';
import EditarDeseo from '@/routes/editar-deseo';
import EditarRecuerdo from '@/routes/editar-recuerdo';
import Login from '@/routes/login';
import NuevaClave from '@/routes/nueva-clave';
import NuevaCita from '@/routes/nueva-cita';
import NuevoDeseo from '@/routes/nuevo-deseo';
import NuevoRecuerdo from '@/routes/nuevo-recuerdo';
import Perfil from '@/routes/perfil';
import Recuerdo from '@/routes/recuerdo';
import SeguridadPin from '@/routes/seguridad-pin';
import Setup from '@/routes/setup';
import Vincular from '@/routes/vincular';
import { inactiveFor, touchActivity, useLock, useSettings } from '@/stores/settings';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } } });

/** Decide a qué parte de la app puede entrar el usuario según su estado. */
function Gate() {
  const { ready, signedIn, onboarded, paired } = useApp();
  const { pathname, search } = useLocation();
  const lockEnabled = useSettings((s) => s.lockEnabled);
  const { unlocked, setUnlocked } = useLock();
  useTheme();

  // Registra actividad y vuelve a pedir el PIN solo tras el tiempo elegido en Perfil (5 min por defecto)
  const lockAfterMin = useSettings((s) => s.lockAfterMin);
  useEffect(() => {
    let last = 0;
    const onActivity = () => {
      if (Date.now() - last > 15_000) {
        last = Date.now();
        if (useLock.getState().unlocked) touchActivity();
      }
    };
    const onVis = () => {
      if (document.hidden) {
        if (useLock.getState().unlocked) touchActivity();
      } else if (inactiveFor() > lockAfterMin * 60_000) {
        setUnlocked(false);
      }
    };
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    window.addEventListener('pagehide', onVis);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('pagehide', onVis);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [lockAfterMin, setUnlocked]);

  if (!ready) return <Spinner />;

  const at = (p: string) => pathname === p;
  // El enlace de "olvidé mi contraseña" abre esta pantalla con o sin sesión
  if (at('/nueva-clave')) return <Outlet />;
  if (!signedIn) return at('/login') ? <Outlet /> : <Navigate to="/login" replace />;
  if (!onboarded) return at('/registro') ? <Outlet /> : <Navigate to="/registro" replace />;
  if (!paired) return at('/vincular') ? <Outlet /> : <Navigate to="/vincular" replace />;
  // Quien mostró su QR también pasa al paso 3 cuando su pareja lo escanea
  if (at('/vincular')) return <Navigate to="/seguridad/pin?registro=1" replace />;
  if (at('/login') || at('/registro')) return <Navigate to="/" replace />;

  const showLock = lockEnabled && !unlocked && !(at('/seguridad/pin') && search.includes('registro'));
  return (
    <>
      {/* Con la app bloqueada, lo de atrás no se puede tocar ni leer con lector de pantalla */}
      <div inert={showLock} aria-hidden={showLock || undefined}>
        <Outlet />
      </div>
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
      { path: '/nueva-clave', element: <NuevaClave /> },
      { path: '/registro', element: <ProfileForm onboarding /> },
      { path: '/vincular', element: <Vincular /> },
      { path: '/seguridad/pin', element: <SeguridadPin /> },
      {
        element: <TabLayout />,
        children: [
          { index: true, element: <Inicio /> },
          { path: '/agenda', element: <Agenda /> },
          { path: '/deseos', element: <Deseos /> },
          { path: '/album', element: <Album /> },
          { path: '/perfil', element: <Perfil /> },
          {
            // En escritorio estas pantallas se abren como ventana sobre la pestaña anterior
            element: <ModalLayout />,
            children: [
              { path: '/mis-datos', element: <ProfileForm />, handle: { modal: 'md' } satisfies ModalHandle },
              { path: '/cita/nueva', element: <NuevaCita />, handle: { modal: 'xl' } satisfies ModalHandle },
              { path: '/cita/:id/otra-fecha', element: <NuevaCita mode="counter" />, handle: { modal: 'xl' } satisfies ModalHandle },
              { path: '/cita/:id/editar', element: <NuevaCita mode="edit" />, handle: { modal: 'xl' } satisfies ModalHandle },
              { path: '/recuerdo/nuevo', element: <NuevoRecuerdo />, handle: { modal: 'md' } satisfies ModalHandle },
              { path: '/deseos/nuevo', element: <NuevoDeseo />, handle: { modal: 'md' } satisfies ModalHandle },
              { path: '/deseos/:id', element: <Deseo />, handle: { modal: 'md' } satisfies ModalHandle },
              { path: '/deseos/:id/editar', element: <EditarDeseo />, handle: { modal: 'md' } satisfies ModalHandle },
              { path: '/cita/:id', element: <Cita />, handle: { modal: 'md' } satisfies ModalHandle },
              { path: '/recuerdo/:id', element: <Recuerdo />, handle: { modal: 'lg' } satisfies ModalHandle },
              { path: '/recuerdo/:id/editar', element: <EditarRecuerdo />, handle: { modal: 'md' } satisfies ModalHandle },
            ],
          },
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
