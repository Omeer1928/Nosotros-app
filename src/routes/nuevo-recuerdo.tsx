import { format } from 'date-fns';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { IconClose, IconPlus } from '@/components/icons';
import { Button, Chip, Field, Page, TextArea, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useCreateMemory } from '@/hooks/data';

const TAGS = ['Citas', 'Viajes', 'Aire libre', 'En casa', 'Aniversario'];
const MAX = 10;

export default function NuevoRecuerdo() {
  const navigate = useNavigate();
  const { userId, couple } = useApp();
  const create = useCreateMemory();
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [date, setDate] = useState(today);
  const [place, setPlace] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Miniaturas locales de las fotos elegidas (se liberan al cambiar)
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!couple || !userId) return;
    setError(null);
    create.mutate(
      {
        couple_id: couple.id, created_by: userId, title: title.trim(), description: description.trim() || undefined, memory_date: date, place_name: place.trim() || undefined, tags, photos: files,
        onProgress: (done, total) => setProgress(`Subiendo fotos ${done}/${total}…`),
      },
      { onSuccess: (m) => navigate(`/recuerdo/${m.id}`, { replace: true }), onError: (err) => setError(err.message), onSettled: () => setProgress(null) },
    );
  };

  return (
    <Page className="md:max-w-lg">
      <TopBar title="Nuevo recuerdo" close />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1">
          {files.length < MAX ? (
            <label className="flex h-36 w-28 shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] bg-accent-soft text-accent-fg">
              <IconPlus />
              <span className="text-xs font-bold text-accent-text">Fotos</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  setFiles((f) => [...f, ...Array.from(e.target.files ?? [])].slice(0, MAX));
                  e.target.value = '';
                }}
              />
            </label>
          ) : null}
          {previews.map((src, i) => (
            <div key={src} className="relative h-36 w-28 shrink-0">
              <img src={src} alt={`Foto ${i + 1}`} className="size-full rounded-[18px] object-cover" />
              <button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white">
                <IconClose size={14} />
              </button>
            </div>
          ))}
        </div>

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
        <Button type="submit" loading={create.isPending} disabled={!title.trim()}>Guardar recuerdo</Button>
        {progress ? <p className="text-center text-xs text-muted" aria-live="polite">{progress}</p> : null}
      </form>
    </Page>
  );
}
