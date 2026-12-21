import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, type ReactNode } from 'react';

import type { Couple, Profile } from '@/lib/database.types';
import { registerForPush } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { useSettings } from '@/stores/settings';

import { useCouple, useMe, useSession } from './data';

type AppCtx = {
  ready: boolean;
  userId: string | null;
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
  const notifications = useSettings((s) => s.notificationsEnabled);

  const couple = coupleQ.data?.couple ?? null;

  // Realtime: cuando la pareja crea o acepta una cita, o se completa la vinculación
  useEffect(() => {
    if (!userId) return;
    const ch = supabase
      .channel(`couple-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couples' }, () => qc.invalidateQueries({ queryKey: ['couple'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dates' }, () => qc.invalidateQueries({ queryKey: ['dates'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memories' }, () => qc.invalidateQueries({ queryKey: ['memories'] }))
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, qc]);

  useEffect(() => {
    if (userId && notifications) registerForPush(userId).catch(() => {});
  }, [userId, notifications]);

  const signedIn = !!session;
  const ready = !loading && (!signedIn || (me.isFetched && coupleQ.isFetched));

  const value: AppCtx = {
    ready,
    userId,
    me: me.data ?? null,
    couple,
    partner: coupleQ.data?.partner ?? null,
    signedIn,
    onboarded: !!me.data?.full_name,
    paired: !!couple?.user_b,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera de AppProvider');
  return v;
}
