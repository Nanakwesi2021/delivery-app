import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Search, LocateFixed, MapPin, Home, Briefcase, Loader2, AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveMap, MapMarker } from '../map';
import { ACCRA_CENTER, DEFAULT_KITCHEN, LatLng } from '../../config/map';
import { Place, currentPosition, distanceKm, isLatLng, reverseGeocode, searchPlaces } from '../../services/geo';

/** Beyond this the kitchen can't promise hot food. */
const DELIVERY_RADIUS_KM = 12;

interface Props {
  onClose: () => void;
  /** Pick a pin for one order only (e.g. a group's place) instead of changing the customer's address. */
  onPicked?: (p: { address: string; location: LatLng }) => void;
  initial?: { address?: string; location?: LatLng | null };
}

/**
 * Live-mode address picker: drag an OpenStreetMap map under a fixed pin, use GPS,
 * or search. The pin is what the rider navigates to; the text helps them find the door.
 */
export const LiveLocationPicker: React.FC<Props> = ({ onClose, onPicked, initial }) => {
  const { customerProfile, updateCustomerProfile, storeConfig } = useApp();
  const kitchen = storeConfig?.kitchen || DEFAULT_KITCHEN;

  const startFrom = onPicked ? initial?.location : customerProfile.defaultLocation;
  const start: LatLng = startFrom && isLatLng(startFrom) ? startFrom : ACCRA_CENTER;
  const [center, setCenter] = useState<LatLng>(start);
  const [place, setPlace] = useState<Place | null>(null);
  const [looking, setLooking] = useState(false);
  const startDetails = onPicked ? initial?.address || '' : customerProfile.defaultLocation ? customerProfile.defaultAddress : '';
  const [details, setDetails] = useState<string>(startDetails);
  const detailsEdited = useRef(!!startDetails);
  const [flyTo, setFlyTo] = useState<(LatLng & { key: number; zoom?: number }) | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saveAs, setSaveAs] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // First visit: try GPS straight away (the browser asks permission once).
  const triedGps = useRef(false);
  const useGps = useCallback(async () => {
    setGpsBusy(true);
    setError(null);
    try {
      const p = await currentPosition();
      setFlyTo({ ...p, key: Date.now(), zoom: 18 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGpsBusy(false);
    }
  }, []);
  useEffect(() => {
    if (!customerProfile.defaultLocation && !triedGps.current) {
      triedGps.current = true;
      useGps();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Name the spot under the pin once the map stops moving.
  useEffect(() => {
    const ctrl = new AbortController();
    setLooking(true);
    const t = setTimeout(() => {
      reverseGeocode(center, ctrl.signal)
        .then((p) => {
          setPlace(p);
          if (p && !detailsEdited.current) setDetails([p.title, p.subtitle].filter(Boolean).join(', '));
        })
        .catch(() => undefined)
        .finally(() => !ctrl.signal.aborted && setLooking(false));
    }, 500);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [center.lat.toFixed(5), center.lng.toFixed(5)]); // eslint-disable-line react-hooks/exhaustive-deps

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 3) return;
    setSearching(true);
    setError(null);
    try {
      const found = await searchPlaces(query, center);
      setResults(found);
    } catch {
      setError('Search isn’t available right now. Drag the map to your spot instead.');
    } finally {
      setSearching(false);
    }
  };

  const goTo = (p: LatLng & { label?: string; title?: string; subtitle?: string; id?: string }) => {
    setFlyTo({ lat: p.lat, lng: p.lng, key: Date.now(), zoom: 18 });
    setResults(null);
    if (p.label) {
      detailsEdited.current = true;
      setDetails(p.label);
    } else if (p.title) {
      // Show the search result straight away; the lookup under the pin refines the heading.
      setPlace({ id: p.id || 'search', lat: p.lat, lng: p.lng, title: p.title, subtitle: p.subtitle || '' });
      detailsEdited.current = true;
      setDetails([p.title, p.subtitle].filter(Boolean).join(', '));
    } else {
      detailsEdited.current = false;
    }
  };

  const awayKm = distanceKm(kitchen, center);
  const outOfRange = awayKm > DELIVERY_RADIUS_KM;

  const confirm = () => {
    const spot = [place?.title, place?.subtitle].filter(Boolean).join(', ');
    const typed = details.trim();
    // "House 9, green gate" alone tells the rider nothing: add the street under the pin.
    const address = [typed, typed && place?.title && !typed.toLowerCase().includes(place.title.toLowerCase()) ? spot : ''].filter(Boolean).join(', ') || spot || 'Pinned location';
    const location = { lat: Math.round(center.lat * 1e6) / 1e6, lng: Math.round(center.lng * 1e6) / 1e6 };
    if (onPicked) {
      onPicked({ address, location });
      onClose();
      return;
    }
    const saved = saveAs
      ? [
          ...customerProfile.savedAddresses
            .filter((a) => a.label !== saveAs)
            .map((a) => ({ ...a, isDefault: false })),
          { id: `addr-${Date.now()}`, label: saveAs, address, isDefault: true, ...location }
        ]
      : customerProfile.savedAddresses;
    updateCustomerProfile({ defaultAddress: address, defaultLocation: location, savedAddresses: saved });
    onClose();
  };

  const markers = useMemo<MapMarker[]>(
    () => [{ id: 'kitchen', kind: 'kitchen', lat: kitchen.lat, lng: kitchen.lng, label: 'FreshBite' }],
    [kitchen.lat, kitchen.lng]
  );
  const savedWithPins = customerProfile.savedAddresses.filter((a) => isLatLng(a as any));

  return (
    <div
      className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end animate-fadeIn"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-title"
        className="bg-white rounded-t-[24px] w-full max-h-[94%] flex flex-col overflow-hidden shadow-2xl animate-slideUp"
      >
        <div className="p-4 border-b border-[#F0F0F0] flex items-center justify-between shrink-0">
          <div>
            <h2 id="location-title" className="text-base font-extrabold text-black">Where should we deliver?</h2>
            <p className="text-xs text-[#545454]">Move the map so the pin sits on your door.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 shrink-0 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black hover:bg-[#EAEAEA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          {/* Search */}
          <form onSubmit={runSearch} className="px-4 pt-3 pb-2 flex gap-2" role="search">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none" aria-hidden />
              <input
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="Search a street, area or landmark"
                placeholder="Street, area or landmark…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!e.target.value) setResults(null);
                }}
                className="w-full pl-9 pr-3 py-2.5 bg-[#F6F6F6] border border-[#F0F0F0] rounded-[8px] text-sm font-semibold text-black placeholder:text-[#6E6E73] focus:outline-none focus:border-forest [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
            <button
              type="submit"
              disabled={query.trim().length < 3 || searching}
              className="px-4 rounded-[8px] bg-forest text-white text-xs font-bold disabled:opacity-40 min-w-[72px] flex items-center justify-center"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" aria-label="Searching" /> : 'Search'}
            </button>
          </form>

          {results && (
            <ul className="px-4 pb-2 space-y-1" aria-label="Search results">
              {results.length === 0 && <li className="text-xs text-[#545454] py-2">No matches in Ghana. Try a nearby landmark.</li>}
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => goTo(r)}
                    className="w-full text-left p-2.5 rounded-[8px] hover:bg-[#F6F6F6] flex items-start gap-2.5"
                  >
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-black" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold text-black truncate">{r.title}</span>
                      <span className="block text-[11px] text-[#545454] truncate">
                        {r.subtitle} · {distanceKm(kitchen, r).toFixed(1)} km from kitchen
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Map with a fixed centre pin */}
          <LiveMap
            className="h-64 w-full"
            ariaLabel="Map. Drag to move the delivery pin."
            markers={markers}
            initialCenter={start}
            initialZoom={customerProfile.defaultLocation ? 18 : 14}
            onCenterChange={setCenter}
            flyTo={flyTo}
          >
            <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center" aria-hidden>
              <div className="-translate-y-[18px] flex flex-col items-center">
                <div className="w-9 h-9 rounded-full bg-forest border-[3px] border-white shadow-lg flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-[#06C167]" />
                </div>
                <div className="w-0.5 h-3 bg-forest" />
                <div className="w-2 h-1 rounded-full bg-black/40" />
              </div>
            </div>
            <button
              type="button"
              onClick={useGps}
              disabled={gpsBusy}
              className="absolute z-[600] right-3 bottom-6 bg-white text-black rounded-full shadow-lg px-3 h-10 flex items-center gap-1.5 text-xs font-bold border border-[#E0E0E0] disabled:opacity-60"
            >
              {gpsBusy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <LocateFixed className="w-4 h-4" aria-hidden />}
              {gpsBusy ? 'Locating…' : 'Use my location'}
            </button>
          </LiveMap>

          <div className="p-4 space-y-3">
            <div className="flex items-start gap-2.5" aria-live="polite">
              <div className="w-8 h-8 rounded-full bg-forest text-white flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-[#06C167]" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold text-black truncate">
                  {looking && !place ? 'Finding this address…' : place?.title || 'Pinned location'}
                </p>
                <p className="text-[11px] text-[#545454] truncate">
                  {place?.subtitle || `${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`} · {awayKm.toFixed(1)} km from kitchen
                </p>
              </div>
            </div>

            {outOfRange && (
              <p className="flex items-start gap-2 text-xs font-semibold text-[#B45309] bg-[#FFF7ED] border border-[#FED7AA] rounded-[8px] p-2.5" role="alert">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
                This spot is {awayKm.toFixed(0)} km from the kitchen, outside our {DELIVERY_RADIUS_KM} km delivery area.
              </p>
            )}
            {error && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <label className="block">
              <span className="block text-xs font-bold text-[#6E6E73] mb-1">House number, building or gate</span>
              <input
                type="text"
                autoComplete="street-address"
                value={details}
                onChange={(e) => {
                  detailsEdited.current = true;
                  setDetails(e.target.value);
                }}
                placeholder="e.g. House 7, blue gate, 2nd floor"
                className="w-full text-sm bg-[#F6F6F6] px-3 py-2.5 rounded-[8px] border border-[#F0F0F0] focus:outline-none focus:border-forest"
              />
            </label>

            {!onPicked && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#6E6E73]">Save as</span>
              {['Home', 'Work', 'Other'].map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  aria-pressed={saveAs === lbl}
                  onClick={() => setSaveAs(saveAs === lbl ? null : lbl)}
                  className={`text-xs font-bold px-3 min-h-[34px] rounded-full border ${
                    saveAs === lbl ? 'bg-forest text-white border-forest' : 'bg-white text-[#545454] border-[#E0E0E0]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            )}

            {savedWithPins.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <h3 className="text-xs font-extrabold text-black uppercase tracking-wider">Saved places</h3>
                {savedWithPins.map((a) => {
                  const Icon = a.label === 'Home' ? Home : a.label === 'Work' ? Briefcase : MapPin;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => goTo({ lat: a.lat!, lng: a.lng!, label: a.address })}
                      className="w-full text-left p-2.5 rounded-[10px] border border-[#F0F0F0] hover:border-[#E0E0E0] flex items-center gap-2.5"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#F6F6F6] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold text-black">{a.label}</span>
                        <span className="block text-[11px] text-[#545454] truncate">{a.address}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 pb-safe-4 border-t border-[#F0F0F0] shrink-0">
          <button
            type="button"
            onClick={confirm}
            disabled={outOfRange}
            className="w-full bg-forest text-white text-sm font-bold py-3.5 rounded-[10px] hover:bg-neutral-800 disabled:opacity-40"
          >
            Deliver here
          </button>
        </div>
      </div>
    </div>
  );
};
