import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { IconCamera } from '@/components/icons';
import { Avatar, Button, Field, Screen, Steps, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useUpdateProfile } from '@/hooks/data';
import { toIsoDate } from '@/lib/dates';
import { useTheme } from '@/lib/theme';

/** Formulario de datos personales: paso 1 del registro y "Mis datos" en Perfil. */
export function ProfileForm({ onboarding }: { onboarding?: boolean }) {
  const { c } = useTheme();
  const { userId, me } = useApp();
  const update = useUpdateProfile(userId);
  const [name, setName] = useState(me?.full_name ?? '');
  const [nickname, setNickname] = useState(me?.nickname ?? '');
  const [birthday, setBirthday] = useState(me?.birthday ? me.birthday.split('-').reverse().join('/') : '');
  const [avatar, setAvatar] = useState<string | null>(null);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (!res.canceled) setAvatar(res.assets[0].uri);
  };

  const save = () => {
    const bday = birthday ? toIsoDate(birthday) : null;
    if (birthday && !bday) return Alert.alert('Fecha inválida', 'Usa el formato DD/MM/AAAA');
    update.mutate(
      { full_name: name.trim(), nickname: nickname.trim() || null, birthday: bday, avatarUri: avatar },
      { onSuccess: () => !onboarding && router.back(), onError: (e) => Alert.alert('No se pudo guardar', e.message) },
    );
  };

  return (
    <Screen>
      {onboarding ? <Steps current={1} /> : null}
      <View>
        {onboarding ? <T v="label" color={c.accentFg}>Paso 1 de 3</T> : null}
        <T v="title" style={{ fontSize: 28, marginTop: 6 }}>{onboarding ? 'Cuéntanos de ti' : 'Mis datos'}</T>
        <T v="label" style={{ marginTop: 6, fontSize: 14 }}>Tu pareja verá estos datos en su perfil.</T>
      </View>

      <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel="Elegir foto de perfil" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View>
          <Avatar uri={avatar} name={name || '+'} size={76} />
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: c.inverse, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: c.bg }}>
            <IconCamera size={13} color="#FFFFFF" />
          </View>
        </View>
        <View>
          <T style={{ fontWeight: '700' }}>Foto de perfil</T>
          <T v="label">Toca para subir una foto</T>
        </View>
      </Pressable>

      <Field label="Nombre" value={name} onChangeText={setName} autoComplete="name" placeholder="Ana Torres" />
      <Field label="¿Cómo te dice tu pareja?" value={nickname} onChangeText={setNickname} placeholder="Ej. Anita" />
      <Field label="Cumpleaños (DD/MM/AAAA)" value={birthday} onChangeText={setBirthday} keyboardType="numbers-and-punctuation" placeholder="03/05/2002" />

      <Button title={onboarding ? 'Continuar' : 'Guardar'} kind="dark" disabled={name.trim().length < 2} loading={update.isPending} onPress={save} />
    </Screen>
  );
}
