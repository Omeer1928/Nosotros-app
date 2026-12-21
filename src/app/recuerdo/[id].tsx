import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Dimensions, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconBack, IconHeart, IconSend } from '@/components/icons';
import { Avatar, Card, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useAddComment, useMemory, useSignedUrls, useToggleFavorite } from '@/hooks/data';
import { fmt } from '@/lib/dates';
import { MEMORIES_BUCKET } from '@/lib/supabase';
import { font, useTheme } from '@/lib/theme';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

const W = Dimensions.get('window').width;

export default function Recuerdo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { userId, me, partner } = useApp();
  const q = useMemory(id);
  const fav = useToggleFavorite();
  const addComment = useAddComment();
  const [comment, setComment] = useState('');
  const [page, setPage] = useState(0);

  const memory = q.data?.memory;
  const paths = memory ? [...memory.memory_media].sort((a, b) => a.position - b.position).map((m) => m.path) : [];
  const urls = useSignedUrls(MEMORIES_BUCKET, paths);
  if (!memory) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  const send = () => {
    if (!comment.trim() || !userId) return;
    addComment.mutate({ memory_id: memory.id, couple_id: memory.couple_id, author_id: userId, body: comment.trim() });
    setComment('');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView>
        <View style={{ height: 380, backgroundColor: c.accentSoft }}>
          <FlatList
            data={paths}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(p) => p}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))}
            renderItem={({ item }) => <Image source={{ uri: urls.data?.[item] ?? undefined }} style={{ width: W, height: 380 }} contentFit="cover" transition={200} />}
          />
          <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Pressable accessibilityLabel="Volver" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
              <IconBack color={c.text} />
            </Pressable>
            <Pressable
              accessibilityLabel={memory.is_favorite ? 'Quitar de favoritos' : 'Marcar como favorito'}
              onPress={() => fav.mutate({ id: memory.id, value: !memory.is_favorite })}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
              <IconHeart color={c.accent} fill={memory.is_favorite ? c.accent : 'none'} />
            </Pressable>
          </View>
          {paths.length > 1 && (
            <Text style={{ position: 'absolute', right: 16, bottom: 36, color: '#FFFFFF', backgroundColor: 'rgba(31,26,28,0.6)', overflow: 'hidden', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, fontFamily: font.bold, fontSize: 12 }}>
              {page + 1} / {paths.length}
            </Text>
          )}
        </View>

        <View style={{ marginTop: -24, backgroundColor: c.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, gap: 16 }}>
          <View>
            <T v="title">{memory.title}</T>
            <T v="label" style={{ marginTop: 6, fontWeight: '400', textTransform: 'capitalize' }}>
              {fmt(`${memory.memory_date}T00:00:00`, "EEEE d MMM yyyy")}{memory.place_name ? ` · ${memory.place_name}` : ''}
            </T>
          </View>
          {memory.description ? <T style={{ lineHeight: 24, color: c.text2 }}>{memory.description}</T> : null}
          {memory.tags.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {memory.tags.map((t, i) => {
                const tone = [[c.accentSoft, c.accentText], [c.plumSoft, c.plumFg], [c.amberSoft, c.amberText]][i % 3];
                return <Text key={t} style={{ backgroundColor: tone[0], color: tone[1], fontFamily: font.semibold, fontSize: 12, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, overflow: 'hidden' }}>{t}</Text>;
              })}
            </View>
          )}

          {(q.data?.comments ?? []).map((cm) => {
            const author = cm.author_id === userId ? me : partner;
            return (
              <Card key={cm.id} style={{ flexDirection: 'row', gap: 10, padding: 14 }}>
                <Avatar name={author?.full_name} size={34} tone={cm.author_id === userId ? 'accent' : 'plum'} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 13, color: c.text }}>
                    {author?.full_name?.split(' ')[0]} <Text style={{ fontFamily: font.medium, color: c.muted }}>· {formatDistanceToNow(new Date(cm.created_at), { locale: es, addSuffix: true })}</Text>
                  </Text>
                  <T style={{ fontSize: 14, marginTop: 2 }}>{cm.body}</T>
                </View>
              </Card>
            );
          })}
        </View>
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 8, backgroundColor: c.bg }}>
        <TextInput
          accessibilityLabel="Escribe un comentario"
          value={comment}
          onChangeText={setComment}
          placeholder="Escribe un comentario…"
          placeholderTextColor={c.muted}
          onSubmitEditing={send}
          style={{ flex: 1, height: 48, borderRadius: 16, paddingHorizontal: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, color: c.text, fontFamily: font.regular }}
        />
        <Pressable accessibilityLabel="Enviar comentario" onPress={send} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <IconSend color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
