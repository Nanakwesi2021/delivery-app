import { useEffect, useRef, useState } from 'react';
import { LatLng } from '../config/map';
import { Route, distanceKm, getRoute } from '../services/geo';

/**
 * Road route through `stops`, refreshed when the first stop (usually the rider)
 * moves more than ~150 m or any other stop changes, and never more than every 20 s.
 */
export function useRoute(stops: (LatLng | null | undefined)[], enabled = true): Route | null {
  const [route, setRoute] = useState<Route | null>(null);
  const last = useRef<{ stops: LatLng[]; at: number } | null>(null);
  const requestId = useRef(0);
  const mounted = useRef(true);
  const valid = stops.filter((s): s is LatLng => !!s && Number.isFinite(s.lat) && Number.isFinite(s.lng));
  const fixedKey = valid
    .slice(1)
    .map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
    .join('|');
  const head = valid[0];

  useEffect(() => {
    if (!enabled || valid.length < 2) {
      setRoute(null);
      last.current = null;
      requestId.current++;
      return;
    }
    const prev = last.current;
    const sameTail = prev && prev.stops.slice(1).map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`).join('|') === fixedKey;
    const headMovedKm = prev ? distanceKm(prev.stops[0], head) : Infinity;
    if (sameTail && headMovedKm < 0.15) return;
    if (sameTail && Date.now() - prev!.at < 20_000) return;

    // Small rider moves re-run this effect without refetching, so an in-flight
    // request is only dropped when a newer one starts (or on unmount).
    const id = ++requestId.current;
    last.current = { stops: valid, at: Date.now() };
    getRoute(valid).then((r) => {
      if (id === requestId.current && mounted.current) setRoute(r);
    });
  }, [enabled, fixedKey, head?.lat, head?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  return route;
}
