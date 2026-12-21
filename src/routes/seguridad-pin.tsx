import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { PinPad } from '@/components/pin';
import { Button, Field, Page, Steps, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useUpdateCouple } from '@/hooks/data';
import { canUsePasskey, createPasskey, savePin } from '@/lib/pin';
import { useLock, useSettings } from '@/stores/settings';

// Paso 3 del registro (y desde Perfil): fecha de la relación + PIN + huella/Face ID opcional
export default function SeguridadPin() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const registro = params.has('registro');
  const { couple, email } = useApp();
  const updateCouple = useUpdateCouple();
  const setLockEnabled = useSettings((s) => s.setLockEnabled);
  const setPasskeyId = useSettings((s) => s.setPasskeyId);
  const setUnlocked = useLock((s) => s.setUnlocked);

  const [since, setSince] = useState(couple?.together_since ?? '');
  const [first, setFirst] = useState<string | null>(null);
  const [step, setStep] = useState<'pin' | 'bio'>('pin');
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    if (registro && since && couple && since !== couple.together_since) {
      await updateCouple.mutateAsync({ id: couple.id, together_since: since });
    }
    navigate(registro ? '/' : '/perfil', { replace: true });
  };

  const onPin = async (pin: string) => {
    if (!first) {
      setFirst(pin);
      setError(null);
      return;
    }
    if (pin !== first) {
      setFirst(null);
      setError('Los PIN no coinciden, intenta de nuevo');
      return;
    }
    await savePin(pin);
    setLockEnabled(true);
    setUnlocked(true);
    if (await canUsePasskey()) setStep('bio');
    else await finish();
  };

  if (step === 'bio') {
    return (
      <Page className="md:max-w-md">
        {registro ? <Steps current={3} /> : <TopBar title="Seguridad" />}
        <h1 className="mt-6 text-[28px] leading-tight font-extrabold tracking-tight">¿Usar huella o Face ID?</h1>
        <p className="text-sm text-muted">Así abres la app más rápido. El PIN seguirá funcionando.</p>
        <Button
          className="mt-4"
          onClick={async () => {
            try {
              const id = await createPasskey(email ?? 'Nosotros');
              if (id) setPasskeyId(id);
            } catch {
              /* el usuario canceló */
            }
            await finish();
          }}>
          Activar
        </Button>
        <Button kind="soft" onClick={finish}>Ahora no</Button>
      </Page>
    );
  }

  return (
    <Page className="md:max-w-md">
      {registro ? <Steps current={3} /> : <TopBar title="Seguridad" />}
      <div>
        {registro ? <p className="text-[13px] font-semibold text-accent-fg">Paso 3 de 3</p> : null}
        <h1 className="mt-1.5 text-[28px] leading-tight font-extrabold tracking-tight">{first ? 'Confirma tu PIN' : 'Protege la app'}</h1>
        <p className="mt-1.5 text-sm text-muted">Crea un PIN de 4 dígitos para abrir Nosotros en este dispositivo.</p>
      </div>
      {registro && !first ? <Field label="¿Desde cuándo están juntos?" type="date" value={since} onChange={(e) => setSince(e.target.value)} /> : null}
      <div className="mt-2">
        <PinPad onComplete={onPin} error={error} />
      </div>
      {registro ? <Button kind="soft" onClick={finish}>Omitir por ahora</Button> : null}
    </Page>
  );
}
