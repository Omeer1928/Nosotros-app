import { useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, Card, Field, Screen, Steps, T } from '@/components/ui';
import { createPairCode, redeemPairCode } from '@/hooks/data';
import { font, useTheme } from '@/lib/theme';

const QR_PREFIX = 'nosotros://vincular/';

export default function Vincular() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'mine' | 'scan'>('mine');
  const [code, setCode] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState(600);
  const [manual, setManual] = useState('');
  const [permission, requestPermission] = useCameraPermissions();
  const scanning = useRef(false);

  // Genera un código nuevo al entrar y cada vez que `round` cambia (al vencer)
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    createPairCode()
      .then((next) => {
        if (!alive) return;
        setCode(next);
        setExpiresIn(600);
      })
      .catch((e: Error) => Alert.alert('No se pudo crear el código', e.message));
    return () => {
      alive = false;
    };
  }, [round]);

  // Cuenta regresiva; al llegar a 0 se pide otro código
  useEffect(() => {
    const t = setInterval(() => {
      setExpiresIn((s) => {
        if (s <= 1) {
          setRound((r) => r + 1);
          return 600;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const redeem = async (raw: string) => {
    if (scanning.current) return;
    scanning.current = true;
    try {
      await redeemPairCode(raw.replace(QR_PREFIX, ''));
      await qc.invalidateQueries({ queryKey: ['couple'] });
      router.replace({ pathname: '/seguridad/pin', params: { onboarding: '1' } });
    } catch (e) {
      Alert.alert('Código no válido', (e as Error).message);
    } finally {
      setTimeout(() => (scanning.current = false), 1500);
    }
  };

  const tabStyle = (on: boolean) => ({
    flex: 1, height: 40, borderRadius: 11, alignItems: 'center' as const, justifyContent: 'center' as const,
    backgroundColor: on ? c.surface : 'transparent',
  });

  return (
    <Screen>
      <Steps current={2} />
      <View>
        <T v="label" color={c.accentFg}>Paso 2 de 3</T>
        <T v="title" style={{ fontSize: 28, marginTop: 6 }}>Vincula a tu pareja</T>
        <T v="label" style={{ marginTop: 6, fontSize: 14 }}>Que escanee tu código desde su app, o escanea el suyo.</T>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 14, padding: 4 }}>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'mine' }} style={tabStyle(tab === 'mine')} onPress={() => setTab('mine')}>
          <Text style={{ fontFamily: font.bold, color: tab === 'mine' ? c.text : c.muted }}>Mi código</Text>
        </Pressable>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'scan' }} style={tabStyle(tab === 'scan')} onPress={() => setTab('scan')}>
          <Text style={{ fontFamily: font.bold, color: tab === 'scan' ? c.text : c.muted }}>Escanear</Text>
        </Pressable>
      </View>

      {tab === 'mine' ? (
        <>
          <Card style={{ alignItems: 'center', gap: 16, padding: 24, borderRadius: 28 }}>
            <View style={{ padding: 12, backgroundColor: '#FFFFFF', borderRadius: 16 }}>
              {code ? <QRCode value={QR_PREFIX + code} size={190} color="#1F1A1C" backgroundColor="#FFFFFF" /> : <View style={{ width: 190, height: 190 }} />}
            </View>
            <View style={{ alignItems: 'center' }}>
              <T v="caption">O comparte este código</T>
              <Text selectable style={{ fontFamily: font.extrabold, fontSize: 24, letterSpacing: 3, color: c.text, marginTop: 4 }}>{code ?? '…'}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <Button style={{ flex: 1, height: 46 }} kind="soft" title="Copiar" onPress={() => code && Clipboard.setStringAsync(code)} />
              <Button style={{ flex: 1, height: 46 }} kind="soft" title="Compartir" onPress={() => code && Share.share({ message: `Vinculémonos en Nosotros con el código ${code}` })} />
            </View>
          </Card>
          <T v="label" style={{ textAlign: 'center' }}>
            Esperando a tu pareja… vence en {Math.floor(expiresIn / 60)}:{String(expiresIn % 60).padStart(2, '0')}
          </T>
        </>
      ) : (
        <>
          {permission?.granted ? (
            <View style={{ height: 320, borderRadius: 28, overflow: 'hidden' }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => data.startsWith(QR_PREFIX) && redeem(data)}
              />
            </View>
          ) : (
            <Button title="Permitir cámara" kind="dark" onPress={requestPermission} />
          )}
          <Field label="O escribe el código" value={manual} onChangeText={setManual} autoCapitalize="characters" placeholder="AMOR-4821" />
          <Button title="Vincular" disabled={manual.trim().length < 6} onPress={() => redeem(manual)} />
        </>
      )}
    </Screen>
  );
}
