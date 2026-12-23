import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Power,
  MapPin,
  Clock,
  CheckCircle2,
  Phone,
  Navigation,
  DollarSign,
  Award,
  ChevronRight,
  ShieldCheck,
  Bike,
  Compass,
  Flame,
  Layers,
  ArrowUpRight,
  Zap,
  Radio,
  Wifi
} from 'lucide-react';
import { DriverJobOffer } from '../../types';
import { DriverProfileModal } from './DriverProfileModal';
import { InAppCallModal } from '../common/InAppCallModal';
import { Avatar } from '../common/Avatar';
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

  return (
    <div className="flex-1 flex flex-col bg-[#050507] text-white overflow-hidden select-none relative font-sans">
      {/* 6.3 ACTIVE NAVIGATION / TRIP IN PROGRESS */}
      {driverActiveDelivery ? (
        <div className="flex-1 flex flex-col justify-between p-4 relative">
          {/* Top Apple Dark Glass Header */}
          <div className="apple-glass-dark rounded-[24px] p-4 space-y-3 z-10 border border-white/15 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#34C759] animate-pulse" />
                <span className="text-xs font-extrabold uppercase tracking-widest text-[#34C759]">
                  {['accepted', 'preparing', 'ready'].includes(driverActiveDelivery.status)
                    ? 'HEAD TO THE KITCHEN'
                    : 'EN ROUTE TO CUSTOMER'}
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-white/80">
                #{driverActiveDelivery.orderNumber}
              </span>
            </div>

            {/* Directions: demo shows a scripted banner; live opens Google Maps */}
            {isDemo ? (
            <div className="flex items-center gap-3 bg-white/5 p-3 rounded-[16px] border border-white/10">
              <div className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center font-black shrink-0">
                <Navigation className="w-5 h-5 text-black" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-white">In 250m, Turn Right onto Ring Road</p>
                <p className="text-[11px] text-white/60 truncate">
                  {driverActiveDelivery.deliveryAddress.street}
                </p>
              </div>
            </div>
            ) : (() => {
              const toKitchen = ['accepted', 'preparing', 'ready'].includes(driverActiveDelivery.status);
              const kitchen = storeConfig?.kitchen || DEFAULT_KITCHEN;
              const addr = driverActiveDelivery.deliveryAddress;
              const destination = toKitchen
                ? kitchen.address
                : [addr.street, addr.landmark].filter(Boolean).join(', ');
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
                  className="flex items-center gap-3 bg-white/5 p-3 rounded-[16px] border border-white/10 hover:bg-white/10"
                >
                  <div className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center font-black shrink-0">
                    <Navigation className="w-5 h-5 text-black" aria-hidden />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-white">
                      {toKitchen ? 'Directions to the kitchen' : 'Directions to the customer'}
                      {tripRoute && (
                        <span className="text-[#34C759]">
                          {' '}· {Math.max(1, Math.round(tripRoute.minutes))} min · {tripRoute.distanceKm.toFixed(1)} km
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-white/60 truncate">{destination}</p>
                  </div>
                </a>
              );
            })()}
          </div>

          {/* Live OpenStreetMap (demo keeps the illustration) */}
          {!isDemo ? (
            <RiderLiveMap order={driverActiveDelivery} onRoute={setTripRoute} className="absolute inset-0 z-0" />
          ) : (
            <>
          {/* Stylized Vector Route Canvas with Real-Time Marker Drift */}
          <div className="absolute inset-0 bg-[#08080A] opacity-90 overflow-hidden flex items-center justify-center">
            <div className="w-full h-full relative">
              <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="darkGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1A1A1E" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#darkGrid)" />
                <path
                  d="M 80 500 Q 200 300 300 150"
                  fill="none"
                  stroke="#34C759"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="animate-pulse"
                />
              </svg>

              {/* Real-time Rider Pulse Beacon */}
              <div className="absolute left-44 top-72 transform -translate-x-1/2 -translate-y-1/2">
                <div className="w-12 h-12 rounded-full bg-[#34C759]/20 flex items-center justify-center animate-radar-pulse">
                  <div className="w-4 h-4 rounded-full bg-[#34C759] border-2 border-white shadow-lg" />
                </div>
              </div>
            </div>
          </div>
            </>
          )}

          {/* Bottom Action Glass Card */}
          <div className="apple-glass-dark rounded-[24px] p-4 space-y-3 z-10 border border-white/15 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-extrabold text-white">
                  {driverActiveDelivery.recipient ? driverActiveDelivery.recipient.name : driverActiveDelivery.customerName}
                </h4>
                {driverActiveDelivery.recipient && (
                  <p className="text-[10px] text-white/60">Ordered by {driverActiveDelivery.customerName}</p>
                )}
                <p className="text-[11px] text-white/60">
                  {driverActiveDelivery.deliveryAddress.street}
                </p>
                {driverActiveDelivery.deliveryAddress.landmark && (
                  <p className="text-[10px] text-[#34C759]">
                    Note: {driverActiveDelivery.deliveryAddress.landmark}
                  </p>
                )}
              </div>
              <button
                onClick={() => setShowInAppCall(true)}
                className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg apple-press"
                title="Call Customer"
              >
                <Phone className="w-4 h-4" />
              </button>
            </div>

            {/* Action Buttons based on state */}
            {(driverActiveDelivery.status === 'accepted' || driverActiveDelivery.status === 'preparing') && (
              <div
                role="status"
                className="w-full bg-white/10 text-white font-bold py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 border border-white/15"
              >
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" aria-hidden />
                <span>Kitchen is still cooking. Pickup unlocks when it’s packed.</span>
              </div>
            )}

            {driverActiveDelivery.status === 'ready' && (
              <button
                onClick={() => updateOrderStatus(driverActiveDelivery.id, 'picked_up')}
                className="w-full bg-white text-black font-extrabold py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-lg apple-press"
              >
                <CheckCircle2 className="w-4 h-4 text-black" />
                <span>Confirm Food Pickup at Osu Kitchen</span>
              </button>
            )}

            {driverActiveDelivery.status === 'picked_up' && (
              <button
                onClick={() => updateOrderStatus(driverActiveDelivery.id, 'en_route')}
                className="w-full bg-white text-black font-extrabold py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-lg apple-press"
              >
                <Navigation className="w-4 h-4 text-black" />
                <span>Start GPS Navigation to Customer</span>
              </button>
            )}

            {driverActiveDelivery.status === 'en_route' && (
              <button
                onClick={() => completeDriverDelivery(driverActiveDelivery.id)}
                className="w-full bg-[#34C759] text-black font-black py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(52,199,89,0.4)] apple-press"
              >
                <CheckCircle2 className="w-4 h-4 stroke-[3]" />
                <span>Confirm Handover & Complete Delivery</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* 6.1 HOME SCREEN: LIVE REAL-TIME DISPATCH RADAR & TELEMETRY */
        <div className="flex-1 flex flex-col justify-between p-3.5 relative overflow-hidden">
          {!isDemo ? (
            <RiderLiveMap className="absolute inset-0 z-0" />
          ) : (
            <>
          {/* Background Live Accra Street Map with Live Rotating Radar Beam & Telemetry */}
          <div className="absolute inset-0 z-0 bg-[#070709] overflow-hidden">
            <svg className="w-full h-full opacity-60" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="cityGrid" width="45" height="45" patternUnits="userSpaceOnUse">
                  <path d="M 45 0 L 0 0 0 45" fill="none" stroke="#16161A" strokeWidth="1.2" />
                </pattern>
                <radialGradient id="heatOsu" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#34C759" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#34C759" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="heatAirport" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FF9500" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#FF9500" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="100%" height="100%" fill="url(#cityGrid)" />

              {/* Major Roads / Arteries */}
              <path d="M 0 160 Q 180 200 400 120" stroke="#25252A" strokeWidth="3" fill="none" />
              <path d="M 120 0 Q 160 300 240 600" stroke="#25252A" strokeWidth="3.5" fill="none" />
              <path d="M 280 100 Q 320 350 180 600" stroke="#1F1F24" strokeWidth="2.5" fill="none" />

              {/* Demand Hot Zones */}
              {showHeatmap && (
                <>
                  <circle cx="180" cy="240" r="90" fill="url(#heatOsu)" />
                  <circle cx="280" cy="140" r="70" fill="url(#heatAirport)" />
                </>
              )}
            </svg>

            {/* Real-time Rotating Conical Radar Beam (Centered on Kwame) */}
            {isDriverOnline && (
              <div
                className="absolute w-96 h-96 pointer-events-none -translate-x-1/2 -translate-y-1/2 animate-radar"
                style={{
                  left: `${riderCoord.x}px`,
                  top: `${riderCoord.y}px`,
                  background:
                    'conic-gradient(from 0deg, rgba(52, 199, 89, 0.28) 0deg, rgba(52, 199, 89, 0.08) 45deg, transparent 90deg)'
                }}
              />
            )}

            {/* Radar Range Rings */}
            {isDriverOnline && (
              <div
                className="absolute w-80 h-80 rounded-full border border-[#34C759]/15 pointer-events-none -translate-x-1/2 -translate-y-1/2 animate-radar-pulse"
                style={{ left: `${riderCoord.x}px`, top: `${riderCoord.y}px` }}
              />
            )}

            {/* Live Hot Zone Pill: Osu Ghost Kitchen Hub */}
            <div className="absolute left-28 top-44 z-10 flex flex-col items-center">
              <div className="apple-glass-dark px-2.5 py-1 rounded-full text-[9px] font-black text-[#34C759] border border-[#34C759]/40 shadow-lg flex items-center gap-1">
                <Flame className="w-3 h-3 text-[#34C759] animate-bounce" />
                <span>Osu Ghost Kitchen • 6 Orders Active</span>
              </div>
              <div className="w-3.5 h-3.5 rounded-full bg-[#34C759] ring-4 ring-[#34C759]/40 mt-1 animate-ping" />
            </div>

            {/* Live Hot Zone Pill: Airport City */}
            <div className="absolute right-10 top-24 z-10 flex flex-col items-center">
              <div className="apple-glass-dark px-2 py-0.5 rounded-full text-[9px] font-bold text-[#FF9500] border border-[#FF9500]/30 shadow-md">
                Airport City (High Tips)
              </div>
            </div>

            {/* Nearby Active Fleet Motorbike #14 (Real-time Ecosystem) */}
            <div className="absolute right-20 top-64 z-10 flex flex-col items-center opacity-80">
              <div className="w-6 h-6 rounded-full bg-[#1A1A1E] text-white/70 border border-white/20 flex items-center justify-center text-[8px] font-bold shadow-md">
                🛵
              </div>
              <span className="text-[8px] text-white/50 bg-black/60 px-1 rounded-full mt-0.5">
                Rider #14
              </span>
            </div>

            {/* Kwame Rider Live GPS Marker with Real-time Drift */}
            <div
              className="absolute z-10 flex flex-col items-center transition-all duration-1000 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${riderCoord.x}px`, top: `${riderCoord.y}px` }}
            >
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-[#34C759]/25 flex items-center justify-center animate-radar-pulse absolute -inset-0" />
                <div className="w-10 h-10 rounded-full bg-black text-[#34C759] border-2 border-[#34C759] flex items-center justify-center shadow-[0_0_25px_rgba(52,199,89,0.7)] relative z-10">
                  <Bike className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center gap-1 bg-black/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-full mt-1 border border-white/10 shadow-lg">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                <span>You (Kwame)</span>
              </div>
            </div>
          </div>
            </>
          )}

          {/* Top Floating Glass Bar */}
          <div className="relative z-10 flex items-center justify-between gap-2.5">
            <button
              onClick={() => setShowDriverProfile(true)}
              className="apple-glass-dark rounded-[22px] px-3 py-2 flex items-center gap-2.5 flex-1 min-w-0 text-left border border-white/15 shadow-2xl apple-press"
            >
              <div className="relative shrink-0">
                <Avatar name={driverProfile.name} src={driverProfile.avatarUrl} className="w-10 h-10 border border-white/25" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#050507] ${
                    isDriverOnline ? 'bg-[#34C759]' : 'bg-[#8E8E93]'
                  }`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-extrabold text-white tracking-tight truncate">
                    {driverProfile.name}
                  </h3>
                  {isDemo && (
                    <span className="text-[9px] font-black bg-[#34C759]/20 text-[#34C759] px-1.5 py-0.5 rounded-full border border-[#34C759]/30 shrink-0">
                      Pro ★ 4.95
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-white/60 truncate mt-0.5">
                  {driverProfile.vehicleType} • {driverProfile.vehiclePlate}
                </p>
              </div>
            </button>

            {/* Right Action Icons */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Dispatch Simulation Beacon */}
              {simulateIncomingOffer && (
                <button
                  onClick={simulateIncomingOffer}
                  className="w-10 h-10 rounded-full apple-glass-dark border border-[#34C759]/40 text-[#34C759] hover:bg-[#34C759]/15 flex items-center justify-center apple-press shadow-xl"
                  title="Simulate Instant Dispatch Offer"
                >
                  <Zap className="w-4 h-4 fill-[#34C759]" />
                </button>
              )}

              {/* Heatmap Layers Toggle (illustrated demo map only) */}
              {isDemo && (
              <button
                onClick={() => setShowHeatmap(!showHeatmap)}
                className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all apple-press shadow-xl ${
                  showHeatmap
                    ? 'apple-glass-dark border-[#34C759]/40 text-[#34C759]'
                    : 'apple-glass-dark border-white/10 text-white/60'
                }`}
                title="Toggle Demand Heatmap"
              >
                <Flame className="w-4 h-4" />
              </button>
              )}
            </div>
          </div>

          {/* Live Telemetry Ticker Strip */}
          <div className="relative z-10 flex items-center justify-between px-3 py-1.5 apple-glass-dark rounded-[16px] border border-white/10 text-[10px] text-white/70">
            <div className="flex items-center gap-1.5">
              <Radio className="w-3 h-3 text-[#34C759] animate-pulse" />
              <span className="font-mono font-semibold">
                {isDemo
                  ? '5.5560° N, 0.1821° W'
                  : driverPosition
                    ? `${Math.abs(driverPosition.lat).toFixed(4)}° ${driverPosition.lat >= 0 ? 'N' : 'S'}, ${Math.abs(driverPosition.lng).toFixed(4)}° ${driverPosition.lng >= 0 ? 'E' : 'W'}`
                    : isDriverOnline
                      ? 'Waiting for GPS…'
                      : 'GPS off'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-white/50" />
              <span className="font-mono font-bold text-white">
                {formatShiftTime(liveSeconds)}
              </span>
            </div>
            <div className={`flex items-center gap-1 font-bold ${isDemo || (driverPosition && !driverGpsError) ? 'text-[#34C759]' : 'text-white/50'}`}>
              <Wifi className="w-3 h-3" />
              <span>
                {isDemo || (driverPosition && !driverGpsError)
                  ? `GPS Live${!isDemo && driverPosition?.accuracy ? ` ±${Math.round(driverPosition.accuracy)}m` : ''}`
                  : 'No GPS'}
              </span>
            </div>
          </div>

          {/* Bottom Floating Control Sheet */}
          <div className="relative z-10 space-y-2.5">
            {/* Center Online Power Toggle Banner */}
            <div className="apple-glass-dark rounded-[24px] p-3.5 border border-white/15 shadow-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDriverOnline}
                  aria-label="Online for deliveries"
                  onClick={() => setIsDriverOnline(!isDriverOnline)}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 apple-press shadow-md ${
                    isDriverOnline
                      ? 'bg-[#34C759] text-black shadow-[0_0_25px_rgba(52,199,89,0.7)]'
                      : 'bg-white/10 text-white/40'
                  }`}
                >
                  <Power className="w-6 h-6 stroke-[2.5]" />
                </button>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isDriverOnline ? 'bg-[#34C759] animate-pulse' : 'bg-white/30'
                      }`}
                    />
                    <h4 className="text-xs font-black uppercase tracking-wider text-white">
                      {isDriverOnline ? 'ONLINE • RADAR ACTIVE' : 'OFFLINE'}
                    </h4>
                  </div>
                  <p className="text-[10px] text-white/60 mt-0.5">
                    {isDriverOnline
                      ? 'Scanning Osu & Accra dispatch zone...'
                      : 'Tap green button to start receiving jobs'}
                  </p>
                </div>
              </div>

              {isDemo && (
                <span className="text-xs font-bold text-white/80 bg-white/5 px-2.5 py-1 rounded-full border border-white/10">
                  {driverProfile.rating} ★
                </span>
              )}
            </div>

            {/* Today Earnings Card */}
            <div className="apple-glass-dark rounded-[24px] p-4 space-y-3 border border-white/15 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div>
                  <span className="text-[10px] text-white/60 font-semibold uppercase tracking-wider block">
                    {isDemo ? "Today's Settled Payout" : 'Earned today'}
                  </span>
                  <span className="text-xl font-black text-white">
                    GHS {isDemo && driverProfile.todayEarnings <= 0 ? '184.50' : driverProfile.todayEarnings.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-[#34C759]/15 text-[#34C759] px-2.5 py-1 rounded-full border border-[#34C759]/30 text-[10px] font-extrabold">
                  {isDemo ? (
                    <>
                      <span>Auto-MoMo Settled</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </>
                  ) : (
                    <span>GHS {(driverProfile.owedGhs || 0).toFixed(2)} to be paid</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 bg-white/5 rounded-[14px] border border-white/5">
                  <Bike className="w-4 h-4 mx-auto mb-1 text-[#34C759]" />
                  <span className="text-[10px] text-white/60 block font-medium">Completed</span>
                  <span className="text-xs font-bold text-white">{isDemo ? '8 Orders' : `${todaysTrips.length} ${todaysTrips.length === 1 ? 'Order' : 'Orders'}`}</span>
                </div>
                <div className="p-2.5 bg-white/5 rounded-[14px] border border-white/5">
                  <Navigation className="w-4 h-4 mx-auto mb-1 text-white/60" />
                  <span className="text-[10px] text-white/60 block font-medium">Distance</span>
                  <span className="text-xs font-bold text-white">{isDemo ? '26.8 km' : `≈${todaysKm.toFixed(1)} km`}</span>
                </div>
                <div className="p-2.5 bg-white/5 rounded-[14px] border border-white/5">
                  <Award className="w-4 h-4 mx-auto mb-1 text-amber-400" />
                  <span className="text-[10px] text-white/60 block font-medium">{isDemo ? 'Rating' : 'Cash to hand in'}</span>
                  <span className="text-xs font-bold text-white">{isDemo ? '4.95 ★' : `GHS ${(driverProfile.cashHeldGhs || 0).toFixed(2)}`}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6.2 JOB OFFER MODAL OVERLAY (APPLE DARK GLASS SHEET) */}
      {currentOffer && (
        <div className="absolute inset-0 bg-black/85 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-dark rounded-[24px] border border-white/20 p-5 space-y-4 shadow-[0_20px_60px_rgba(0,0,0,0.9)] animate-slideUp">
            {/* Auto-decline Countdown Bar */}
            <div>
              <div className="flex justify-between text-[10px] text-white/70 font-bold mb-1.5">
                <span className="text-[#34C759] uppercase tracking-widest">NEW DELIVERY OFFER</span>
                <span>{countdown}s remaining</span>
              </div>
              <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-1000"
                  style={{ width: `${(countdown / offerTotal) * 100}%` }}
                />
              </div>
            </div>

            {/* Guaranteed Earnings Banner */}
            <div className="text-center py-2 bg-white/5 rounded-[16px] border border-white/10">
              <span className="text-[10px] text-white/60 font-semibold block">Guaranteed Payout</span>
              <span className="text-2xl font-black text-white">
                GHS {currentOffer.payoutGhs.toFixed(2)}
              </span>
              <span className="text-[10px] text-white/60 block mt-0.5">
                {currentOffer.itemCount} items • {currentOffer.distanceKm} km ({currentOffer.estimatedMinutes} mins)
              </span>
            </div>

            {/* Route Details */}
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-white mt-1 shrink-0" />
                <div>
                  <h5 className="font-bold text-white">{currentOffer.restaurantName}</h5>
                  <p className="text-[10px] text-white/60">{currentOffer.restaurantAddress}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#34C759] mt-1 shrink-0" />
                <div>
                  <h5 className="font-bold text-white">{currentOffer.customerName}</h5>
                  <p className="text-[10px] text-white/60">{currentOffer.deliveryAddress}</p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => handleDeclineOffer(currentOffer.id)}
                className="w-1/3 py-3 rounded-[16px] bg-white/10 text-white text-xs font-bold hover:bg-white/15 apple-press"
              >
                Decline
              </button>
              <button
                onClick={() => handleAcceptOffer(currentOffer.id)}
                className="w-2/3 py-3 rounded-[16px] bg-[#34C759] text-black text-xs font-black hover:bg-[#30B350] shadow-[0_8px_25px_rgba(52,199,89,0.4)] apple-press"
              >
                Accept Offer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Profile Modal */}
      {showDriverProfile && (
        <DriverProfileModal onClose={() => setShowDriverProfile(false)} />
      )}

      {/* In-App Encrypted Call Modal */}
      {showInAppCall && driverActiveDelivery && (
        <InAppCallModal
          recipientName={driverActiveDelivery.recipient?.name || driverActiveDelivery.customerName}
          recipientPhone={driverActiveDelivery.recipient?.phone || driverActiveDelivery.customerPhone}
          recipientRole={driverActiveDelivery.recipient ? 'Recipient' : 'Customer'}
          onClose={() => setShowInAppCall(false)}
        />
      )}
    </div>
  );
};
