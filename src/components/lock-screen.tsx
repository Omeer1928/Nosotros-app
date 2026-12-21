import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/hooks/app';
import { canUseBiometrics, unlockWithBiometrics, verifyPin } from '@/lib/pin';
import { font, useTheme } from '@/lib/theme';
import { useSettings } from '@/stores/settings';

import { IconDelete, IconFingerprint, IconHeart } from './icons';
import { Avatar, T } from './ui';

export function PinPad({ onComplete, error }: { onComplete: (pin: string) => void; error?: string | null }) {
  const { c } = useTheme();
  const [pin, setPin] = useState('');

  const press = (d: string) => {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      onComplete(next);
      setTimeout(() => setPin(''), 250);
    }
  };

  const key = (label: string) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => press(label)}
      style={({ pressed }) => [styles.key, { backgroundColor: c.surface, opacity: pressed ? 0.6 : 1 }]}>
      <Text style={{ fontFamily: font.semibold, fontSize: 28, color: c.text }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ alignItems: 'center', gap: 28 }}>
      <View style={{ flexDirection: 'row', gap: 18 }} accessibilityLabel={`${pin.length} de 4 dígitos`}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < pin.length ? c.accent : 'transparent', borderWidth: i < pin.length ? 0 : 2, borderColor: c.off }}
          />
        ))}
      </View>
      {error ? <Text style={{ color: c.redText, fontFamily: font.semibold }}>{error}</Text> : null}
      <View style={styles.grid}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key)}
        <View style={styles.key} />
        {key('0')}
        <Pressable accessibilityLabel="Borrar" onPress={() => setPin((p) => p.slice(0, -1))} style={styles.key}>
          <IconDelete color={c.text} />
        </Pressable>
      </View>
    </View>
  );
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { c } = useTheme();
  const { me, partner } = useApp();
  const biometricEnabled = useSettings((s) => s.biometricEnabled);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tryBio = async () => {
    if (await unlockWithBiometrics()) onUnlock();
  };

  useEffect(() => {
    canUseBiometrics().then((ok) => {
      setBioAvailable(ok && biometricEnabled);
      if (ok && biometricEnabled) tryBio();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biometricEnabled]);

  return (
    <SafeAreaView style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Avatar name={me?.full_name} size={64} />
        <View style={{ width: 30, height: 30, marginHorizontal: -10, zIndex: 1, borderRadius: 15, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <IconHeart size={16} color={c.accent} fill={c.accent} />
        </View>
        <Avatar name={partner?.full_name} size={64} tone="plum" />
      </View>
      <T v="title" style={{ marginTop: 24 }}>Hola de nuevo, {me?.nickname || me?.full_name?.split(' ')[0]}</T>
      <T v="label" style={{ marginTop: 6, marginBottom: 32 }}>Ingresa tu PIN para abrir Nosotros</T>
      <PinPad
        error={error}
        onComplete={async (pin) => {
          if (await verifyPin(pin)) onUnlock();
          else setError('PIN incorrecto');
        }}
      />
      {bioAvailable && (
        <Pressable onPress={tryBio} accessibilityRole="button" style={{ marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconFingerprint size={22} color={c.accentFg} />
          <Text style={{ color: c.accentFg, fontFamily: font.semibold }}>Usar huella o Face ID</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  grid: { width: 300, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  key: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
});
