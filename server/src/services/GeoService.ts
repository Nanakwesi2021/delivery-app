/** Kitchen location and distance helpers. Coordinates are WGS84 (what GPS and OpenStreetMap use). */
export interface LatLng { lat: number; lng: number }

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : fallback;
};

export const KITCHEN = {
  name: process.env.KITCHEN_NAME || 'FreshBite Ghost Kitchen (Osu)',
  address: process.env.KITCHEN_ADDRESS || 'Oxford Street, Osu, Accra',
  lat: num(process.env.KITCHEN_LAT, 5.5571),
  lng: num(process.env.KITCHEN_LNG, -0.1818)
};

/** Furthest straight-line drop-off we accept, in km. */
export const MAX_DELIVERY_KM = num(process.env.MAX_DELIVERY_KM, 12);

/** A rider position older than this is treated as unknown. */
export const LOCATION_STALE_MS = 10 * 60 * 1000;

export const isLatLng = (p: any): p is LatLng =>
  !!p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && p.lat !== null && p.lng !== null;

export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/**
 * Road distance is roughly 1.35x straight-line in Accra; motorbikes average ~20 km/h
 * door to door. Good enough for an offer card; the apps refine it with real routing.
 */
export function estimateTrip(stops: LatLng[]): { distanceKm: number; minutes: number } {
  let km = 0;
  for (let i = 1; i < stops.length; i++) km += distanceKm(stops[i - 1], stops[i]) * 1.35;
  return { distanceKm: Math.round(km * 10) / 10, minutes: Math.max(5, Math.round((km / 20) * 60) + 4) };
}
