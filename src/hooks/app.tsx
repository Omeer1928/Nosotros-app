import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, type ReactNode } from 'react';

import type { Couple, Profile } from '@/lib/database.types';
import { refreshPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';

import { useCouple, useMe, useSession } from './data';

type AppCtx = {
  ready: boolean;
  userId: string | null;
  email: string | null;
  me: Profile | null;
  couple: Couple | null;
  partner: Profile | null;
  signedIn: boolean;
  onboarded: boolean;
  paired: boolean;
};

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { session, loading, userId } = useSession();
  const me = useMe(userId);
  const coupleQ = useCouple(userId);
  const couple = coupleQ.data?.couple ?? null;

  // Realtime: la pantalla se actualiza cuando la pareja crea/acepta citas, sube recuerdos o se vincula
  useEffect(() => {
    if (!userId) return;
    const ch = supabase
      .channel(`couple-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couples' }, () => qc.invalidateQueries({ queryKey: ['couple'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dates' }, () => qc.invalidateQueries({ queryKey: ['dates'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memories' }, () => qc.invalidateQueries({ queryKey: ['memories'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wishes' }, () => qc.invalidateQueries({ queryKey: ['wishes'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'special_dates' }, () => qc.invalidateQueries({ queryKey: ['special'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memory_comments' }, () => qc.invalidateQueries({ queryKey: ['memory'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memory_media' }, () => {
        qc.invalidateQueries({ queryKey: ['memories'] });
        qc.invalidateQueries({ queryKey: ['memory'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, qc]);

  useEffect(() => {
    if (userId) refreshPush(userId).catch(() => {});
  }, [userId]);

  // Sesión de una cuenta sin perfil (se borró): cerrar sesión en vez de quedarse trabado en el registro
  const missingProfile = (me.error as { code?: string } | null)?.code === 'PGRST116';
  useEffect(() => {
    if (missingProfile) void supabase.auth.signOut({ scope: 'local' });
  }, [missingProfile]);

  const signedIn = !!session;
  const ready = !loading && (!signedIn || (me.isFetched && coupleQ.isFetched));

  return (
    <Ctx.Provider
      value={{
        ready,
        userId,
        email: session?.user.email ?? null,
        me: me.data ?? null,
        couple,
        partner: coupleQ.data?.partner ?? null,
        signedIn,
        onboarded: !!me.data?.full_name,
        paired: !!couple?.user_b,
      }}>
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera de AppProvider');
  return v;
}
