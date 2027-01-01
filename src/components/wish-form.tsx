import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { IconClose, IconImage, IconMap, IconPin, IconPlus } from '@/components/icons';
import type { Place } from '@/components/location-picker';
import { DraftNotice } from '@/components/draft-notice';
import { Button, Field, Page, Spinner, TextArea, TopBar } from '@/components/ui';
import { WISH_CATEGORIES } from '@/components/wish-categories';
import { useApp } from '@/hooks/app';
import { useSignedUrls, useSubmitWish } from '@/hooks/data';
import { cx } from '@/lib/cx';
import type { Wish } from '@/lib/database.types';
import { clearDraft, useDraftPhotos, useDraftState } from '@/lib/draft';
import { WISHES_BUCKET } from '@/lib/supabase';

const LocationPicker = lazy(() => import('@/components/location-picker'));
const MAX = 6;

/**
 * Formulario de deseo, para agregar uno nuevo (con borrador) o modificar uno que ya está en la lista.
 * La lista es compartida: cualquiera de los dos puede modificar un deseo.
 */
export function WishForm({ existing }: { existing?: Wish }) {
  const navigate = useNavigate();
  const { couple, userId } = useApp();
  const save = useSubmitWish();
  const editing = !!existing;
  const k = (name: string) => (editing ? null : `deseo:${name}`);
  const [title, setTitle] = useDraftState(k('title'), existing?.title ?? '');
  const [category, setCategory] = useDraftState(k('category'), existing?.category ?? 'Restaurantes');
  const [placeName, setPlaceName] = useDraftState(k('place'), existing?.place_name ?? '');
  const [coords, setCoords] = useDraftState<{ lat: number; lng: number } | null>(
    k('coords'),
    existing?.place_lat != null && existing.place_lng != null ? { lat: existing.place_lat, lng: existing.place_lng } : null,
  );
  const [mapOpen, setMapOpen] = useState(false);
  const [link, setLink] = useDraftState(k('link'), existing?.link ?? '');
  const [notes, setNotes] = useDraftState(k('notes'), existing?.notes ?? '');
  const [files, setFiles] = useDraftPhotos(MAX, !editing, 'deseo:');
  const [keep, setKeep] = useState<string[]>(existing?.photos ?? []);
  const keptUrls = useSignedUrls(WISHES_BUCKET, keep);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!couple || !userId) return;
    if (!title.trim()) return setError('Escribe qué quieren hacer o conocer.');
    const url = link.trim();
    if (url && !/^https?:\/\//i.test(url)) return setError('El enlace debe empezar con http:// o https://');
    save.mutate(
      {
        id: existing?.id, couple_id: couple.id, created_by: existing?.created_by ?? userId, title: title.trim(), category,
        place_name: placeName.trim() || null, place_lat: coords?.lat ?? null, place_lng: coords?.lng ?? null,
        link: url || null, notes: notes.trim() || null,
        keep, remove: (existing?.photos ?? []).filter((p) => !keep.includes(p)), photos: files,
        onProgress: (done, n) => setProgress(`Subiendo fotos ${done}/${n}…`),
      },
      {
        onSuccess: (w) => {
          if (!editing) clearDraft('deseo:');
          navigate(editing ? `/deseos/${w.id}` : '/deseos', { replace: true });
        },
        onError: (err) => setError(err.message),
        onSettled: () => setProgress(null),
      },
    );
  };

  return (
    <Page size="lg">
      <TopBar title={editing ? 'Modificar deseo' : 'Nuevo deseo'} close />
      {editing ? null : <DraftNotice scope="deseo:" photos />}
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <section className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold text-muted">Categoría</h2>
          <div className="grid grid-cols-3 gap-2">
            {WISH_CATEGORIES.map(({ name, Icon, tone }) => (
              <button
                key={name}
                type="button"
                aria-pressed={category === name}
                onClick={() => setCategory(name)}
                className={cx(
                  'flex flex-col items-center gap-1.5 rounded-2xl border-2 px-1 py-3 text-xs font-bold transition',
                  category === name ? 'border-accent-fg bg-surface' : 'border-transparent bg-surface',
                )}>
                <span className={cx('flex size-10 items-center justify-center rounded-xl', tone)}>
                  <Icon size={19} />
                </span>
                <span className="text-center leading-tight">{name}</span>
              </button>
            ))}
          </div>
        </section>

        <Field label="¿Qué quieren hacer o conocer?" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Probar el ramen de Miraflores, ir a Cusco…" />

        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted"><IconPin size={15} /> Lugar <span className="font-normal">(opcional)</span></h2>
          <div className="flex gap-2">
            <input
              aria-label="Lugar"
              value={placeName}
              onChange={(e) => {
                setPlaceName(e.target.value);
                setCoords(null);
              }}
              placeholder="Nombre o dirección"
              className="h-[50px] min-w-0 flex-1 rounded-[14px] border border-line bg-surface px-4 text-[15px] outline-none placeholder:text-muted focus:border-accent-fg"
            />
            <button type="button" onClick={() => setMapOpen(true)} className="flex h-[50px] shrink-0 items-center gap-2 rounded-[14px] bg-plum-soft px-4 text-sm font-bold text-plum-fg">
              <IconMap size={18} /> Mapa
            </button>
          </div>
          {coords ? <p className="px-1 text-xs font-semibold text-green-text">Ubicación marcada en el mapa</p> : null}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted"><IconImage size={15} /> Fotos <span className="font-normal">(opcional, hasta {MAX})</span></h2>
          <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0">
            {keep.length + files.length < MAX ? (
              <label className="flex size-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] bg-accent-soft text-accent-fg">
                <IconPlus />
                <span className="text-xs font-bold text-accent-text">Agregar</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  aria-label="Agregar fotos"
                  className="sr-only"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []);
                    e.target.value = '';
                    setFiles((f) => [...f, ...picked].slice(0, MAX - keep.length));
                  }}
                />
              </label>
            ) : null}
            {keep.map((path, i) => (
              <div key={path} className="relative size-24 shrink-0">
                {keptUrls.data?.[path] ? <img src={keptUrls.data[path]} alt={`Foto ${i + 1}`} className="size-full rounded-[18px] object-cover" /> : <div className="size-full rounded-[18px] bg-soft" />}
                <button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => setKeep((k) => k.filter((p) => p !== path))} className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/55 text-white">
                  <IconClose size={14} />
                </button>
              </div>
            ))}
            {previews.map((src, i) => (
              <div key={src} className="relative size-24 shrink-0">
                <img src={src} alt={`Foto ${keep.length + i + 1}`} className="size-full rounded-[18px] object-cover" />
                <button type="button" aria-label={`Quitar foto ${keep.length + i + 1}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/55 text-white">
                  <IconClose size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <Field label="Enlace" hint="Instagram, TikTok, web…" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
        <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Precio aproximado, qué pedir, mejor día para ir…" />

        {error ? <p role="alert" className="rounded-2xl bg-red-soft px-4 py-3 text-sm font-semibold text-red-text">{error}</p> : null}
        <Button type="submit" loading={save.isPending}>{editing ? 'Guardar cambios' : 'Agregar a la lista'}</Button>
        {progress ? <p className="text-center text-xs text-muted" aria-live="polite">{progress}</p> : null}
      </form>

      {mapOpen ? (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-bg"><Spinner /></div>}>
          <LocationPicker
            initial={coords ? { ...coords, name: placeName } : null}
            onClose={() => setMapOpen(false)}
            onConfirm={(p: Place) => {
              setPlaceName(p.name);
              setCoords({ lat: p.lat, lng: p.lng });
              if (!title.trim()) setTitle(p.name);
              setMapOpen(false);
            }}
          />
        </Suspense>
      ) : null}
    </Page>
  );
}
