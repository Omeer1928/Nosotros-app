import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { IconHeart, IconPlus } from '@/components/icons';
import { Chip, Empty, Page, Title } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { coverOf, useMemories, useSignedUrls, type MemoryWithMedia } from '@/hooks/data';
import { fmt } from '@/lib/dates';
import { MEMORIES_BUCKET } from '@/lib/supabase';

const FILTERS = ['Todos', 'Citas', 'Viajes', 'Favoritos'] as const;
type Filter = (typeof FILTERS)[number];

const match = (m: MemoryWithMedia, f: Filter) =>
  f === 'Todos' ? true : f === 'Favoritos' ? m.is_favorite : f === 'Citas' ? !!m.date_id || m.tags.includes('Citas') : m.tags.includes('Viajes');

export default function Album() {
  const { couple } = useApp();
  const memories = useMemories(couple?.id);
  const [filter, setFilter] = useState<Filter>('Todos');

  const list = useMemo(() => (memories.data ?? []).filter((m) => match(m, filter)), [memories.data, filter]);
  const urls = useSignedUrls(MEMORIES_BUCKET, list.map(coverOf));
  const photos = (memories.data ?? []).reduce((n, m) => n + m.memory_media.length, 0);
  const [featured, ...rest] = list;

  // Agrupa por mes
  const groups = useMemo(() => {
    const g: { key: string; items: MemoryWithMedia[] }[] = [];
    for (const m of rest) {
      const key = fmt(m.memory_date, 'MMMM yyyy');
      const last = g.at(-1);
      if (last?.key === key) last.items.push(m);
      else g.push({ key, items: [m] });
    }
    return g;
  }, [rest]);

  const img = (m: MemoryWithMedia) => {
    const p = coverOf(m);
    return p ? urls.data?.[p] : undefined;
  };

  return (
    <Page tabs className="md:max-w-4xl">
      <div className="flex items-center justify-between">
        <Title>Nuestro álbum</Title>
        <Link to="/recuerdo/nuevo" aria-label="Nuevo recuerdo" className="flex size-[46px] items-center justify-center rounded-full bg-surface shadow-card dark:shadow-none">
          <IconPlus />
        </Link>
      </div>
      <p className="-mt-3 text-[13px] text-muted">{memories.data?.length ?? 0} recuerdos · {photos} fotos</p>

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {FILTERS.map((f) => <Chip key={f} label={f} selected={filter === f} onClick={() => setFilter(f)} />)}
      </div>

      {!featured ? (
        <Empty text={memories.isLoading ? 'Cargando…' : 'Aún no hay recuerdos. Suban su primera foto juntos.'} />
      ) : (
        <Link to={`/recuerdo/${featured.id}`} className="relative block h-[250px] overflow-hidden rounded-[28px] bg-accent-soft shadow-float md:h-[360px]">
          {img(featured) ? <img src={img(featured)} alt="" className="size-full object-cover" /> : null}
          <div className="absolute inset-x-3 bottom-3 flex items-center rounded-[18px] bg-surface/95 px-3.5 py-3 backdrop-blur">
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold">{featured.title}</p>
              <p className="mt-0.5 truncate text-xs font-medium text-muted">
                {fmt(featured.memory_date, 'd MMM')}
                {featured.place_name ? ` · ${featured.place_name}` : ''} · {featured.memory_media.length} fotos
              </p>
            </div>
            {featured.is_favorite ? <IconHeart filled className="text-accent" /> : null}
          </div>
        </Link>
      )}

      {groups.map((g) => (
        <section key={g.key} className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-bold text-muted first-letter:uppercase">{g.key}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {g.items.map((m) => (
              <Link key={m.id} to={`/recuerdo/${m.id}`} className="flex flex-col gap-2">
                <div className="aspect-[4/5] overflow-hidden rounded-[22px] bg-plum-soft">
                  {img(m) ? <img src={img(m)} alt="" loading="lazy" className="size-full object-cover" /> : null}
                </div>
                <div className="px-1">
                  <p className="truncate text-sm font-bold">{m.title}</p>
                  <p className="truncate text-xs font-medium text-muted">
                    {fmt(m.memory_date, 'd MMM')}
                    {m.place_name ? ` · ${m.place_name}` : ''}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}
