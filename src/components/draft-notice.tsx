import { useEffect, useState } from 'react';

import { clearDraft, hasDraft, hasDraftPhotos } from '@/lib/draft';

/** Aviso cuando un formulario se llenó con lo que se había escrito antes (borrador). */
export function DraftNotice({ scope, photos = false }: { scope: string; photos?: boolean }) {
  const [show, setShow] = useState(() => hasDraft(scope));
  useEffect(() => {
    if (photos && !show) void hasDraftPhotos(scope).then((has) => has && setShow(true));
  }, [photos, show, scope]);
  if (!show) return null;
  return (
    <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-plum-soft px-4 py-2.5 text-[13px] text-ink2">
      <span>Recuperamos lo que estabas llenando.</span>
      <button
        type="button"
        onClick={() => {
          clearDraft(scope);
          window.location.reload();
        }}
        className="min-h-8 shrink-0 font-bold text-plum-fg underline">
        Empezar de cero
      </button>
    </div>
  );
}
