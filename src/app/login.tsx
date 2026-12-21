import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';

import { IconHeart } from '@/components/icons';
import { Button, Field, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

// Acceso sin contraseña: código de 6 dígitos al correo (Supabase Auth OTP)
export default function Login() {
  const { c } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const send = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase() });
    setLoading(false);
    if (error) Alert.alert('No se pudo enviar el código', error.message);
    else setSent(true);
  };

  const verify = async () => {
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setLoading(false);
    if (error) Alert.alert('Código incorrecto', error.message);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', marginTop: 48, gap: 12 }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <IconHeart size={34} color="#FFFFFF" fill="#FFFFFF" />
          </View>
          <T v="title" style={{ fontSize: 32 }}>Nosotros</T>
          <T v="label" style={{ textAlign: 'center' }}>Sus citas y recuerdos, en un solo lugar</T>
        </View>

        <View style={{ marginTop: 32, gap: 14 }}>
          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="tu@correo.com"
            editable={!sent}
          />
          {sent && (
            <Field
              label="Código de 6 dígitos"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
            />
          )}
          {sent ? (
            <Button title="Entrar" loading={loading} disabled={code.length < 6} onPress={verify} />
          ) : (
            <Button title="Enviar código" kind="dark" loading={loading} disabled={!email.includes('@')} onPress={send} />
          )}
          {sent && (
            <T v="caption" style={{ textAlign: 'center' }} onPress={() => setSent(false)}>
              ¿Correo equivocado? Cambiarlo
            </T>
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
