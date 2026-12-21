import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { IconClose, IconPlus } from '@/components/icons';
import { Button, Chip, Field, Screen, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useCreateMemory } from '@/hooks/data';
import { toIsoDate } from '@/lib/dates';
import { useTheme } from '@/lib/theme';

const TAGS = ['Citas', 'Viajes', 'Aire libre', 'En casa', 'Aniversario'];

export default function NuevoRecuerdo() {
  const { c } = useTheme();
  const { userId, couple } = useApp();
  const create = useCreateMemory();
  const [photos, setPhotos] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [place, setPlace] = useState('');
  const [tags, setTags] = useState<string[]>([]);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, quality: 1 });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((a) => a.uri)].slice(0, 10));
  };

  const save = () => {
    if (!couple || !userId) return;
    const iso = date ? toIsoDate(date) : new Date().toISOString().slice(0, 10);
    if (!iso) return Alert.alert('Fecha inválida', 'Usa el formato DD/MM/AAAA');
    create.mutate(
      { couple_id: couple.id, created_by: userId, title: title.trim(), description: description.trim() || undefined, memory_date: iso, place_name: place.trim() || undefined, tags, photos },
      { onSuccess: (m) => router.replace(`/recuerdo/${m.id}`), onError: (e) => Alert.alert('No se pudo guardar', e.message) },
    );
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityLabel="Cerrar" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <IconClose color={c.text} />
        </Pressable>
        <T v="h2" style={{ fontSize: 17 }}>Nuevo recuerdo</T>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        <Pressable accessibilityLabel="Agregar fotos" onPress={pick} style={{ width: 110, height: 140, borderRadius: 18, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <IconPlus color={c.accentFg} />
          <T v="caption" color={c.accentText}>Fotos</T>
        </Pressable>
        {photos.map((uri) => (
          <Pressable key={uri} accessibilityLabel="Quitar foto" onLongPress={() => setPhotos((p) => p.filter((x) => x !== uri))}>
            <Image source={{ uri }} style={{ width: 110, height: 140, borderRadius: 18 }} contentFit="cover" />
          </Pressable>
        ))}
      </ScrollView>
      {photos.length > 0 && <T v="caption">Mantén presionada una foto para quitarla</T>}

      <Field label="Título" value={title} onChangeText={setTitle} placeholder="Picnic en el Malecón" />
      <Field label="Descripción" value={description} onChangeText={setDescription} multiline numberOfLines={3} placeholder="¿Qué pasó ese día?" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Field label="Fecha (DD/MM/AAAA)" value={date} onChangeText={setDate} placeholder="Hoy" keyboardType="numbers-and-punctuation" /></View>
        <View style={{ flex: 1 }}><Field label="Lugar" value={place} onChangeText={setPlace} placeholder="Miraflores" /></View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TAGS.map((t) => (
          <Chip key={t} label={t} selected={tags.includes(t)} onPress={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))} />
        ))}
      </View>
      <Button title={create.isPending ? 'Subiendo fotos…' : 'Guardar recuerdo'} disabled={!title.trim()} loading={create.isPending} onPress={save} />
    </Screen>
  );
}
