import { format } from 'date-fns';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { DraftNotice } from '@/components/draft-notice';
import { IconCalendar, IconClose, IconPlus } from '@/components/icons';
import { Button, Chip, Field, Page, TextArea, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useCreateMemory, useDates, useSignedUrls, useUpdateMemory, type MemoryWithMedia } from '@/hooks/data';
import { cx } from '@/lib/cx';
import { fmt } from '@/lib/dates';
import { clearDraft, useDraftPhotos, useDraftState } from '@/lib/draft';
import { MEMORIES_BUCKET } from '@/lib/supabase';

const TAGS = ['Citas', 'Viajes', 'Aire libre', 'En casa', 'Aniversario'];
const MAX = 10;

/**
 * Formulario de recuerdo.
 * - Nuevo: lo escrito y las fotos se guardan como borrador hasta guardar.
 * - Editar (`existing`): se pueden cambiar los datos, quitar fotos y agregar otras.
 */
export function MemoryForm({ existing }: { existing?: MemoryWithMedia }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { userId, couple } = useApp();
  const create = useCreateMemory();
  const update = useUpdateMemory();
  const dates = useDates(couple?.id);
  const editing = !!existing;
  const k = (name: string) => (editing ? null : `recuerdo:${name}`);

  const [files, setFiles] = useDraftPhotos(MAX, !editing);
  const [keep, setKeep] = useState<string[]>(() =>
    existing ? [...existing.memory_media].sort((a, b) => a.position - b.position).map((m) => m.path) : [],
  );
  const keptUrls = useSignedUrls(MEMORIES_BUCKET, keep);
  const [title, setTitle] = useDraftState(k('title'), existing?.title ?? '');
  const [description, setDescription] = useDraftState(k('description'), existing?.description ?? '');
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [date, setDate] = useDraftState(k('date'), existing?.memory_date ?? today);
  const [place, setPlace] = useDraftState(k('place'), existing?.place_name ?? '');
  const [tags, setTags] = useDraftState<string[]>(k('tags'), existing?.tags ?? []);
  const [dateId, setDateId] = useDraftState<string | null>(k('cita'), existing ? existing.date_id : params.get('cita'));
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Citas que ya pasaron (o son de hoy), las más recientes primero: se puede vincular el recuerdo a una
  const [endOfToday] = useState(() => new Date(new Date().setHours(23, 59, 59, 999)).toISOString());
  const pastDates = (dates.data ?? [])
    .filter((d) => (d.status !== 'proposed' && d.starts_at <= endOfToday) || d.id === dateId)
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
    .slice(0, 8);

  const pickDate = (id: string | null) => {
    setDateId(id);
    const d = pastDates.find((x) => x.id === id);
    if (!d) return;
    // Completa lo que esté vacío con los datos de la cita
    if (!title.trim()) setTitle(d.title);
    if (!place.trim() && d.place_name) setPlace(d.place_name);
    setDate(format(new Date(d.starts_at), 'yyyy-MM-dd'));
    if (!tags.includes('Citas')) setTags([...tags, 'Citas']);
  };

  // Miniaturas locales de las fotos nuevas (se liberan al cambiar)
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const total = keep.length + files.length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!couple || !userId) return;
    setError(null);
    if (!title.trim()) return setError('Escribe un título.');
    const onProgress = (done: number, n: number) => setProgress(`Subiendo fotos ${done}/${n}…`);
    const fields = { title: title.trim(), memory_date: date, tags, date_id: dateId };
    if (existing) {
      const original = existing.memory_media.map((m) => m.path);
      update.mutate(
        {
          id: existing.id, couple_id: existing.couple_id, ...fields,
          description: description.trim() || null, place_name: place.trim() || null,
          keep, remove: original.filter((p) => !keep.includes(p)), photos: files, onProgress,
        },
        { onSuccess: () => navigate(`/recuerdo/${existing.id}`, { replace: true }), onError: (err) => setError(err.message), onSettled: () => setProgress(null) },
      );
      return;
    }
    create.mutate(
      {
        couple_id: couple.id, created_by: userId, ...fields,
        description: description.trim() || undefined, place_name: place.trim() || undefined, photos: files, onProgress,
      },
      {
        onSuccess: (m) => {
          clearDraft('recuerdo:');
          navigate(`/recuerdo/${m.id}`, { replace: true });
        },
        onError: (err) => setError(err.message),
        onSettled: () => setProgress(null),
      },
    );
  };

  const thumb = 'relative h-36 w-28 shrink-0';
  const removeBtn = 'absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white';

  return (
    <Page size="lg">
      <TopBar title={editing ? 'Editar recuerdo' : 'Nuevo recuerdo'} close />
      {editing ? null : <DraftNotice scope="recuerdo:" photos />}
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1">
          {total < MAX ? (
            <label className="flex h-36 w-28 shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] bg-accent-soft text-accent-fg">
              <IconPlus />
              <span className="text-xs font-bold text-accent-text">Fotos</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  // Copiar la lista ANTES de vaciar el input (si no, puede llegar vacía al estado)
                  const picked = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  setFiles((f) => [...f, ...picked].slice(0, MAX - keep.length));
                }}
              />
            </label>
          ) : null}
          {keep.map((path, i) => (
            <div key={path} className={thumb}>
              {keptUrls.data?.[path] ? <img src={keptUrls.data[path]} alt={`Foto ${i + 1}`} className="size-full rounded-[18px] object-cover" /> : <div className="size-full rounded-[18px] bg-soft" />}
              <button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => setKeep((k) => k.filter((p) => p !== path))} className={removeBtn}>
                <IconClose size={14} />
              </button>
            </div>
          ))}
          {previews.map((src, i) => (
            <div key={src} className={thumb}>
              <img src={src} alt={`Foto ${keep.length + i + 1}`} className="size-full rounded-[18px] object-cover" />
              <button type="button" aria-label={`Quitar foto ${keep.length + i + 1}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className={removeBtn}>
                <IconClose size={14} />
              </button>
            </div>
          ))}
        </div>

        <section className="flex flex-col gap-2" aria-label="Vincular a una cita">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted">
            <IconCalendar size={15} /> ¿Es de una cita? <span className="font-normal">(opcional)</span>
          </h2>
          <div className="-mx-5 flex snap-x gap-2.5 overflow-x-auto scroll-px-5 px-5 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            <Chip label="Sin cita" selected={!dateId} onClick={() => pickDate(null)} />
            {pastDates.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={dateId === d.id}
                onClick={() => pickDate(d.id)}
                className={cx(
                  'flex h-[38px] max-w-[220px] shrink-0 snap-start items-center gap-1.5 rounded-xl px-3.5 text-[13px] transition',
                  dateId === d.id ? 'bg-inverse font-bold text-white dark:bg-accent' : 'border border-line bg-surface font-semibold text-ink',
                )}>
                <span className="truncate">{d.title}</span>
                <span className={cx('shrink-0 text-xs font-medium', dateId === d.id ? 'opacity-80' : 'text-muted')}>{fmt(d.starts_at, 'd MMM')}</span>
              </button>
            ))}
          </div>
          {!pastDates.length ? <p className="text-xs text-muted">Cuando tengan citas pasadas, aquí podrás elegir de cuál es el recuerdo.</p> : null}
        </section>

        <Field label="Título" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Picnic en el Malecón" />
        <TextArea label="Descripción" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="¿Qué pasó ese día?" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha" type="date" required value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <Field label="Lugar" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Miraflores" />
        </div>
        <div className="flex flex-wrap gap-2">
          {TAGS.map((t) => (
            <Chip key={t} label={t} selected={tags.includes(t)} onClick={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))} />
          ))}
        </div>

        {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
        <Button type="submit" loading={create.isPending || update.isPending} disabled={!title.trim()}>
          {editing ? 'Guardar cambios' : 'Guardar recuerdo'}
        </Button>
        {progress ? <p className="text-center text-xs text-muted" aria-live="polite">{progress}</p> : null}
      </form>
    </Page>
  );
}
