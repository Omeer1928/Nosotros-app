import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';

import { IconClose, IconPin } from './icons';
import { Button } from './ui';

export type Place = { name: string; lat: number; lng: number };

const LIMA: [number, number] = [-12.1211, -77.0297];
const NOMINATIM = 'https://nominatim.openstreetmap.org';

// Pin propio (evita los íconos de imagen de Leaflet, que fallan con Vite)
const pin = L.divIcon({
  className: '',
  html: '<div style="width:34px;height:34px;border-radius:50% 50% 50% 0;background:#c8364f;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.3)"></div>',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

type SearchResult = { display_name: string; lat: string; lon: string; name?: string };

const shortName = (r: { display_name: string; name?: string }) => r.name || r.display_name.split(',').slice(0, 2).join(',');

async function reverse(lat: number, lng: number) {
  try {
    const res = await fetch(`${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es&zoom=17`);
    const data = (await res.json()) as SearchResult;
    return shortName(data);
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

function ClickToPlace({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function FlyTo({ to }: { to: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (to) map.flyTo(to, 16, { duration: 0.6 });
  }, [to, map]);
  return null;
}

/** Hoja a pantalla completa para elegir un lugar: buscar, tocar el mapa o usar la ubicación actual. */
export default function LocationPicker({ initial, onClose, onConfirm }: { initial: Place | null; onClose: () => void; onConfirm: (p: Place) => void }) {
  const [place, setPlace] = useState<Place | null>(initial);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [flyTo, setFlyTo] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  // Búsqueda con espera de 500 ms (respeta el límite de uso de OpenStreetMap)
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (query.trim().length < 3) return;
    timer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=5&countrycodes=pe&accept-language=es&q=${encodeURIComponent(query)}`);
        setResults(await res.json());
      } catch {
        setResults([]);
      }
    }, 500);
    return () => window.clearTimeout(timer.current);
  }, [query]);

  const pick = async (lat: number, lng: number, name?: string) => {
    setPlace({ lat, lng, name: name ?? '…' });
    setResults([]);
    if (!name) setPlace({ lat, lng, name: await reverse(lat, lng) });
  };

  const locate = () => {
    if (!navigator.geolocation) return setNote('Este navegador no permite obtener la ubicación.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setFlyTo([coords.latitude, coords.longitude]);
        pick(coords.latitude, coords.longitude);
      },
      () => {
        setLocating(false);
        setNote('No se pudo obtener tu ubicación. Revisa el permiso del navegador.');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label="Elegir ubicación">
      <div className="pt-safe relative z-[1000] flex flex-col gap-2 px-4 pb-3 shadow-card">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Cerrar mapa" onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface">
            <IconClose />
          </button>
          <input
            autoFocus
            aria-label="Buscar lugar"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar restaurante, parque, dirección…"
            className="h-11 flex-1 rounded-2xl border border-line bg-surface px-4 text-[15px] outline-none focus:border-accent-fg"
          />
        </div>
        {results.length ? (
          <ul className="max-h-64 overflow-y-auto rounded-2xl bg-surface shadow-float">
            {results.map((r) => (
              <li key={`${r.lat},${r.lon}`}>
                <button
                  type="button"
                  onClick={() => {
                    setFlyTo([+r.lat, +r.lon]);
                    pick(+r.lat, +r.lon, shortName(r));
                    setQuery('');
                  }}
                  className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-0">
                  <IconPin className="mt-0.5 shrink-0 text-accent-fg" />
                  <span className="text-sm">
                    <span className="block font-semibold">{shortName(r)}</span>
                    <span className="line-clamp-1 text-xs text-muted">{r.display_name}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="relative flex-1">
        <MapContainer center={initial ? [initial.lat, initial.lng] : LIMA} zoom={initial ? 16 : 12} className="size-full" zoomControl={false}>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <ClickToPlace onPick={(lat, lng) => pick(lat, lng)} />
          <FlyTo to={flyTo} />
          {place ? <Marker position={[place.lat, place.lng]} icon={pin} /> : null}
        </MapContainer>
        <button type="button" onClick={locate} className="absolute top-3 right-3 z-[1000] rounded-full bg-surface px-4 py-2.5 text-sm font-bold shadow-float">
          {locating ? 'Buscando…' : 'Usar mi ubicación'}
        </button>
      </div>

      <div className="pb-safe relative z-[1000] flex flex-col gap-3 px-4 pt-4 shadow-float">
        {note ? <p className="text-sm font-semibold text-red-text">{note}</p> : null}
        <p className="text-sm text-muted">{place ? <><strong className="text-ink">{place.name}</strong></> : 'Busca un lugar o toca el mapa para marcarlo'}</p>
        <Button disabled={!place || place.name === '…'} onClick={() => place && onConfirm(place)}>
          Usar este lugar
        </Button>
      </div>
    </div>
  );
}
