import { useEffect, useRef, useState } from 'react';

import { useApp } from '@/hooks/app';
import { firstName } from '@/lib/dates';
import { unlockWithPasskey, verifyPin } from '@/lib/pin';
import { useSettings } from '@/stores/settings';

import { IconDelete, IconFingerprint, IconHeart } from './icons';
import { Avatar } from './ui';
import { cx } from '@/lib/cx';

/** Teclado numérico de 4 dígitos (también acepta el teclado físico en PC). */
export function PinPad({ onComplete, error }: { onComplete: (pin: string) => void; error?: string | null }) {
  const [pin, setPin] = useState('');
  // Siempre la versión más reciente del callback (evita cierres obsoletos al usar el teclado físico)
  const done = useRef(onComplete);
  useEffect(() => {
    done.current = onComplete;
  });

  const press = (d: string) => {
    setPin((p) => {
      const next = (p + d).slice(0, 4);
      if (next.length === 4) {
        setTimeout(() => {
          done.current(next);
          setPin('');
        }, 120);
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const keyCls = 'flex size-[76px] items-center justify-center rounded-full text-[28px] font-semibold transition active:scale-95';

  return (
    <div className="flex flex-col items-center gap-7">
      <div className="flex gap-[18px]">
        <span className="sr-only" aria-live="polite">{pin.length} de 4 dígitos</span>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cx('size-4 rounded-full', i < pin.length ? 'bg-accent' : 'border-2 border-off')} />
        ))}
      </div>
      <p className="h-5 text-sm font-semibold text-red-text" role="alert">{error}</p>
      <div className="grid grid-cols-3 gap-x-6 gap-y-3.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} className={cx(keyCls, 'bg-surface shadow-card dark:shadow-none')}>
            {d}
          </button>
        ))}
        <span />
        <button type="button" onClick={() => press('0')} className={cx(keyCls, 'bg-surface shadow-card dark:shadow-none')}>0</button>
        <button type="button" aria-label="Borrar" onClick={() => setPin((p) => p.slice(0, -1))} className={keyCls}>
          <IconDelete />
        </button>
      </div>
    </div>
  );
}

/** Pantalla de bloqueo: PIN o huella / Face ID (passkey del dispositivo). */
export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { me, partner } = useApp();
  const passkeyId = useSettings((s) => s.passkeyId);
  const [error, setError] = useState<string | null>(null);

  const bio = async () => {
    if (passkeyId && (await unlockWithPasskey(passkeyId))) onUnlock();
  };

  return (
    <div className="pt-safe pb-safe fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-bg px-8">
      <div className="mt-12 flex items-center">
        <Avatar name={me?.full_name} size={64} />
        <span className="z-10 -mx-2.5 flex size-[30px] items-center justify-center rounded-full bg-surface text-accent shadow-card">
          <IconHeart size={16} filled />
        </span>
        <Avatar name={partner?.full_name} size={64} tone="plum" />
      </div>
      <h1 className="mt-6 text-[26px] font-extrabold tracking-tight">Hola de nuevo, {me?.nickname || firstName(me?.full_name)}</h1>
      <p className="mt-1.5 mb-8 text-sm text-muted">Ingresa tu PIN para abrir Nosotros</p>
      <PinPad
        error={error}
        onComplete={async (pin) => {
          if (await verifyPin(pin)) onUnlock();
          else setError('PIN incorrecto');
        }}
      />
      {passkeyId ? (
        <button type="button" onClick={bio} className="mt-6 flex items-center gap-2 font-semibold text-accent-fg">
          <IconFingerprint size={22} /> Usar huella o Face ID
        </button>
      ) : null}
    </div>
  );
}
