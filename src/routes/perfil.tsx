import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { IconBell, IconCalendar, IconClock, IconFingerprint, IconHeart, IconLock, IconLogout, IconMoon, IconUnlink, IconUser } from '@/components/icons';
import { InstallBanner } from '@/components/install-banner';
import { Avatar, Card, IconBadge, Page, Row, Switch, Title } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { unlinkCouple, useDates, useMemories, useSignedUrls, useUpdateCouple } from '@/hooks/data';
import { firstName, relationshipStats } from '@/lib/dates';
import { canUsePasskey, clearPin, createPasskey } from '@/lib/pin';
import { disablePush, enablePush, isIOS, isStandalone, pushState } from '@/lib/push';
import { AVATARS_BUCKET, supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { useSettings } from '@/stores/settings';
import { clearDraft } from '@/lib/draft';

export default function Perfil() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { userId, email, me, partner, couple } = useApp();
  const { dark } = useTheme();
  const s = useSettings();
  const dates = useDates(couple?.id);
  const memories = useMemories(couple?.id);
  const updateCouple = useUpdateCouple();
  const avatars = useSignedUrls(AVATARS_BUCKET, [me?.avatar_path, partner?.avatar_path]);
  const stats = relationshipStats(couple?.together_since ?? null);
  const [push, setPush] = useState(pushState);
  const [note, setNote] = useState<string | null>(null);

  const togglePush = async (on: boolean) => {
    setNote(null);
    if (!userId) return;
    if (!on) {
      await disablePush();
      setPush('default');
      return;
    }
    if (isIOS() && !isStandalone()) return setNote('En iPhone, primero instala la app: Compartir → "Agregar a pantalla de inicio".');
    const r = await enablePush(userId);
    if (r === 'denied') setNote('El permiso está bloqueado. Actívalo en los ajustes del navegador para este sitio.');
    if (r === 'unsupported') setNote('Este navegador no permite notificaciones.');
    setPush(pushState());
  };

  const toggleLock = (on: boolean) => {
    if (on) navigate('/seguridad/pin');
    else {
      clearPin();
      s.setLockEnabled(false);
      s.setPasskeyId(null);
    }
  };

  const toggleBio = async (on: boolean) => {
    if (!on) return s.setPasskeyId(null);
    if (!(await canUsePasskey())) return setNote('Este dispositivo no tiene huella o Face ID disponible para la web.');
    try {
      const id = await createPasskey(email ?? 'Nosotros');
      if (id) s.setPasskeyId(id);
    } catch {
      /* cancelado */
    }
  };

  const unlink = async () => {
    if (!confirm('¿Desvincular pareja? Se eliminarán las citas y recuerdos compartidos. No se puede deshacer.')) return;
    await unlinkCouple();
    qc.invalidateQueries();
  };

  const stat = (n: number | string, label: string, border = false) => (
    <div className={`flex-1 text-center ${border ? 'border-x border-line' : ''}`}>
      <p className="text-xl font-extrabold">{n}</p>
      <p className="text-xs font-medium text-muted">{label}</p>
    </div>
  );

  return (
    <Page tabs size="2xl">
      <Title>Perfil</Title>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start">
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col items-center rounded-[28px] p-5">
            <div className="flex items-center">
              <Avatar name={me?.full_name} src={me?.avatar_path ? avatars.data?.[me.avatar_path] : null} size={60} />
              <span className="z-10 -mx-2 flex size-[26px] items-center justify-center rounded-full bg-surface text-accent shadow-card">
                <IconHeart size={13} filled />
              </span>
              <Avatar name={partner?.full_name} src={partner?.avatar_path ? avatars.data?.[partner.avatar_path] : null} size={60} tone="plum" />
            </div>
            <p className="mt-3 text-[19px] font-extrabold">
              {firstName(me?.full_name)} y {firstName(partner?.full_name)}
            </p>
            <label className="mt-1 flex items-center gap-2 text-[13px] text-muted">
              Juntos desde
              <input
                type="date"
                value={couple?.together_since ?? ''}
                onChange={(e) => couple && updateCouple.mutate({ id: couple.id, together_since: e.target.value || null })}
                className="rounded-lg bg-soft px-2 py-1 font-semibold text-ink outline-none"
              />
            </label>
            <div className="mt-4 flex w-full rounded-[18px] bg-bg py-3">
              {stat(dates.data?.filter((d) => d.status !== 'proposed').length ?? 0, 'citas')}
              {stat(memories.data?.length ?? 0, 'recuerdos', true)}
              {stat(stats?.days ?? '—', 'días')}
            </div>
          </Card>
          <InstallBanner />
        </div>

        <div className="flex flex-col gap-4">
          <Card className="py-1">
            <Row icon={<IconBadge><IconUser size={17} /></IconBadge>} label="Mis datos" onClick={() => navigate('/mis-datos')} />
            <Row icon={<IconBadge><IconCalendar size={17} /></IconBadge>} label="Agenda y fechas" last onClick={() => navigate('/agenda')} />
          </Card>

          <Card className="py-1">
            <Row icon={<IconBadge tone="plum"><IconBell size={17} /></IconBadge>} label="Notificaciones" right={<Switch label="Notificaciones" checked={push === 'granted'} onChange={togglePush} />} />
            <Row icon={<IconBadge tone="plum"><IconMoon /></IconBadge>} label="Modo oscuro" right={<Switch label="Modo oscuro" checked={dark} onChange={(v) => s.setThemeMode(v ? 'dark' : 'light')} />} />
            <Row icon={<IconBadge tone="plum"><IconLock /></IconBadge>} label="PIN de acceso" right={<Switch label="PIN de acceso" checked={s.lockEnabled} onChange={toggleLock} />} last={!s.lockEnabled} />
            {s.lockEnabled ? (
              <>
                <Row
                  icon={<IconBadge tone="plum"><IconClock size={17} /></IconBadge>}
                  label="Pedir PIN tras"
                  right={
                    <select
                      aria-label="Pedir PIN después de"
                      value={s.lockAfterMin}
                      onChange={(e) => s.setLockAfterMin(Number(e.target.value))}
                      className="rounded-lg bg-soft px-2 py-1.5 text-sm font-semibold text-ink outline-none">
                      <option value={0}>Siempre</option>
                      <option value={1}>1 min</option>
                      <option value={5}>5 min</option>
                      <option value={15}>15 min</option>
                      <option value={60}>1 hora</option>
                      <option value={480}>8 horas</option>
                    </select>
                  }
                />
                <Row icon={<IconBadge tone="plum"><IconFingerprint size={17} strokeWidth={1.9} /></IconBadge>} label="Huella o Face ID" right={<Switch label="Huella o Face ID" checked={!!s.passkeyId} onChange={toggleBio} />} last />
              </>
            ) : null}
          </Card>
          {note ? <p role="status" className="rounded-2xl bg-amber-soft px-4 py-3 text-[13px] font-semibold text-amber-text">{note}</p> : null}

          <Card className="py-1">
            <Row icon={<IconBadge tone="red"><IconUnlink /></IconBadge>} label="Desvincular pareja" danger onClick={unlink} />
            <Row icon={<IconBadge tone="soft"><IconLogout /></IconBadge>} label="Cerrar sesión" last onClick={() => {
              clearDraft();
              void supabase.auth.signOut();
            }} />
          </Card>

          <button type="button" onClick={() => s.setThemeMode('system')} className="min-h-9 text-center text-xs text-muted">
            Tema: {s.themeMode === 'system' ? 'según el sistema' : s.themeMode === 'dark' ? 'oscuro' : 'claro'}
            {s.themeMode !== 'system' ? ' · toca para seguir al sistema' : ''}
          </button>
        </div>
      </div>
    </Page>
  );
}
