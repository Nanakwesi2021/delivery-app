import React, { useEffect, useMemo, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveMap, MapMarker } from '../map';
import { DEFAULT_KITCHEN, LatLng } from '../../config/map';
import { isLatLng } from '../../services/geo';
import { useRoute } from '../../hooks/useRoute';
import { Order } from '../../types';

/** A rider position older than this isn't shown at all; older than STALE it's shown faded. */
const HIDE_AFTER_MS = 10 * 60_000;
const STALE_AFTER_MS = 2 * 60_000;

interface Props {
  order: Order;
  /** Road-route minutes left for the rider (null when unknown). */
  onRouteMinutes?: (minutes: number | null) => void;
  className?: string;
  children?: React.ReactNode;
}

/** Customer's live map: kitchen, their pin, and the rider moving in real time over OpenStreetMap. */
export const LiveTrackingMap: React.FC<Props> = ({ order, onRouteMinutes, className, children }) => {
  const { storeConfig } = useApp();
  const kitchen = storeConfig?.kitchen || DEFAULT_KITCHEN;

  // Re-evaluate staleness every 30 s even if no update arrives.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const drop: LatLng | null = isLatLng(order.deliveryAddress as Partial<LatLng>)
    ? { lat: order.deliveryAddress.lat!, lng: order.deliveryAddress.lng! }
    : null;
  const d = order.driver;
  const age = d?.locationUpdatedAt ? now - d.locationUpdatedAt : Infinity;
  const rider: LatLng | null = d && isLatLng(d as Partial<LatLng>) && age < HIDE_AFTER_MS ? { lat: d.lat!, lng: d.lng! } : null;
  const carrying = ['picked_up', 'en_route'].includes(order.status);
  const active = !['delivered', 'declined'].includes(order.status);

  const stops: (LatLng | null)[] = !active ? [] : rider ? (carrying ? [rider, drop] : [rider, kitchen, drop]) : [kitchen, drop];
  const route = useRoute(stops, active);

  useEffect(() => {
    onRouteMinutes?.(route && rider ? route.minutes : null);
  }, [route, !!rider]); // eslint-disable-line react-hooks/exhaustive-deps

  const riderName = d?.name.split(' ')[0] || 'Rider';
  const markers = useMemo<MapMarker[]>(() => {
    // After pickup the kitchen no longer matters to the customer.
    const list: MapMarker[] = carrying || !active ? [] : [{ id: 'kitchen', kind: 'kitchen', lat: kitchen.lat, lng: kitchen.lng, label: 'Kitchen' }];
    if (drop) list.push({ id: 'dropoff', kind: 'dropoff', lat: drop.lat, lng: drop.lng, label: order.status === 'delivered' ? 'Delivered' : 'You' });
    if (rider && active) list.push({ id: 'rider', kind: 'rider', lat: rider.lat, lng: rider.lng, label: riderName, stale: age > STALE_AFTER_MS });
    return list;
  }, [kitchen.lat, kitchen.lng, drop?.lat, drop?.lng, rider?.lat, rider?.lng, riderName, order.status, age > STALE_AFTER_MS, active, carrying]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-frame when the trip changes phase or the rider first appears; manual pans are kept otherwise.
  const [refit, setRefit] = useState(0);
  const fitKey = `${order.status}|${rider ? 'r' : ''}|${route ? 'route' : ''}|${refit}`;

  return (
    <LiveMap
      className={className}
      ariaLabel={rider ? `Live map: ${riderName} is on the way` : 'Map of the kitchen and your delivery spot'}
      markers={markers}
      route={route?.points || null}
      fallbackLineIds={rider ? (carrying ? ['rider', 'dropoff'] : ['rider', 'kitchen', 'dropoff']) : ['kitchen', 'dropoff']}
      initialCenter={rider || drop || kitchen}
      fitKey={fitKey}
    >
      <button
        type="button"
        onClick={() => setRefit((n) => n + 1)}
        aria-label="Show the whole trip"
        className="absolute z-[600] top-3 right-3 w-10 h-10 rounded-full bg-white shadow-lg border border-[#E0E0E0] flex items-center justify-center text-black"
      >
        <LocateFixed className="w-4 h-4" aria-hidden />
      </button>
      {d && !rider && active && order.status !== 'pending' && (
        <div className="absolute z-[600] top-3 left-3 bg-white/95 rounded-full px-3 py-1 text-[11px] font-semibold text-[#545454] shadow">
          Waiting for {riderName}’s GPS…
        </div>
      )}
      {children}
    </LiveMap>
  );
};
