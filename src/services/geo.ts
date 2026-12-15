import { ACCRA_VIEWBOX, LatLng, NOMINATIM_URL, OSRM_URL } from '../config/map';

export interface Place extends LatLng {
  id: string;
  title: string;
  subtitle: string;
}

/** Straight-line distance in km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const isLatLng = (p: Partial<LatLng> | null | undefined): p is LatLng =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

// Nominatim allows one request a second per app. Queue everything through here.
let nominatimQueue: Promise<unknown> = Promise.resolve();
let lastNominatimAt = 0;
function nominatim<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const run = async () => {
    const wait = Math.max(0, lastNominatimAt + 1100 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    lastNominatimAt = Date.now();
    const qs = new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', ...params });
    const res = await fetch(`${NOMINATIM_URL}${path}?${qs}`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Address lookup failed (${res.status})`);
    return (await res.json()) as T;
  };
  const next = nominatimQueue.then(run, run);
  nominatimQueue = next.catch(() => undefined);
  return next;
}

/** Short, human address from a Nominatim result: "House 7, Ring Road East" + "Osu, Accra". */
function describe(r: any): { title: string; subtitle: string } {
  const a = r.address || {};
  const road = [a.house_number, a.road || a.pedestrian || a.footway].filter(Boolean).join(' ');
  const named = r.name && r.name !== a.road ? r.name : '';
  const title = named || road || a.neighbourhood || a.suburb || (r.display_name || '').split(',')[0] || 'Pinned location';
  const area = [named && road ? road : '', a.neighbourhood || a.suburb, a.city || a.town || a.village || a.county]
    .filter((x, i, arr) => x && arr.indexOf(x) === i && x !== title);
  return { title, subtitle: area.join(', ') };
}

const cache = new Map<string, unknown>();

export async function searchPlaces(query: string, near?: LatLng, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const key = `s:${q.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key) as Place[];
  const rows = await nominatim<any[]>(
    '/search',
    { q, countrycodes: 'gh', viewbox: ACCRA_VIEWBOX, bounded: '0', addressdetails: '1', limit: '8' },
    signal
  );
  const places = rows.map((r) => ({
    id: String(r.place_id),
    lat: Number(r.lat),
    lng: Number(r.lon),
    ...describe(r)
  }));
  if (near) places.sort((a, b) => distanceKm(near, a) - distanceKm(near, b));
  cache.set(key, places);
  return places;
}

export async function reverseGeocode(p: LatLng, signal?: AbortSignal): Promise<Place | null> {
  const key = `r:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
  if (cache.has(key)) return cache.get(key) as Place;
  const r = await nominatim<any>('/reverse', { lat: String(p.lat), lon: String(p.lng), zoom: '18', addressdetails: '1' }, signal);
  if (!r || r.error) return null;
  const place = { id: String(r.place_id), lat: p.lat, lng: p.lng, ...describe(r) };
  cache.set(key, place);
  return place;
}

export interface Route {
  points: [number, number][];
  distanceKm: number;
  minutes: number;
}

/** Road route through the given stops (rider -> kitchen -> customer). Null if routing is unavailable. */
export async function getRoute(stops: LatLng[], signal?: AbortSignal): Promise<Route | null> {
  if (stops.length < 2) return null;
  const coords = stops.map((s) => `${s.lng.toFixed(5)},${s.lat.toFixed(5)}`).join(';');
  const key = `o:${coords}`;
  if (cache.has(key)) return cache.get(key) as Route;
  try {
    const res = await fetch(`${OSRM_URL}/route/v1/driving/${coords}?overview=full&geometries=geojson`, { signal });
    if (!res.ok) return null;
    const data = await res.json();
    const r = data.routes?.[0];
    if (!r) return null;
    const route: Route = {
      points: r.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]),
      distanceKm: r.distance / 1000,
      // OSRM times are for cars on empty roads. Motorbikes filter through Accra traffic,
      // but rarely average more than ~22 km/h door to door, so take the slower of the two.
      minutes: Math.max((r.duration / 60) * 0.8, (r.distance / 1000 / 22) * 60)
    };
    cache.set(key, route);
    return route;
  } catch {
    return null;
  }
}

/** One-shot GPS fix. */
export function currentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('This device can’t share its location.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Location is blocked. Allow it in your browser settings, or drag the map instead.'
              : 'Couldn’t get your location. Drag the map to your spot instead.'
          )
        ),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  });
}
