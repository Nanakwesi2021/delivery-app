import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  Bike,
  CheckCircle2,
  ChefHat,
  Package,
  Navigation
} from 'lucide-react';
import { InAppCallModal } from '../common/InAppCallModal';
import { Avatar } from '../common/Avatar';
import { startOnlinePayment } from '../../services/payments';
import { Order } from '../../types';
import { LiveTrackingMap } from './LiveTrackingMap';

/** Arrival estimate: from the live road route once the rider has the food, otherwise by status. */
function arrivalEstimate(order: Order, routeMinutes: number | null = null): string {
  const elapsedMin = Math.floor(order.prepSecondsElapsed / 60);
  if (routeMinutes !== null && ['picked_up', 'en_route'].includes(order.status)) {
    const m = Math.max(1, Math.round(routeMinutes));
    return m <= 1 ? 'Arriving now' : `${m}–${m + 4} mins`;
  }
  if (routeMinutes !== null && order.status === 'ready' && order.driver) {
    const m = Math.max(3, Math.round(routeMinutes) + 3);
    return `${m}–${m + 5} mins`;
  }
  switch (order.status) {
    case 'pending':
      return 'Waiting for kitchen';
    case 'accepted':
    case 'preparing': {
      const low = Math.max(3, 15 - elapsedMin) + 12;
      return `${low}–${low + 10} mins`;
    }
    case 'ready':
      return '15–25 mins';
    case 'picked_up':
    case 'en_route':
      return '10–20 mins';
    case 'delivered':
      return 'Delivered';
    default:
      return '—';
  }
}

interface OrderTrackingViewProps {
  onBack: () => void;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({ onBack }) => {
  const { activeOrder, user, isDemo, cancelOrder, showNotice } = useApp();
  const [showInAppCall, setShowInAppCall] = useState<boolean>(false);
  const [busy, setBusy] = useState<'pay' | 'cancel' | null>(null);
  const [routeMinutes, setRouteMinutes] = useState<number | null>(null);

  if (!activeOrder) {
    return (
      <div className="flex-1 flex flex-col justify-between p-6 pb-safe-4 bg-[#FBFBFC]">
        <div className="flex items-center justify-between py-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 rounded-full apple-glass flex items-center justify-center text-black apple-press"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
          </button>
          <h1 className="text-base font-extrabold text-[#0B0B0C]">Live Order Status</h1>
          <div className="w-10" />
        </div>

        <div className="text-center space-y-2">
          <h3 className="text-sm font-bold text-[#0B0B0C]">No Active Deliveries</h3>
          <p className="text-xs text-[#6E6E73]">Your previous orders can be reviewed in the Orders tab.</p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="w-full bg-black text-white font-bold py-3.5 rounded-[16px] text-sm apple-press"
        >
          Return to Menu
        </button>
      </div>
    );
  }

  const steps = [
    {
      id: 'accepted',
      title: 'Order Confirmed',
      desc: 'Osu Ghost Kitchen received your ticket',
      isDone: activeOrder.status !== 'pending'
    },
    {
      id: 'preparing',
      title: 'Kitchen Cooking',
      desc: `Chef preparing fresh ingredients (${Math.floor(activeOrder.prepSecondsElapsed / 60)}m elapsed)`,
      isDone: ['preparing', 'ready', 'picked_up', 'en_route', 'delivered'].includes(activeOrder.status)
    },
    {
      id: 'ready',
      title: 'Packaged for Delivery',
      desc: 'Sealed in thermal delivery bag',
      isDone: ['ready', 'picked_up', 'en_route', 'delivered'].includes(activeOrder.status)
    },
    {
      id: 'picked_up',
      title: 'Rider on the Way',
      desc: activeOrder.driver
        ? `${activeOrder.driver.name} is heading to you`
        : 'A rider will be assigned when your food is ready',
      isDone: ['picked_up', 'en_route', 'delivered'].includes(activeOrder.status)
    },
    {
      id: 'delivered',
      title: 'Delivered',
      desc: 'Handover complete! Enjoy your meal',
      isDone: activeOrder.status === 'delivered'
    }
  ];

  const STATUS_LABEL: Record<string, string> = {
    pending: 'Waiting for the kitchen to confirm',
    accepted: 'Order confirmed',
    preparing: 'Being prepared',
    ready: 'Packed and ready for pickup',
    picked_up: 'Picked up by your rider',
    en_route: 'Rider on the way',
    delivered: 'Delivered',
    declined: isDemo ? 'Declined by the kitchen' : 'Order cancelled'
  };

  const awaitingPayment =
    !isDemo && activeOrder.paymentMethod !== 'cash' && activeOrder.paymentStatus !== 'paid' && activeOrder.status === 'pending';
  const canCancel = !isDemo && activeOrder.status === 'pending';
  const eta = arrivalEstimate(activeOrder, routeMinutes);
  const riderFirstName = activeOrder.driver?.name.split(' ')[0] || 'Rider';

  const payNow = async () => {
    setBusy('pay');
    try {
      await startOnlinePayment(activeOrder.id);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not open checkout.');
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    setBusy('cancel');
    try {
      await cancelOrder(activeOrder.id);
    } catch {
      // notice already shown
    } finally {
      setBusy(null);
    }
  };
  const currentStepIndex = steps.reduce((acc, st, i) => (st.isDone ? i : acc), -1);

  return (
    <div className="flex-1 flex flex-col bg-[#FBFBFC] overflow-hidden relative">
      {/* Frosted Apple Glass Top Header */}
      <div className="px-4 py-3 apple-glass border-b border-black/[0.04] flex items-center justify-between shrink-0 z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-black/[0.04] flex items-center justify-center text-black apple-press hover:bg-black/[0.08]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden />
        </button>
        <div className="text-center min-w-0">
          <div className="flex items-center justify-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" aria-hidden />
            <h1 className="text-sm font-extrabold text-[#0B0B0C] tracking-tight">
              Order #{activeOrder.orderNumber}
            </h1>
          </div>
          <p className="text-[11px] text-[#6E6E73] font-medium" role="status" aria-live="polite">
            {STATUS_LABEL[activeOrder.status] ?? activeOrder.status.replace(/_/g, ' ')}
          </p>
        </div>
        <div className="w-10" />
      </div>

      {/* Map: real OpenStreetMap in live mode, illustrated in the investor demo */}
      {!isDemo ? (
        <LiveTrackingMap order={activeOrder} onRouteMinutes={setRouteMinutes} className="h-56 sm:h-64 w-full shrink-0">
        {/* Floating ETA Glass Badge */}
        <div className="absolute bottom-3 right-3 z-[600] apple-glass rounded-2xl px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] flex items-center gap-2 border border-white/80">
          <Clock className="w-3.5 h-3.5 text-black" />
          <div>
            <span className="text-[11px] text-[#6E6E73] block leading-none font-medium">Estimated Arrival</span>
            <span className="text-sm font-black text-black leading-tight">{isDemo ? '18–22 mins' : eta}</span>
          </div>
        </div>
        </LiveTrackingMap>
      ) : (
      <div className="relative h-56 sm:h-64 w-full bg-[#E5E7EB] shrink-0 overflow-hidden" aria-hidden>
        {/* Stylized Accra Vector Map Grid */}
        <div className="absolute inset-0 bg-[#E8ECEF] opacity-90">
          <svg className="w-full h-full" viewBox="0 0 360 240" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="roadGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#D1D5DB" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#roadGrid)" />
            {/* Route Line from Osu Kitchen to Customer */}
            <path
              d="M 60 180 Q 180 80 320 60"
              fill="none"
              stroke="#0B0B0C"
              strokeWidth="4"
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
              className="animate-pulse"
            />
          </svg>
        </div>

        {/* Pin 1: Osu Kitchen */}
        <div className="absolute z-10 flex flex-col items-center -translate-x-1/2 -translate-y-full" style={{ left: '16.7%', top: '75%' }}>
          <div className="apple-glass px-2 py-0.5 rounded-full text-[9px] font-bold text-black shadow-xs mb-1">
            Kitchen (Osu)
          </div>
          <div className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center shadow-md">
            <ChefHat className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Pin 2: Moving Driver (Motorbike) */}
        {(isDemo || activeOrder.driver) && (
        <div className="absolute z-10 -translate-x-1/2 -translate-y-full" style={{ left: '51.4%', top: '41.7%' }}>
          <div className="flex flex-col items-center animate-bounce">
          <div className="bg-[#34C759] text-black px-2 py-0.5 rounded-full text-[9px] font-extrabold shadow-sm mb-1 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-black animate-pulse" />
            <span>{isDemo ? 'Kwame' : riderFirstName}</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center shadow-lg border-2 border-[#34C759]">
            <Bike className="w-4 h-4 text-[#34C759]" />
          </div>
          </div>
        </div>
        )}

        {/* Pin 3: Customer Dropoff */}
        <div className="absolute z-10 flex flex-col items-center -translate-x-1/2 -translate-y-full" style={{ left: '88.9%', top: '25%' }}>
          <div className="apple-glass px-2 py-0.5 rounded-full text-[9px] font-bold text-black shadow-xs mb-1">
            Dropoff
          </div>
          <div className="w-7 h-7 rounded-full bg-[#0B0B0C] text-white flex items-center justify-center shadow-md ring-4 ring-black/10">
            <MapPin className="w-3.5 h-3.5 text-[#34C759]" />
          </div>
        </div>

        {/* Floating ETA Glass Badge */}
        <div className="absolute bottom-3 right-3 z-20 apple-glass rounded-2xl px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] flex items-center gap-2 border border-white/80">
          <Clock className="w-3.5 h-3.5 text-black" />
          <div>
            <span className="text-[11px] text-[#6E6E73] block leading-none font-medium">Estimated Arrival</span>
            <span className="text-sm font-black text-black leading-tight">{isDemo ? '18–22 mins' : eta}</span>
          </div>
        </div>
      </div>
      )}

      {/* Scrollable Progress & Driver Card */}
      <div className="flex-1 scroll-area p-4 pb-safe-4 space-y-3.5 no-scrollbar">
        <p className="sr-only">Estimated arrival: {isDemo ? '18 to 22 minutes' : eta}.</p>

        {awaitingPayment && (
          <div role="status" className="rounded-[20px] bg-amber-50 border border-amber-200 p-4 space-y-3">
            <div>
              <p className="text-sm font-extrabold text-amber-900">Waiting for payment</p>
              <p className="text-xs text-amber-800 mt-0.5">
                The kitchen starts cooking as soon as your {activeOrder.paymentMethod === 'momo' ? 'Mobile Money' : 'card'} payment
                of GHS {activeOrder.total.toFixed(2)} goes through.
              </p>
            </div>
            <button
              type="button"
              onClick={payNow}
              disabled={busy !== null}
              className="w-full bg-black text-white font-bold py-3 rounded-[12px] text-sm disabled:opacity-50"
            >
              {busy === 'pay' ? 'Opening checkout…' : 'Pay now'}
            </button>
          </div>
        )}
        {activeOrder.refund && (
          <p role="status" className="rounded-[20px] bg-[#34C759]/10 border border-[#34C759]/30 p-4 text-sm font-semibold text-[#0B0B0C]">
            {activeOrder.refund.status === 'done'
              ? `GHS ${activeOrder.refund.amount.toFixed(2)} has been sent back to you.`
              : `GHS ${activeOrder.refund.amount.toFixed(2)} is being refunded to how you paid. This can take a few working days.`}
          </p>
        )}
        {/* Driver Card */}
        {activeOrder.driver && (
          <div className="apple-glass-card rounded-[22px] p-3.5 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <Avatar name={activeOrder.driver.name} src={activeOrder.driver.avatarUrl} className="w-12 h-12 border-2 border-white shadow-xs" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-extrabold text-[#0B0B0C]">{activeOrder.driver.name}</h2>
                  {isDemo && (
                    <span className="text-[11px] font-bold text-[#1F8A3B] bg-[#34C759]/10 px-1.5 py-0.5 rounded-full">
                      ★ {activeOrder.driver.rating}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#6E6E73]">
                  {activeOrder.driver.vehicle} • {activeOrder.driver.vehiclePlate}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isDemo ? (
                <button
                  type="button"
                  onClick={() => setShowInAppCall(true)}
                  aria-label={`Call ${activeOrder.driver.name}`}
                  className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center shadow-xs apple-press"
                >
                  <Phone className="w-4 h-4" aria-hidden />
                </button>
              ) : (
                <a
                  href={`tel:${activeOrder.driver.phone}`}
                  aria-label={`Call ${activeOrder.driver.name}`}
                  className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center shadow-xs apple-press"
                >
                  <Phone className="w-4 h-4" aria-hidden />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Timeline Steps */}
        <div className="apple-glass-card rounded-[22px] p-4 space-y-3">
          <h2 className="text-xs font-extrabold text-[#0B0B0C] uppercase tracking-wider">
            Live Timeline
          </h2>

          <ol className="space-y-4">
            {steps.map((step, idx) => (
              <li
                key={step.id}
                className="flex gap-3 relative"
                aria-current={idx === currentStepIndex ? 'step' : undefined}
              >
                <span className="sr-only">{step.isDone ? 'Completed: ' : 'Upcoming: '}</span>
                {idx < steps.length - 1 && (
                  <div
                    aria-hidden
                    className={`absolute left-3 top-6 bottom-[-16px] w-0.5 ${
                      step.isDone ? 'bg-black' : 'bg-black/[0.08]'
                    }`}
                  />
                )}

                <div
                  aria-hidden
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 transition-colors ${
                    step.isDone
                      ? 'bg-black text-white shadow-2xs'
                      : 'bg-black/[0.06] text-[#8E8E93]'
                  }`}
                >
                  {step.isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-[#8E8E93]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3
                    className={`text-[13px] font-bold ${
                      step.isDone ? 'text-[#0B0B0C]' : 'text-[#6E6E73]'
                    }`}
                  >
                    {step.title}
                  </h3>
                  <p className="text-xs text-[#6E6E73] mt-0.5 leading-snug">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Receipt */}
        <div className="apple-glass-card rounded-[22px] p-4 space-y-2 text-[13px]">
          <h2 className="text-xs font-extrabold text-[#0B0B0C] uppercase tracking-wider">Receipt</h2>
          {activeOrder.recipient && (
            <p className="text-[#545454]">
              For <strong className="text-black">{activeOrder.recipient.name}</strong> • the rider calls them
            </p>
          )}
          {activeOrder.business && (
            <p className="text-[#545454]">
              Billed to <strong className="text-black">{activeOrder.business.companyName}</strong>
              {activeOrder.business.tin ? ` • TIN ${activeOrder.business.tin}` : ''}
            </p>
          )}
          <div className="flex justify-between text-[#6E6E73]">
            <span>Items</span>
            <span className="font-semibold text-black">GHS {activeOrder.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-[#6E6E73]">
            <span>Delivery</span>
            <span className="font-semibold text-black">{activeOrder.deliveryFee === 0 ? 'FREE' : `GHS ${activeOrder.deliveryFee.toFixed(2)}`}</span>
          </div>
          {activeOrder.discount > 0 && (
            <div className="flex justify-between text-[#1F8A3B] font-semibold">
              <span>Promo{activeOrder.promoCode ? ` (${activeOrder.promoCode})` : ''}</span>
              <span>-GHS {activeOrder.discount.toFixed(2)}</span>
            </div>
          )}
          {!!activeOrder.walletApplied && (
            <div className="flex justify-between text-[#1F8A3B] font-semibold">
              <span>FreshBite Cash</span>
              <span>-GHS {activeOrder.walletApplied.toFixed(2)}</span>
            </div>
          )}
          <div className="border-t border-black/[0.06] pt-2 flex justify-between font-extrabold text-black text-[15px]">
            <span>{activeOrder.paymentMethod === 'cash' && activeOrder.total > 0 ? 'Pay the rider' : 'Total'}</span>
            <span>GHS {activeOrder.total.toFixed(2)}</span>
          </div>
        </div>

        {canCancel && (
          <button
            type="button"
            onClick={cancel}
            disabled={busy !== null}
            className="w-full py-3 text-sm font-semibold text-red-600 disabled:opacity-50"
          >
            {busy === 'cancel' ? 'Cancelling…' : 'Cancel order'}
          </button>
        )}
      </div>

      {/* In-App Encrypted Call Modal */}
      {showInAppCall && activeOrder.driver && (
        <InAppCallModal
          recipientName={activeOrder.driver.name}
          recipientPhone={activeOrder.driver.phone}
          recipientRole="Driver"
          avatarUrl={activeOrder.driver.avatarUrl}
          onClose={() => setShowInAppCall(false)}
        />
      )}
    </div>
  );
};
