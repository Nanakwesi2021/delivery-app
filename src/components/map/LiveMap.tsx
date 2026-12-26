import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ACCRA_CENTER, LatLng, MAP_ATTRIBUTION, MAP_TILE_URL } from '../../config/map';

export type MarkerKind = 'kitchen' | 'dropoff' | 'rider' | 'me';

export interface MapMarker {
  id: string;
  kind: MarkerKind;
  lat: number;
  lng: number;
  label?: string;
  /** Position is old (rider stopped reporting): drawn faded. */
  stale?: boolean;
}

export interface LiveMapProps {
  markers: MapMarker[];
  /** Road route to draw ([lat, lng] points). */
  route?: [number, number][] | null;
  /** With no road route, join these markers with a dashed straight line. */
  fallbackLineIds?: string[];
  /** Change this to re-fit the view to every marker (not done on each rider move). */
  fitKey?: string;
  /** Picker mode: the map reports its centre after each pan. */
  onCenterChange?: (center: LatLng) => void;
  /** Change `key` to fly the map to this point. */
  flyTo?: (LatLng & { key: string | number; zoom?: number }) | null;
  initialCenter?: LatLng;
  initialZoom?: number;
  ariaLabel: string;
  className?: string;
  /** Dark tiles for the rider app. */
  dark?: boolean;
  children?: React.ReactNode;
}

/** Callers may position the map themselves (absolute/fixed); otherwise it's relative for overlays. */
const positionClass = (className?: string) => (/\b(absolute|fixed)\b/.test(className || '') ? '' : 'relative');

const svg = (body: string, color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const ICONS: Record<MarkerKind, string> = {
  kitchen: svg(
    '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
    '#fff'
  ),
  dropoff: svg('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>', '#06C167'),
  rider: svg(
    '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    '#06C167'
  ),
  me: ''
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function iconFor(m: MapMarker): L.DivIcon {
  if (m.kind === 'me') {
    return L.divIcon({
      className: 'fb-marker',
      html: '<span class="fb-me"><span class="fb-me-pulse"></span><span class="fb-me-dot"></span></span>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
  }
  const label = m.label ? `<span class="fb-pin-label">${escapeHtml(m.label)}</span>` : '';
  return L.divIcon({
    className: 'fb-marker',
    html: `<span class="fb-pin fb-pin-${m.kind}${m.stale ? ' fb-pin-stale' : ''}">${label}<span class="fb-pin-dot">${ICONS[m.kind]}</span></span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34]
  });
}

/** Glide a marker to its new spot instead of jumping. */
function glide(marker: L.Marker, to: L.LatLng, ms = 900) {
  const from = marker.getLatLng();
  if (from.distanceTo(to) < 1 || from.distanceTo(to) > 5000) {
    marker.setLatLng(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    marker.setLatLng([from.lat + (to.lat - from.lat) * e, from.lng + (to.lng - from.lng) * e]);
    if (t < 1) (marker as any)._fbAnim = requestAnimationFrame(step);
  };
  cancelAnimationFrame((marker as any)._fbAnim);
  (marker as any)._fbAnim = requestAnimationFrame(step);
}

/** OpenStreetMap map with live markers, drawn with Leaflet. */
const LiveMap: React.FC<LiveMapProps> = ({
  markers,
  route,
  fallbackLineIds,
  fitKey,
  onCenterChange,
  flyTo,
  initialCenter,
  initialZoom,
  ariaLabel,
  className,
  dark,
  children
}) => {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markerLayer = useRef(new Map<string, { marker: L.Marker; sig: string }>());
  const routeLayer = useRef<L.Polyline | null>(null);
  const onCenter = useRef(onCenterChange);
  onCenter.current = onCenterChange;
  // Last requested framing; redone when the container resizes, unless the user has panned.
  const fitRef = useRef<(() => void) | null>(null);
  const userMoved = useRef(false);

  // Create the map once.
  useEffect(() => {
    if (!el.current) return;
    // Each mount gets its own element, so a map still finishing an animation
    // never collides with the next one (React remounts effects in development).
    const host = document.createElement('div');
    host.style.position = 'absolute';
    host.style.inset = '0';
    el.current.appendChild(host);
    const start = initialCenter || markers[0] || ACCRA_CENTER;
    const m = L.map(host, {
      center: [start.lat, start.lng],
      zoom: initialZoom ?? 15,
      zoomControl: false,
      attributionControl: true
    });
    L.tileLayer(MAP_TILE_URL, { maxZoom: 19, attribution: MAP_ATTRIBUTION }).addTo(m);
    m.attributionControl.setPrefix(false);
    let alive = true;
    m.on('moveend', () => {
      if (!alive) return;
      const c = m.getCenter();
      onCenter.current?.({ lat: c.lat, lng: c.lng });
    });
    m.on('dragstart', () => {
      userMoved.current = true;
    });
    map.current = m;
    // The container is often still animating in (sheets, tabs): keep the framing right.
    const ro = new ResizeObserver(() => {
      m.invalidateSize();
      if (!userMoved.current) fitRef.current?.();
    });
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      markerLayer.current.forEach(({ marker }) => cancelAnimationFrame((marker as any)._fbAnim));
      markerLayer.current.clear();
      routeLayer.current = null;
      fitRef.current = null;
      // Leaflet finishes zoom/fly animations on timers; removing the map mid-animation
      // makes those timers crash. Stop moving now and tear down once they've run.
      alive = false;
      m.stop();
      host.remove();
      setTimeout(() => m.remove(), 400);
      map.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync markers.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set<string>();
    for (const mk of markers) {
      if (!Number.isFinite(mk.lat) || !Number.isFinite(mk.lng)) continue;
      seen.add(mk.id);
      const sig = `${mk.kind}|${mk.label || ''}|${mk.stale ? 1 : 0}`;
      const existing = markerLayer.current.get(mk.id);
      const to = L.latLng(mk.lat, mk.lng);
      if (!existing) {
        const marker = L.marker(to, {
          icon: iconFor(mk),
          keyboard: false,
          interactive: false,
          zIndexOffset: mk.kind === 'rider' || mk.kind === 'me' ? 1000 : 0
        }).addTo(m);
        markerLayer.current.set(mk.id, { marker, sig });
      } else {
        if (existing.sig !== sig) {
          existing.marker.setIcon(iconFor(mk));
          existing.sig = sig;
        }
        glide(existing.marker, to);
      }
    }
    markerLayer.current.forEach((v, id) => {
      if (!seen.has(id)) {
        cancelAnimationFrame((v.marker as any)._fbAnim);
        v.marker.remove();
        markerLayer.current.delete(id);
      }
    });
  }, [markers]);

  // Route line (road route, or a dashed straight line as fallback).
  const fallbackPoints =
    !route && fallbackLineIds
      ? (fallbackLineIds
          .map((id) => markers.find((mk) => mk.id === id))
          .filter((mk) => mk && Number.isFinite(mk.lat)) as MapMarker[]).map((mk) => [mk.lat, mk.lng] as [number, number])
      : null;
  const routeSig = route ? `r${route.length}:${route[0]}:${route[route.length - 1]}` : fallbackPoints ? `f${fallbackPoints.join(';')}` : '';
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    routeLayer.current?.remove();
    routeLayer.current = null;
    const pts = route || fallbackPoints;
    if (!pts || pts.length < 2) return;
    routeLayer.current = L.polyline(pts, {
      color: '#000',
      weight: route ? 5 : 3,
      opacity: route ? 0.85 : 0.55,
      dashArray: route ? undefined : '6 8',
      lineCap: 'round',
      interactive: false
    }).addTo(m);
  }, [routeSig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fit everything in view when asked.
  useEffect(() => {
    const m = map.current;
    if (!m || fitKey === undefined) return;
    const pts = markers.filter((mk) => Number.isFinite(mk.lat)).map((mk) => L.latLng(mk.lat, mk.lng));
    if (route) route.forEach((p) => pts.push(L.latLng(p[0], p[1])));
    const fit = () => {
      const size = m.getSize();
      if (size.x < 40 || size.y < 40) return; // not laid out yet; the resize observer retries
      const pad = Math.min(48, Math.round(Math.min(size.x, size.y) / 5));
      if (pts.length === 1) m.setView(pts[0], 16, { animate: false });
      else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [pad, pad], maxZoom: 16, animate: false });
    };
    userMoved.current = false;
    fitRef.current = fit;
    m.invalidateSize();
    fit();
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (flyTo && map.current) map.current.flyTo([flyTo.lat, flyTo.lng], flyTo.zoom ?? 17, { duration: 0.8 });
  }, [flyTo?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`fb-map ${dark ? 'fb-map-dark' : ''} ${positionClass(className)} overflow-hidden isolate ${className || ''}`}>
      <div ref={el} className="absolute inset-0" role="region" aria-label={ariaLabel} />
      {children}
    </div>
  );
};

export default LiveMap;
