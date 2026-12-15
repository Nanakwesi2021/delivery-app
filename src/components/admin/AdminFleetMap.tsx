import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { LiveMap, MapMarker } from '../map';
import { DEFAULT_KITCHEN } from '../../config/map';
import { FleetDriver, api } from '../../services/api';

const STALE_AFTER_MS = 2 * 60_000;
const HIDE_AFTER_MS = 10 * 60_000;

const STATUS_TEXT: Record<string, string> = {
  accepted: 'to kitchen',
  preparing: 'waiting at kitchen',
  ready: 'collecting',
  picked_up: 'delivering'
};

/** Ops view: every online rider moving live, the kitchen, and open drop-offs on OpenStreetMap. */
export const AdminFleetMap: React.FC = () => {
  const { orders, storeConfig } = useApp();
  const [kitchen, setKitchen] = useState(storeConfig?.kitchen || DEFAULT_KITCHEN);
  const [drivers, setDrivers] = useState<FleetDriver[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(Date.now());

  // Full refresh every 30 s (riders going on/offline, jobs changing)...
  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .getFleet()
        .then((f) => {
          if (!alive) return;
          setKitchen(f.kitchen);
          setDrivers(f.drivers);
          setLoadError(false);
        })
        .catch(() => alive && setLoadError(true));
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  // ...and live positions as they arrive over the socket.
  useEffect(() => {
    const onMove = (e: Event) => {
      const { driverId, lat, lng, at } = (e as CustomEvent).detail as { driverId: string; lat: number; lng: number; at: number };
      setDrivers((prev) => {
        if (!prev.some((d) => d.id === driverId)) return prev; // not online yet: next refresh adds them
        return prev.map((d) => (d.id === driverId ? { ...d, lat, lng, locationUpdatedAt: at } : d));
      });
    };
    window.addEventListener('freshbite:driver-location', onMove);
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      window.removeEventListener('freshbite:driver-location', onMove);
      clearInterval(tick);
    };
  }, []);

  const openDrops = orders.filter(
    (o) => !['delivered', 'declined'].includes(o.status) && o.deliveryAddress.lat !== undefined && o.deliveryAddress.lng !== undefined
  );
  const located = drivers.filter((d) => d.lat !== null && d.lng !== null && d.locationUpdatedAt && now - d.locationUpdatedAt < HIDE_AFTER_MS);
  const delivering = drivers.filter((d) => d.activeOrder).length;

  const markers = useMemo<MapMarker[]>(
    () => [
      { id: 'kitchen', kind: 'kitchen', lat: kitchen.lat, lng: kitchen.lng, label: 'Kitchen' },
      ...openDrops.map<MapMarker>((o) => ({
        id: `drop-${o.id}`,
        kind: 'dropoff',
        lat: o.deliveryAddress.lat!,
        lng: o.deliveryAddress.lng!,
        label: `#${o.orderNumber.replace(/^FB-/, '')}`
      })),
      ...located.map<MapMarker>((d) => ({
        id: `rider-${d.id}`,
        kind: 'rider',
        lat: d.lat!,
        lng: d.lng!,
        label: d.activeOrder ? `${d.name.split(' ')[0]} · #${d.activeOrder.orderNumber.replace(/^FB-/, '')}` : d.name.split(' ')[0],
        stale: now - (d.locationUpdatedAt || 0) > STALE_AFTER_MS
      }))
    ],
    [kitchen, openDrops.map((o) => o.id + o.deliveryAddress.lat).join(), located.map((d) => `${d.id}${d.lat}${d.lng}${d.activeOrder?.id}`).join(), now] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const [refit, setRefit] = useState(0);
  const fitKey = `${located.length}|${openDrops.length}|${refit}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-xs font-black text-black uppercase tracking-wider">Live fleet map</h3>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-[#545454]">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#06C167]" aria-hidden /> {drivers.length} online
          </span>
          <span>{delivering} on a job</span>
          <span>{openDrops.length} open drop-off{openDrops.length === 1 ? '' : 's'}</span>
          <button type="button" onClick={() => setRefit((n) => n + 1)} className="font-bold text-black underline min-h-[32px]">
            Fit all
          </button>
        </div>
      </div>

      <LiveMap
        className="h-80 w-full rounded-[12px] border border-[#F0F0F0]"
        ariaLabel={`Live map of ${located.length} riders and ${openDrops.length} open drop-offs`}
        markers={markers}
        initialCenter={kitchen}
        initialZoom={13}
        fitKey={fitKey}
      >
        {loadError && (
          <div role="alert" className="absolute z-[600] top-3 left-3 bg-white rounded-full px-3 py-1 text-[11px] font-bold text-[#B91C1C] shadow">
            Couldn’t load riders. Retrying…
          </div>
        )}
      </LiveMap>

      {drivers.length > 0 && (
        <ul className="divide-y divide-[#F0F0F0] text-xs" aria-label="Online riders">
          {drivers.map((d) => {
            const age = d.locationUpdatedAt ? now - d.locationUpdatedAt : null;
            const gps =
              age === null ? 'No GPS yet' : age < 60_000 ? 'GPS live' : `GPS ${Math.round(age / 60_000)} min ago`;
            return (
              <li key={d.id} className="flex items-center justify-between py-2 gap-2">
                <span className="font-bold text-black truncate">
                  {d.name} <span className="font-medium text-[#ABABAB]">{d.vehiclePlate}</span>
                </span>
                <span className="text-[#545454] shrink-0">
                  {d.activeOrder ? `#${d.activeOrder.orderNumber} · ${STATUS_TEXT[d.activeOrder.status] || d.activeOrder.status}` : 'Available'}
                  <span className={`ml-2 font-semibold ${age !== null && age < STALE_AFTER_MS ? 'text-[#06C167]' : 'text-[#B45309]'}`}>{gps}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
