import type { Session } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import type { CoupleDate, DateStatus, Memory, MemoryComment, Profile, SpecialDate, Wish } from '@/lib/database.types';
import { AVATARS_BUCKET, MEMORIES_BUCKET, supabase, WISHES_BUCKET } from '@/lib/supabase';

// ─── Sesión ──────────────────────────────────────────────
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      let s = data.session;
      if (s) {
        // La sesión guardada en el dispositivo puede ser de una cuenta que ya no existe (borrada)
        // o revocada: se confirma con el servidor. Sin internet se mantiene (la app funciona offline).
        const { data: u, error } = await supabase.auth.getUser();
        if (!u.user && error && typeof error.status === 'number' && error.status >= 400 && error.status < 500) {
          await supabase.auth.signOut({ scope: 'local' });
          s = null;
        }
      }
      setSession(s);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, loading, userId: session?.user.id ?? null };
}

/** La cuenta de esta sesión ya no existe: se cierra la sesión del dispositivo y se vuelve al login. */
export async function sessionGone(): Promise<never> {
  await supabase.auth.signOut({ scope: 'local' });
  throw new Error('Tu sesión ya no es válida. Vuelve a entrar.');
}

/** Lanza el error de Supabase o devuelve los datos. */
const must = <T,>(res: { data: T; error: unknown }): NonNullable<T> => {
  if (res.error) throw res.error;
  return res.data as NonNullable<T>;
};

// ─── Perfil y pareja ─────────────────────────────────────
export function useMe(userId: string | null) {
  return useQuery({
    queryKey: ['me', userId],
    enabled: !!userId,
    queryFn: async () => must(await supabase.from('profiles').select('*').eq('id', userId!).single()),
  });
}

export function useCouple(userId: string | null) {
  return useQuery({
    queryKey: ['couple', userId],
    enabled: !!userId,
    queryFn: async () => {
      const res = await supabase.from('couples').select('*').or(`user_a.eq.${userId},user_b.eq.${userId}`).maybeSingle();
      if (res.error) throw res.error;
      const couple = res.data;
      if (!couple) return { couple: null, partner: null as Profile | null };
      const partnerId = couple.user_a === userId ? couple.user_b : couple.user_a;
      const partner = partnerId ? must(await supabase.from('profiles').select('*').eq('id', partnerId).single()) : null;
      return { couple, partner };
    },
  });
}

export function useUpdateProfile(userId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { full_name: string; nickname?: string | null; birthday?: string | null; avatar?: File | null }) => {
      let avatar_path: string | undefined;
      if (p.avatar) {
        avatar_path = `${userId}/avatar-${Date.now()}.jpg`;
        must(await supabase.storage.from(AVATARS_BUCKET).upload(avatar_path, await compress(p.avatar, 512), { contentType: 'image/jpeg', upsert: true }));
      }
      const updated = must(
        await supabase
          .from('profiles')
          .update({ full_name: p.full_name, nickname: p.nickname ?? null, birthday: p.birthday || null, ...(avatar_path ? { avatar_path } : {}) })
          .eq('id', userId!)
          .select('id'),
      );
      // 0 filas = el perfil no existe (cuenta borrada): no quedarse "guardando" para siempre
      if (!updated.length) await sessionGone();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useUpdateCouple() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { id: string; together_since?: string | null; how_we_met?: string | null }) =>
      must(await supabase.from('couples').update({ together_since: p.together_since, how_we_met: p.how_we_met }).eq('id', p.id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['couple'] }),
  });
}

// ─── Vinculación ─────────────────────────────────────────
export const createPairCode = async () => must(await supabase.rpc('create_pair_code'));
export const redeemPairCode = async (code: string) => {
  const res = await supabase.rpc('redeem_pair_code', { p_code: code.trim().toUpperCase() });
  if (res.error) throw res.error;
  // null = código inválido, vencido o ya usado (el intento queda registrado en la base de datos)
  if (!res.data) throw new Error('invalid or expired code');
  return res.data;
};
export const unlinkCouple = async () => {
  const { error } = await supabase.rpc('unlink_couple');
  if (error) throw error;
};

// ─── Citas ───────────────────────────────────────────────
export function useDates(coupleId: string | null | undefined) {
  return useQuery({
    queryKey: ['dates', coupleId],
    enabled: !!coupleId,
    queryFn: async () =>
      must(
        await supabase
          .from('dates')
          .select('*')
          .eq('couple_id', coupleId!)
          .neq('status', 'cancelled')
          .gte('starts_at', new Date(Date.now() - 62 * 86400_000).toISOString())
          .order('starts_at'),
      ),
  });
}

type NewDate = Pick<CoupleDate, 'couple_id' | 'created_by' | 'title' | 'category' | 'starts_at' | 'place_name' | 'place_lat' | 'place_lng' | 'remind_offsets' | 'repeats_weekly' | 'notes'>;

export function useCreateDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: NewDate) => must(await supabase.from('dates').insert({ ...d, status: 'proposed' }).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dates'] }),
  });
}

export function useDate(id: string | undefined) {
  return useQuery({
    queryKey: ['date', id],
    enabled: !!id,
    queryFn: async () => must(await supabase.from('dates').select('*').eq('id', id!).single()),
  });
}

/**
 * Guardar cambios de una cita existente.
 * Si cambia el día, la hora o el lugar, vuelve a la pareja como "Reprogramada" para que la acepte.
 */
export function useRescheduleDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reprogram, ...changes }: Partial<NewDate> & { id: string; reprogram: boolean }) =>
      must(
        await supabase
          .from('dates')
          .update({ ...changes, ...(reprogram ? { status: 'proposed' as const, rescheduled_at: new Date().toISOString() } : {}) })
          .eq('id', id)
          .select()
          .single(),
      ),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['dates'] });
      qc.invalidateQueries({ queryKey: ['date', v.id] });
    },
  });
}

export function useSetDateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: DateStatus }) =>
      must(await supabase.from('dates').update({ status }).eq('id', id).select().single()),
    // Actualización optimista: la tarjeta cambia al instante
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ['dates'] });
      const prev = qc.getQueriesData<CoupleDate[]>({ queryKey: ['dates'] });
      prev.forEach(([key, list]) => list && qc.setQueryData(key, list.map((d) => (d.id === id ? { ...d, status } : d))));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev.forEach(([key, list]) => qc.setQueryData(key, list)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['dates'] }),
  });
}

// ─── Álbum ───────────────────────────────────────────────
export type MemoryWithMedia = Memory & { memory_media: { path: string; position: number }[] };

export const coverOf = (m: MemoryWithMedia) => [...m.memory_media].sort((a, b) => a.position - b.position)[0]?.path;

export function useMemories(coupleId: string | null | undefined) {
  return useQuery({
    queryKey: ['memories', coupleId],
    enabled: !!coupleId,
    queryFn: async () =>
      must(
        await supabase
          .from('memories')
          .select('*, memory_media(path, position)')
          .eq('couple_id', coupleId!)
          .order('memory_date', { ascending: false })
          .returns<MemoryWithMedia[]>(),
      ),
  });
}

export function useMemory(id: string) {
  return useQuery({
    queryKey: ['memory', id],
    queryFn: async () => {
      const memory = must(await supabase.from('memories').select('*, memory_media(path, position)').eq('id', id).single().returns<MemoryWithMedia>());
      const comments = must(await supabase.from('memory_comments').select('*').eq('memory_id', id).order('created_at').returns<MemoryComment[]>());
      return { memory, comments };
    },
  });
}

export function useCreateMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: {
      couple_id: string;
      created_by: string;
      title: string;
      description?: string;
      memory_date: string;
      place_name?: string;
      tags: string[];
      date_id?: string | null;
      photos: File[];
      onProgress?: (done: number, total: number) => void;
    }) => {
      const { photos, onProgress, ...row } = m;
      const memory = must(await supabase.from('memories').insert(row).select().single());
      const paths: string[] = [];
      for (const [i, file] of photos.entries()) {
        const path = `${m.couple_id}/${memory.id}/${i}-${Date.now()}.jpg`;
        must(await supabase.storage.from(MEMORIES_BUCKET).upload(path, await compress(file, 1600), { contentType: 'image/jpeg' }));
        paths.push(path);
        onProgress?.(i + 1, photos.length);
      }
      if (paths.length) {
        must(await supabase.from('memory_media').insert(paths.map((path, position) => ({ memory_id: memory.id, couple_id: m.couple_id, path, position }))));
      }
      return memory;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['memories'] }),
  });
}

/**
 * Editar un recuerdo (solo quien lo creó): datos, fotos que se quitan y fotos nuevas.
 * Las fotos que quedan conservan su orden; las nuevas van al final.
 */
export function useUpdateMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: {
      id: string;
      couple_id: string;
      title: string;
      description: string | null;
      memory_date: string;
      place_name: string | null;
      tags: string[];
      date_id: string | null;
      keep: string[];
      remove: string[];
      photos: File[];
      onProgress?: (done: number, total: number) => void;
    }) => {
      const { id, couple_id, keep, remove, photos, onProgress, ...row } = m;
      const updated = must(await supabase.from('memories').update(row).eq('id', id).select('id'));
      if (!updated.length) throw new Error('Solo quien creó el recuerdo puede modificarlo.');
      if (remove.length) {
        must(await supabase.from('memory_media').delete().eq('memory_id', id).in('path', remove));
        await supabase.storage.from(MEMORIES_BUCKET).remove(remove); // si falla, solo queda el archivo huérfano
      }
      // Reordenar las que quedan (0, 1, 2…) y agregar las nuevas después
      for (const [position, path] of keep.entries()) {
        must(await supabase.from('memory_media').update({ position }).eq('memory_id', id).eq('path', path));
      }
      const added: string[] = [];
      for (const [i, file] of photos.entries()) {
        const path = `${couple_id}/${id}/${Date.now()}-${i}.jpg`;
        must(await supabase.storage.from(MEMORIES_BUCKET).upload(path, await compress(file, 1600), { contentType: 'image/jpeg' }));
        added.push(path);
        onProgress?.(i + 1, photos.length);
      }
      if (added.length) {
        must(await supabase.from('memory_media').insert(added.map((path, i) => ({ memory_id: id, couple_id, path, position: keep.length + i }))));
      }
      return { id };
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['memories'] });
      qc.invalidateQueries({ queryKey: ['memory', v.id] });
    },
  });
}

/** Eliminar un recuerdo con sus fotos y comentarios (solo quien lo creó). */
export function useDeleteMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: MemoryWithMedia) => {
      const paths = m.memory_media.map((x) => x.path);
      // Primero los archivos: después de borrar el recuerdo ya no se podrían borrar
      if (paths.length) await supabase.storage.from(MEMORIES_BUCKET).remove(paths);
      const gone = must(await supabase.from('memories').delete().eq('id', m.id).select('id'));
      if (!gone.length) throw new Error('Solo quien creó el recuerdo puede eliminarlo.');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['memories'] }),
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, value }: { id: string; value: boolean }) => must(await supabase.from('memories').update({ is_favorite: value }).eq('id', id)),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['memories'] });
      qc.invalidateQueries({ queryKey: ['memory', v.id] });
    },
  });
}

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: { memory_id: string; couple_id: string; author_id: string; body: string }) => must(await supabase.from('memory_comments').insert(c)),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ['memory', v.memory_id] }),
  });
}

/** URLs firmadas (expiran en 1 h): las fotos nunca son públicas. */
export function useSignedUrls(bucket: string, paths: (string | null | undefined)[]) {
  const list = paths.filter(Boolean) as string[];
  return useQuery({
    queryKey: ['signed', bucket, list],
    enabled: list.length > 0,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const data = must(await supabase.storage.from(bucket).createSignedUrls(list, 3600));
      return Object.fromEntries(data.map((d) => [d.path ?? '', d.signedUrl])) as Record<string, string>;
    },
  });
}

// ─── Utilidades ──────────────────────────────────────────
/** Redimensiona y comprime en el navegador antes de subir (menos datos y almacenamiento). */
async function compress(file: File, maxWidth: number): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxWidth / bmp.width);
  const canvas = new OffscreenCanvas(Math.round(bmp.width * scale), Math.round(bmp.height * scale));
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
}

// ─── Lista de deseos ─────────────────────────────────────
export function useWishes(coupleId: string | null | undefined) {
  return useQuery({
    queryKey: ['wishes', coupleId],
    enabled: !!coupleId,
    queryFn: async () => must(await supabase.from('wishes').select('*').eq('couple_id', coupleId!).order('created_at', { ascending: false })),
  });
}

export function useSaveWish() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...w }: Partial<Wish> & { id?: string }) =>
      id
        ? must(await supabase.from('wishes').update(w).eq('id', id).select().single())
        : must(await supabase.from('wishes').insert(w as Wish).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wishes'] }),
  });
}

/** Eliminar un deseo y sus fotos. */
export function useDeleteWish() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (wish: Pick<Wish, 'id' | 'photos'>) => {
      if (wish.photos?.length) await supabase.storage.from(WISHES_BUCKET).remove(wish.photos);
      const { error } = await supabase.from('wishes').delete().eq('id', wish.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wishes'] }),
  });
}

type WishFields = Pick<Wish, 'title' | 'category' | 'place_name' | 'place_lat' | 'place_lng' | 'link' | 'notes'>;

/**
 * Crear o editar un deseo con sus fotos.
 * `keep` = fotos que ya tenía y se conservan (en orden); `photos` = fotos nuevas, van al final.
 */
export function useSubmitWish() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (w: WishFields & {
      id?: string;
      couple_id: string;
      created_by: string;
      keep: string[];
      remove: string[];
      photos: File[];
      onProgress?: (done: number, total: number) => void;
    }) => {
      const { id, couple_id, created_by, keep, remove, photos, onProgress, ...fields } = w;
      const row = id
        ? must(await supabase.from('wishes').update(fields).eq('id', id).select().single())
        : must(await supabase.from('wishes').insert({ ...fields, couple_id, created_by, photos: [] } as unknown as Wish).select().single());
      const added: string[] = [];
      for (const [i, file] of photos.entries()) {
        const path = `${couple_id}/${row.id}/${Date.now()}-${i}.jpg`;
        must(await supabase.storage.from(WISHES_BUCKET).upload(path, await compress(file, 1600), { contentType: 'image/jpeg' }));
        added.push(path);
        onProgress?.(i + 1, photos.length);
      }
      const final = [...keep, ...added];
      if (added.length || remove.length || final.join() !== (row.photos ?? []).join()) {
        must(await supabase.from('wishes').update({ photos: final }).eq('id', row.id).select().single());
      }
      if (remove.length) await supabase.storage.from(WISHES_BUCKET).remove(remove); // si falla solo queda el archivo
      return { ...row, photos: final } as Wish;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wishes'] }),
  });
}

// ─── Fechas importantes ──────────────────────────────────
export function useSpecialDates(coupleId: string | null | undefined) {
  return useQuery({
    queryKey: ['special', coupleId],
    enabled: !!coupleId,
    queryFn: async () => must(await supabase.from('special_dates').select('*').eq('couple_id', coupleId!).order('date')),
  });
}

export function useSaveSpecialDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: Pick<SpecialDate, 'couple_id' | 'created_by' | 'title' | 'kind' | 'date' | 'yearly' | 'notify_days'>) =>
      must(await supabase.from('special_dates').insert(d).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['special'] }),
  });
}

export function useDeleteSpecialDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('special_dates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['special'] }),
  });
}
