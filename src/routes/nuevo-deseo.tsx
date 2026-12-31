import { lazy, Suspense, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { IconMap, IconPin } from '@/components/icons';
import type { Place } from '@/components/location-picker';
import { DraftNotice } from '@/components/draft-notice';
import { Button, Field, Page, Spinner, TextArea, TopBar } from '@/components/ui';
import { WISH_CATEGORIES } from '@/components/wish-categories';
import { useApp } from '@/hooks/app';
import { useSaveWish } from '@/hooks/data';
import { cx } from '@/lib/cx';
import { clearDraft, useDraftState } from '@/lib/draft';

const LocationPicker = lazy(() => import('@/components/location-picker'));

export default function NuevoDeseo() {
  const navigate = useNavigate();
  const { couple, userId } = useApp();
  const save = useSaveWish();
  const [title, setTitle] = useDraftState('deseo:title', '');
  const [category, setCategory] = useDraftState('deseo:category', 'Restaurantes');
  const [placeName, setPlaceName] = useDraftState('deseo:place', '');
  const [coords, setCoords] = useDraftState<{ lat: number; lng: number } | null>('deseo:coords', null);
  const [mapOpen, setMapOpen] = useState(false);
  const [link, setLink] = useDraftState('deseo:link', '');
  const [notes, setNotes] = useDraftState('deseo:notes', '');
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
        couple_id: couple.id, created_by: userId, title: title.trim(), category,
        place_name: placeName.trim() || null, place_lat: coords?.lat ?? null, place_lng: coords?.lng ?? null,
        link: url || null, notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          clearDraft('deseo:');
          navigate('/deseos', { replace: true });
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <Page size="lg">
      <TopBar title="Nuevo deseo" close />
      <DraftNotice scope="deseo:" />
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

        <Field label="Enlace" hint="Instagram, TikTok, web…" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
        <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Precio aproximado, qué pedir, mejor día para ir…" />

        {error ? <p role="alert" className="rounded-2xl bg-red-soft px-4 py-3 text-sm font-semibold text-red-text">{error}</p> : null}
        <Button type="submit" loading={save.isPending}>Agregar a la lista</Button>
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
