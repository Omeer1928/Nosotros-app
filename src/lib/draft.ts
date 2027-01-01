import { del, get, set } from 'idb-keyval';
import { useEffect, useRef, useState } from 'react';

// Borradores de formularios: lo escrito se guarda en el dispositivo mientras se llena,
// así no se pierde si se recarga la página, se cierra la app o se cae la conexión.
// Textos → localStorage. Fotos → IndexedDB (pueden pesar varios MB).

const PREFIX = 'nosotros-draft:';

/** useState que se guarda solo. `key` null = no guarda (p. ej. al editar algo que ya existe). */
export function useDraftState<T>(key: string | null, initial: T, revive?: (raw: unknown) => T) {
  const initialJson = useRef(JSON.stringify(initial));
  const [value, setValue] = useState<T>(() => {
    if (!key) return initial;
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw != null) return revive ? revive(JSON.parse(raw)) : (JSON.parse(raw) as T);
    } catch {
      /* borrador dañado: se ignora */
    }
    return initial;
  });

  useEffect(() => {
    if (!key) return;
    try {
      const json = JSON.stringify(value);
      // Si vuelve al valor inicial no hay nada que recuperar
      if (json === initialJson.current) localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, json);
    } catch {
      /* sin espacio o modo privado: el formulario sigue funcionando */
    }
  }, [key, value]);

  return [value, setValue] as const;
}

/** ¿Hay algo guardado de este formulario? (`scope` es el inicio de las claves, p. ej. "cita:") */
export function hasDraft(scope: string) {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith(PREFIX + scope));
  } catch {
    return false;
  }
}

/** Borra el borrador de un formulario (al guardar o al descartarlo). Sin `scope` borra todos. */
export function clearDraft(scope = '') {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX + scope)) localStorage.removeItem(k);
  } catch {
    /* nada */
  }
  for (const key of PHOTO_SCOPES.map(photosKey)) if (key.startsWith(PREFIX + scope)) void del(key).catch(() => {});
}

const PHOTO_SCOPES = ['recuerdo:', 'deseo:'];
const photosKey = (scope: string) => `${PREFIX}${scope}fotos`;

/** Fotos elegidas en un formulario nuevo (recuerdo o deseo): se recuperan al volver a abrirlo. */
export function useDraftPhotos(max: number, enabled = true, scope = 'recuerdo:') {
  const PHOTOS_KEY = photosKey(scope);
  const [files, setFiles] = useState<File[]>([]);
  const [loaded, setLoaded] = useState(!enabled);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    get<File[]>(PHOTOS_KEY)
      .then((saved) => alive && saved?.length && setFiles(saved.slice(0, max)))
      .catch(() => {})
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, [max, enabled, PHOTOS_KEY]);

  useEffect(() => {
    if (!enabled || !loaded) return; // no pisar lo guardado antes de leerlo
    (files.length ? set(PHOTOS_KEY, files) : del(PHOTOS_KEY)).catch(() => {});
  }, [files, loaded, enabled, PHOTOS_KEY]);

  return [files, setFiles, loaded] as const;
}

export async function hasDraftPhotos(scope = 'recuerdo:') {
  try {
    return ((await get<File[]>(photosKey(scope)))?.length ?? 0) > 0;
  } catch {
    return false;
  }
}
