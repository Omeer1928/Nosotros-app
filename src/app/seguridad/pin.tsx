import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { PinPad } from '@/components/lock-screen';
import { Button, Field, Screen, Steps, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useUpdateCouple } from '@/hooks/data';
import { toIsoDate } from '@/lib/dates';
import { savePin } from '@/lib/pin';
import { useTheme } from '@/lib/theme';
import { useLock, useSettings } from '@/stores/settings';

// Paso 3 del registro (y desde Perfil): fecha de la relación + PIN de 4 dígitos
export default function PinSetup() {
  const { c } = useTheme();
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const { couple } = useApp();
  const updateCouple = useUpdateCouple();
  const setLockEnabled = useSettings((s) => s.setLockEnabled);
  const setUnlocked = useLock((s) => s.setUnlocked);
  const [since, setSince] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const done = () => (onboarding ? router.replace('/') : router.back());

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
    await saveSince();
    done();
  };

  const saveSince = async () => {
    if (!onboarding || !since || !couple) return;
    const iso = toIsoDate(since);
    if (iso) await updateCouple.mutateAsync({ id: couple.id, together_since: iso });
    else Alert.alert('Fecha inválida', 'Usa el formato DD/MM/AAAA');
  };

  return (
    <Screen>
      {onboarding ? <Steps current={3} /> : null}
      <View>
        {onboarding ? <T v="label" color={c.accentFg}>Paso 3 de 3</T> : null}
        <T v="title" style={{ fontSize: 28, marginTop: 6 }}>{first ? 'Confirma tu PIN' : 'Protege la app'}</T>
        <T v="label" style={{ marginTop: 6, fontSize: 14 }}>
          Crea un PIN de 4 dígitos. También podrás entrar con huella o Face ID.
        </T>
      </View>
      {onboarding && !first ? (
        <Field label="¿Desde cuándo están juntos? (DD/MM/AAAA)" value={since} onChangeText={setSince} keyboardType="numbers-and-punctuation" placeholder="12/09/2024" />
      ) : null}
      <View style={{ marginTop: 8 }}>
        <PinPad onComplete={onPin} error={error} />
      </View>
      {onboarding ? (
        <Button
          title="Omitir por ahora"
          kind="soft"
          onPress={async () => {
            await saveSince();
            done();
          }}
        />
      ) : null}
    </Screen>
  );
}
