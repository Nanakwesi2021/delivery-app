import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Bike, CheckCircle2, Clock, Flame, Navigation, Phone, Power, Wifi, Zap } from 'lucide-react';
import { DriverJobOffer } from '../../types';
import { DriverProfileModal } from './DriverProfileModal';
import { RateCustomerSheet } from './RateCustomerSheet';
import { InAppCallModal } from '../common/InAppCallModal';
import { Avatar } from '../common/Avatar';
import { ScooterArt } from '../customer/Art';
import { RiderLiveMap } from './RiderLiveMap';
import { DEFAULT_KITCHEN } from '../../config/map';
import { distanceKm } from '../../services/geo';
import type { Route } from '../../services/geo';

export const DriverApp: React.FC = () => {
  const {
    isDriverOnline,
    setIsDriverOnline,
    driverOffers,
    acceptDriverJobOffer,
    declineDriverJobOffer,
    simulateIncomingOffer,
    driverActiveDelivery,
    updateOrderStatus,
    completeDriverDelivery,
    driverProfile,
    isDemo,
    storeConfig,
    orders,
    driverPosition,
    driverGpsError
  } = useApp();
  const [tripRoute, setTripRoute] = useState<Route | null>(null);

  // Live: today's finished jobs and roughly how far they were (kitchen -> pin, road-adjusted).
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todaysTrips = orders.filter(
    (o) => o.status === 'delivered' && o.driver?.id === driverProfile.id && (o.deliveredAt || o.createdAt) >= startOfDay.getTime()
  );
  const kitchenPt = storeConfig?.kitchen || DEFAULT_KITCHEN;
  const todaysKm = todaysTrips.reduce(
    (sum, o) =>
      o.deliveryAddress.lat !== undefined && o.deliveryAddress.lng !== undefined
        ? sum + distanceKm(kitchenPt, { lat: o.deliveryAddress.lat, lng: o.deliveryAddress.lng }) * 1.35
        : sum,
    0
  );
  // Offers that timed out on this device (live): hidden here; the server re-offers them later.
  const [expiredOfferIds, setExpiredOfferIds] = useState<Set<string>>(() => new Set());
  const [offerTotal, setOfferTotal] = useState<number>(30);

  const [currentOffer, setCurrentOffer] = useState<DriverJobOffer | null>(null);
  const [countdown, setCountdown] = useState<number>(30);
  const [toRate, setToRate] = useState<{ id: string; name: string } | null>(null);
  // Asked only once the server has the delivery down as done.
  const rateNow = toRate && orders.find((o) => o.id === toRate.id)?.status === 'delivered' ? toRate : null;
  const [showDriverProfile, setShowDriverProfile] = useState<boolean>(false);
  const [showInAppCall, setShowInAppCall] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [liveSeconds, setLiveSeconds] = useState<number>(isDemo ? 11640 : 0); // Shift timer
  const [riderCoord, setRiderCoord] = useState<{ x: number; y: number; heading: number }>({
    x: 100,
    y: 280,
    heading: 45
  });

  // Shift timer tick every second
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format shift time (HH:MM:SS)
  const formatShiftTime = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h}h ${m}m ${s < 10 ? '0' : ''}${s}s`;
  };

  // Subtle real-time GPS drift when online
  useEffect(() => {
    if (!isDriverOnline) return;
    const interval = setInterval(() => {
      setRiderCoord((prev) => {
        const deltaX = (Math.random() - 0.48) * 1.5;
        const deltaY = (Math.random() - 0.48) * 1.5;
        return {
          x: Math.max(70, Math.min(130, prev.x + deltaX)),
          y: Math.max(260, Math.min(310, prev.y + deltaY)),
          heading: (prev.heading + Math.floor(Math.random() * 6 - 3) + 360) % 360
        };
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [isDriverOnline]);

  // Audio dispatch chime via Web Audio API
  const playDispatchChime = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.setValueAtTime(880, now + 0.15); // A5
      
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
      
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.5);
    } catch (e) {
      // Audio autoplay policy fallback
    }
  };

  // Monitor incoming offers and trigger modal
  useEffect(() => {
    const next = driverOffers.find((o) => !expiredOfferIds.has(o.id));
    if (next && isDriverOnline && !driverActiveDelivery) {
      if (currentOffer?.id === next.id) return;
      const seconds = next.expiresAt
        ? Math.max(1, Math.round((next.expiresAt - Date.now()) / 1000))
        : next.expiresInSeconds || 30;
      setCurrentOffer(next);
      setCountdown(seconds);
      setOfferTotal(seconds);
      playDispatchChime();
    } else {
      setCurrentOffer(null);
    }
  }, [driverOffers, isDriverOnline, driverActiveDelivery, expiredOfferIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Offer countdown timer
  useEffect(() => {
    if (!currentOffer) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (isDemo) declineDriverJobOffer(currentOffer.id);
          else setExpiredOfferIds((ids) => new Set(ids).add(currentOffer.id));
          setCurrentOffer(null);
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [currentOffer]);

  const handleAcceptOffer = (offerId: string) => {
    acceptDriverJobOffer(offerId);
    setCurrentOffer(null);
  };

  const handleDeclineOffer = (offerId: string) => {
    declineDriverJobOffer(offerId);
    setCurrentOffer(null);
  };

  const active = driverActiveDelivery;
  const toKitchen = !!active && ['accepted', 'preparing', 'ready'].includes(active.status);
  const gpsLive = isDemo || (!!driverPosition && !driverGpsError);

  return (
    <div className="flex-1 flex flex-col bg-white text-black overflow-hidden select-none relative">
      {active ? (
        /* A DELIVERY IN PROGRESS */
        <div className="flex-1 flex flex-col justify-between relative">
          {/* Live OpenStreetMap (demo keeps the illustration) */}
          {!isDemo ? <RiderLiveMap order={active} onRoute={setTripRoute} className="absolute inset-0 z-0" /> : <DemoRoute />}

          <div className="relative z-10 m-3 rounded-[20px] bg-white p-4 space-y-3 shadow-[0_6px_24px_rgba(0,0,0,0.14)]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-semibold">{toKitchen ? 'Head to the kitchen' : 'On the way to the customer'}</h2>
              <span className="text-[14px] font-medium text-[#6E6E73] shrink-0">#{active.orderNumber}</span>
            </div>
            {/* Directions: demo shows a scripted banner; live opens Google Maps */}
            {isDemo ? (
              <div className="flex items-center gap-3 rounded-[14px] bg-[#E3F4EB] p-3">
                <NavIcon />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-semibold">In 250m, turn right onto Ring Road</span>
                  <span className="block text-[13px] text-[#3A3A3C] truncate">{active.deliveryAddress.street}</span>
                </span>
              </div>
            ) : (
              (() => {
                const kitchen = storeConfig?.kitchen || DEFAULT_KITCHEN;
                const addr = active.deliveryAddress;
                const destination = toKitchen ? kitchen.address : [addr.street, addr.landmark].filter(Boolean).join(', ');
                // Navigate to the exact pin when we have one; the text is just for the rider to read.
                const navTarget = toKitchen
                  ? `${kitchen.lat},${kitchen.lng}`
                  : addr.lat !== undefined && addr.lng !== undefined
                    ? `${addr.lat},${addr.lng}`
                    : `${destination}, Accra`;
                return (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination=${encodeURIComponent(navTarget)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-[14px] bg-[#E3F4EB] p-3 apple-press"
                  >
                    <NavIcon />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-semibold">{toKitchen ? 'Directions to the kitchen' : 'Directions to the customer'}</span>
                      <span className="block text-[13px] text-[#3A3A3C] truncate">{destination}</span>
                      {tripRoute && (
                        <span className="block text-[13px] font-semibold text-forest">
                          {Math.max(1, Math.round(tripRoute.minutes))} min · {tripRoute.distanceKm.toFixed(1)} km
                        </span>
                      )}
                    </span>
                  </a>
                );
              })()
            )}
          </div>

          <div className="relative z-10 rounded-t-[24px] bg-white p-4 pb-safe-4 space-y-4 shadow-[0_-6px_24px_rgba(0,0,0,0.12)]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[18px] font-semibold truncate">{active.recipient ? active.recipient.name : active.customerName}</h3>
                {active.recipient && <p className="text-[13px] text-[#6E6E73]">Ordered by {active.customerName}</p>}
                <p className="text-[14px] text-[#6E6E73]">{active.deliveryAddress.street}</p>
                {active.deliveryAddress.landmark && (
                  <p className="mt-1.5 inline-block rounded-[10px] bg-[#FFF3CC] px-2.5 py-1 text-[13px] font-medium text-[#5C3D00]">{active.deliveryAddress.landmark}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowInAppCall(true)}
                aria-label="Call customer"
                className="w-12 h-12 shrink-0 rounded-full bg-[#E3F4EB] text-forest flex items-center justify-center apple-press"
              >
                <Phone className="w-5 h-5" aria-hidden />
              </button>
            </div>

            {(active.status === 'accepted' || active.status === 'preparing') && (
              <div role="status" className="rounded-[14px] bg-[#FFF3CC] px-4 py-3.5 text-[14px] font-medium text-[#5C3D00] text-center">
                The kitchen is still cooking. Pickup unlocks when it’s packed.
              </div>
            )}
            {active.status === 'ready' && (
              <button type="button" onClick={() => updateOrderStatus(active.id, 'picked_up')} className={MAIN_BUTTON}>
                <CheckCircle2 className="w-5 h-5" aria-hidden /> I’ve picked up the food
              </button>
            )}
            {active.status === 'picked_up' && (
              <button type="button" onClick={() => updateOrderStatus(active.id, 'en_route')} className={MAIN_BUTTON}>
                <Navigation className="w-5 h-5" aria-hidden /> Start the trip to the customer
              </button>
            )}
            {active.status === 'en_route' && (
              <button
                type="button"
                onClick={() => {
                  completeDriverDelivery(active.id);
                  setToRate({ id: active.id, name: active.customerName });
                }}
                className={`${MAIN_BUTTON} !bg-sun !text-black`}
              >
                <CheckCircle2 className="w-5 h-5" aria-hidden /> Handed over, complete delivery
              </button>
            )}
          </div>
        </div>
      ) : (
        /* WAITING FOR JOBS */
        <div className="flex-1 flex flex-col justify-between relative overflow-hidden">
          {!isDemo ? (
            <RiderLiveMap className="absolute inset-0 z-0" />
          ) : (
            <DemoZones rider={riderCoord} online={isDriverOnline} heat={showHeatmap} />
          )}

          <div className="relative z-10 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDriverProfile(true)}
                aria-label={`${driverProfile.name}, open your profile`}
                className="flex-1 min-w-0 rounded-full bg-white pl-2 pr-4 py-2 flex items-center gap-3 text-left shadow-[0_4px_16px_rgba(0,0,0,0.12)] apple-press"
              >
                <Avatar name={driverProfile.name} src={driverProfile.avatarUrl} className="w-11 h-11 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold truncate">{driverProfile.name}</span>
                  <span className="block text-[13px] text-[#6E6E73] truncate">
                    {driverProfile.vehicleType} • {driverProfile.vehiclePlate}
                  </span>
                </span>
              </button>
              {simulateIncomingOffer && (
                <button type="button" onClick={simulateIncomingOffer} aria-label="Simulate a delivery offer" className={`${ROUND_BUTTON} bg-sun`}>
                  <Zap className="w-5 h-5" aria-hidden />
                </button>
              )}
              {/* Illustrated demo map only */}
              {isDemo && (
                <button
                  type="button"
                  aria-pressed={showHeatmap}
                  onClick={() => setShowHeatmap(!showHeatmap)}
                  aria-label="Show busy areas"
                  className={`${ROUND_BUTTON} ${showHeatmap ? 'bg-forest text-white' : 'bg-white'}`}
                >
                  <Flame className="w-5 h-5" aria-hidden />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[13px] font-medium">
              <span className={INFO_PILL}>
                <Wifi className={`w-3.5 h-3.5 ${gpsLive ? 'text-[#0B7A4B]' : 'text-[#6E6E73]'}`} aria-hidden />
                {gpsLive
                  ? `GPS on${!isDemo && driverPosition?.accuracy ? ` ±${Math.round(driverPosition.accuracy)}m` : ''}`
                  : isDriverOnline
                    ? 'Waiting for GPS…'
                    : 'GPS off'}
              </span>
              <span className={INFO_PILL}>
                <Clock className="w-3.5 h-3.5 text-[#6E6E73]" aria-hidden />
                {formatShiftTime(liveSeconds)}
              </span>
              {(isDemo || driverPosition) && (
                <span className={INFO_PILL}>
                  {isDemo
                    ? '5.5560° N, 0.1821° W'
                    : `${Math.abs(driverPosition!.lat).toFixed(4)}° ${driverPosition!.lat >= 0 ? 'N' : 'S'}, ${Math.abs(driverPosition!.lng).toFixed(4)}° ${driverPosition!.lng >= 0 ? 'E' : 'W'}`}
                </span>
              )}
            </div>
          </div>

          <div className="relative z-10 rounded-t-[24px] bg-white p-4 pb-safe-4 space-y-3 shadow-[0_-6px_24px_rgba(0,0,0,0.12)]">
            <button
              type="button"
              role="switch"
              aria-checked={isDriverOnline}
              aria-label="Online for deliveries"
              onClick={() => setIsDriverOnline(!isDriverOnline)}
              className={`w-full rounded-[18px] p-3.5 flex items-center gap-3.5 text-left apple-press ${isDriverOnline ? 'bg-[#E3F4EB]' : 'bg-[#F4F4F5]'}`}
            >
              <span className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center ${isDriverOnline ? 'bg-forest text-white' : 'bg-white text-[#6E6E73]'}`}>
                <Power className="w-6 h-6" strokeWidth={2.5} aria-hidden />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[17px] font-semibold">{isDriverOnline ? 'You’re online' : 'You’re offline'}</span>
                <span className="block text-[13px] text-[#3A3A3C]">{isDriverOnline ? 'Looking for jobs near you' : 'Tap to start getting jobs'}</span>
              </span>
            </button>

            <div className="relative h-[96px] rounded-[14px] bg-forest text-white overflow-hidden">
              <div className="absolute inset-y-0 left-4 flex flex-col justify-center">
                <span className="text-[14px] text-white/85">{isDemo ? "Today's payout" : 'Earned today'}</span>
                <span className="text-[26px] font-semibold leading-tight text-sun">
                  GHS {isDemo && driverProfile.todayEarnings <= 0 ? '184.50' : driverProfile.todayEarnings.toFixed(2)}
                </span>
                <span className="text-[13px] text-white/85">{isDemo ? 'Sent to your MoMo' : `GHS ${(driverProfile.owedGhs || 0).toFixed(2)} to be paid`}</span>
              </div>
              <ScooterArt className="absolute right-3 bottom-0 h-[84px]" />
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <Stat colour="bg-[#FFF3E0]" label="Completed" value={isDemo ? '8 orders' : `${todaysTrips.length} ${todaysTrips.length === 1 ? 'order' : 'orders'}`} />
              <Stat colour="bg-[#EAF5FF]" label="Distance" value={isDemo ? '26.8 km' : `≈${todaysKm.toFixed(1)} km`} />
              <Stat colour="bg-[#FFEDF3]" label={isDemo ? 'Rating' : 'Cash to hand in'} value={isDemo ? '4.95 ★' : `GHS ${(driverProfile.cashHeldGhs || 0).toFixed(2)}`} />
            </div>
          </div>
        </div>
      )}

      {/* A NEW JOB */}
      {currentOffer && (
        <div className="absolute inset-0 bg-black/50 z-50 flex flex-col justify-end animate-fadeIn">
          <div role="dialog" aria-modal="true" aria-labelledby="offer-title" className="rounded-t-[24px] bg-white p-5 pb-safe-4 space-y-4 animate-slideUp">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 id="offer-title" className="text-[20px] font-semibold">New delivery</h2>
                <span className="text-[14px] font-medium text-[#6E6E73]">{countdown}s left</span>
              </div>
              <div className="mt-2.5 w-full h-1.5 bg-[#EDEDEF] rounded-full overflow-hidden">
                <div className="h-full bg-sun transition-all duration-1000" style={{ width: `${(countdown / offerTotal) * 100}%` }} />
              </div>
            </div>

            <div className="relative h-[92px] rounded-[14px] bg-forest text-white overflow-hidden">
              <div className="absolute inset-y-0 left-4 flex flex-col justify-center">
                <span className="text-[28px] font-semibold leading-tight text-sun">GHS {currentOffer.payoutGhs.toFixed(2)}</span>
                <span className="text-[13px] text-white/85">
                  {currentOffer.itemCount} items • {currentOffer.distanceKm} km • {currentOffer.estimatedMinutes} min
                </span>
              </div>
              <ScooterArt className="absolute right-3 bottom-0 h-[80px]" />
            </div>

            <ul className="space-y-3">
              <Stop colour="bg-sun" title={currentOffer.restaurantName} address={currentOffer.restaurantAddress} />
              <Stop colour="bg-forest" title={currentOffer.customerName} address={currentOffer.deliveryAddress} />
            </ul>

            <div className="flex gap-2.5">
              <button type="button" onClick={() => handleDeclineOffer(currentOffer.id)} className="w-1/3 min-h-[56px] rounded-[16px] bg-[#F4F4F5] text-[16px] font-semibold apple-press">
                Decline
              </button>
              <button type="button" onClick={() => handleAcceptOffer(currentOffer.id)} className={`${MAIN_BUTTON} flex-1`}>
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Profile Modal */}
      {showDriverProfile && <DriverProfileModal onClose={() => setShowDriverProfile(false)} />}

      {rateNow && <RateCustomerSheet orderId={rateNow.id} name={rateNow.name} onClose={() => setToRate(null)} />}

      {/* In-App Encrypted Call Modal */}
      {showInAppCall && active && (
        <InAppCallModal
          recipientName={active.recipient?.name || active.customerName}
          recipientPhone={active.recipient?.phone || active.customerPhone}
          recipientRole={active.recipient ? 'Recipient' : 'Customer'}
          onClose={() => setShowInAppCall(false)}
        />
      )}
    </div>
  );
};

const MAIN_BUTTON = 'w-full min-h-[56px] rounded-[16px] bg-forest text-white text-[16px] font-semibold flex items-center justify-center gap-2 apple-press';
const ROUND_BUTTON = 'w-12 h-12 shrink-0 rounded-full flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)] apple-press';
const INFO_PILL = 'rounded-full bg-white px-2.5 py-1.5 flex items-center gap-1.5 whitespace-nowrap tabular-nums shadow-[0_2px_10px_rgba(0,0,0,0.1)]';

const NavIcon: React.FC = () => (
  <span className="w-11 h-11 shrink-0 rounded-full bg-forest text-white flex items-center justify-center">
    <Navigation className="w-5 h-5" aria-hidden />
  </span>
);

const Stat: React.FC<{ colour: string; label: string; value: string }> = ({ colour, label, value }) => (
  <div className={`rounded-[14px] px-1.5 py-3 ${colour}`}>
    <span className="block text-[16px] font-semibold leading-tight">{value}</span>
    <span className="block text-[12px] text-[#3A3A3C] mt-0.5">{label}</span>
  </div>
);

const Stop: React.FC<{ colour: string; title: string; address: string }> = ({ colour, title, address }) => (
  <li className="flex items-start gap-3">
    <span className={`w-3.5 h-3.5 mt-1 shrink-0 rounded-full ${colour}`} aria-hidden />
    <span className="min-w-0">
      <span className="block text-[16px] font-semibold">{title}</span>
      <span className="block text-[14px] text-[#6E6E73]">{address}</span>
    </span>
  </li>
);

/** Demo only: a drawn map with the route. */
const DemoRoute: React.FC = () => (
  <div className="absolute inset-0 bg-[#EEF1EC]" aria-hidden>
    <svg className="w-full h-full" viewBox="0 0 375 700" preserveAspectRatio="xMidYMid slice">
      <g stroke="#fff" strokeWidth="14" fill="none">
        <path d="M-10 250Q180 300 390 210M110-10Q150 340 250 710M320-10Q340 380 150 710M-10 470Q200 430 390 500" />
      </g>
      <path d="M90 520Q200 440 215 340T300 215" fill="none" stroke="#0A4A35" strokeWidth="7" strokeLinecap="round" />
      <circle cx="300" cy="215" r="13" fill="#FFC72C" stroke="#fff" strokeWidth="4" />
      <circle cx="90" cy="520" r="13" fill="#0A4A35" stroke="#fff" strokeWidth="4" />
    </svg>
  </div>
);

/** Demo only: a drawn map with busy areas and the rider's drifting position. */
const DemoZones: React.FC<{ rider: { x: number; y: number }; online: boolean; heat: boolean }> = ({ rider, online, heat }) => (
  <div className="absolute inset-0 bg-[#EEF1EC] overflow-hidden" aria-hidden>
    <svg className="w-full h-full" viewBox="0 0 375 700" preserveAspectRatio="xMidYMin slice">
      <g stroke="#fff" strokeWidth="14" fill="none">
        <path d="M-10 170Q180 210 390 130M120-10Q160 300 240 710M290-10Q320 350 180 710M-10 380Q200 340 390 410" />
      </g>
      {heat && (
        <>
          <circle cx="215" cy="235" r="78" fill="#06C167" opacity=".2" />
          <circle cx="310" cy="165" r="52" fill="#FFC72C" opacity=".35" />
        </>
      )}
    </svg>
    <span className="absolute left-[150px] top-[212px] rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-forest shadow">Osu kitchen, 6 orders</span>
    <span className="absolute right-4 top-[150px] rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-[#7A5200] shadow">Airport City, high tips</span>
    <span className="absolute flex flex-col items-center transition-all duration-1000 -translate-x-1/2 -translate-y-1/2" style={{ left: rider.x, top: rider.y }}>
      {online && <span className="absolute top-0 w-12 h-12 rounded-full bg-forest/25 animate-radar-pulse" />}
      <span className={`relative w-12 h-12 rounded-full border-[3px] border-white text-white flex items-center justify-center shadow-lg ${online ? 'bg-forest' : 'bg-[#8E8E93]'}`}>
        <Bike className="w-6 h-6" />
      </span>
      <span className="relative mt-1 rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold shadow">You</span>
    </span>
  </div>
);
