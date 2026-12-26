/**
 * Map services. All default to the free OpenStreetMap community services, which
 * are fine for launch traffic. Their usage policies ask heavy users to move to a
 * paid host of the same OSM data, so each one can be swapped with an env var
 * (e.g. MapTiler / Stadia tiles, a self-hosted Nominatim or OSRM) without code changes.
 */
const env = import.meta.env;

export const MAP_TILE_URL: string = env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const MAP_ATTRIBUTION: string =
  env.VITE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

/** Address search + "what's at this pin" (https://operations.osmfoundation.org/policies/nominatim/). */
export const NOMINATIM_URL: string = (env.VITE_NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/, '');

/** Road routing for route lines and ETAs. The public demo server is for light use only. */
export const OSRM_URL: string = (env.VITE_OSRM_URL || 'https://router.project-osrm.org').replace(/\/$/, '');

export type LatLng = { lat: number; lng: number };

/** Map opens here when nothing better is known. */
export const ACCRA_CENTER: LatLng = { lat: 5.5600, lng: -0.1870 };

/** Used until /config tells us where the kitchen is. */
export const DEFAULT_KITCHEN: LatLng & { name: string; address: string } = {
  name: 'FreshBite Kitchen (Osu)',
  address: 'Oxford Street, Osu, Accra',
  lat: 5.5571,
  lng: -0.1818
};

/** Rough box around Greater Accra; search prefers results inside it. */
export const ACCRA_VIEWBOX = '-0.45,5.80,0.10,5.45';
