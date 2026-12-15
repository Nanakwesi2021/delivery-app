import React, { useEffect, useMemo, useState } from 'react';
import { LocateFixed, AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveMap, MapMarker } from '../map';
import { DEFAULT_KITCHEN, LatLng } from '../../config/map';
import { isLatLng } from '../../services/geo';
import { Route } from '../../services/geo';
import { useRoute } from '../../hooks/useRoute';
import { Order } from '../../types';

interface Props {
  /** The job in progress; without one the map just shows the rider and the kitchen. */
  order?: Order | null;
  onRoute?: (route: Route | null) => void;
  className?: string;
}

/** Rider's dark live map: their own GPS dot, the kitchen, the customer's pin and the road route. */
export const RiderLiveMap: React.FC<Props> = ({ order, onRoute, className }) => {
  const { driverPosition, driverGpsError, storeConfig, isDriverOnline } = useApp();
  const kitchen = storeConfig?.kitchen || DEFAULT_KITCHEN;
  const me: LatLng | null = driverPosition ? { lat: driverPosition.lat, lng: driverPosition.lng } : null;

  const toKitchen = !!order && ['accepted', 'preparing', 'ready'].includes(order.status);
  const drop: LatLng | null =
    order && isLatLng(order.deliveryAddress as Partial<LatLng>) ? { lat: order.deliveryAddress.lat!, lng: order.deliveryAddress.lng! } : null;
  const target = order ? (toKitchen ? kitchen : drop) : null;

  // Kitchen leg also shows the drop-off so the rider sees the whole job.
  const route = useRoute(order ? (toKitchen ? [me, kitchen, drop] : [me, drop]) : [], !!order && !!me);
  useEffect(() => {
    onRoute?.(route);
  }, [route]); // eslint-disable-line react-hooks/exhaustive-deps

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    if (!order || toKitchen) list.push({ id: 'kitchen', kind: 'kitchen', lat: kitchen.lat, lng: kitchen.lng, label: 'Kitchen' });
    if (drop) list.push({ id: 'dropoff', kind: 'dropoff', lat: drop.lat, lng: drop.lng, label: order?.customerName.split(' ')[0] || 'Customer' });
    if (me) list.push({ id: 'me', kind: 'me', lat: me.lat, lng: me.lng });
    return list;
  }, [order?.id, order?.status, toKitchen, kitchen.lat, kitchen.lng, drop?.lat, drop?.lng, me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const [refit, setRefit] = useState(0);
  const fitKey = `${order?.id || 'idle'}|${order?.status || ''}|${me ? 'me' : ''}|${route ? 'r' : ''}|${refit}`;

  return (
    <LiveMap
      dark
      className={className}
      ariaLabel={order ? (toKitchen ? 'Map: route to the kitchen' : 'Map: route to the customer') : 'Map: your position and the kitchen'}
      markers={markers}
      route={route?.points || null}
      fallbackLineIds={me && target ? ['me', toKitchen ? 'kitchen' : 'dropoff'] : undefined}
      initialCenter={me || kitchen}
      initialZoom={15}
      fitKey={fitKey}
    >
      <button
        type="button"
        onClick={() => setRefit((n) => n + 1)}
        aria-label="Re-centre the map"
        className="absolute z-[600] right-3 bottom-[46%] w-10 h-10 rounded-full bg-black/80 border border-white/20 text-white flex items-center justify-center shadow-lg"
      >
        <LocateFixed className="w-4 h-4" aria-hidden />
      </button>
      {isDriverOnline && driverGpsError && (
        <div
          role="alert"
          className="absolute z-[600] left-3 right-3 top-[38%] bg-[#FFF7ED] text-[#9A3412] text-[11px] font-bold rounded-[12px] px-3 py-2 flex items-center gap-2 shadow-lg"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
          {driverGpsError}
        </div>
      )}
    </LiveMap>
  );
};
