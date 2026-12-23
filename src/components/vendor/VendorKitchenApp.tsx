import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ChefHat, Flame, Bell, CheckSquare, Square, Check, X, Clock, Volume2, AlertCircle } from 'lucide-react';
import { Order } from '../../types';
import { playChime } from '../../utils/chime';
import { SignOutButton } from '../common/SignOutButton';
import { ChefProfileModal } from './ChefProfileModal';

/** Allergies and requests. Shown on the ticket at every step, not only when it arrives. */
const TicketNotes: React.FC<{ order: Order }> = ({ order }) => {
  if (!order.specialInstructions) return null;
  const allergy = /allerg|diet/i.test(order.specialInstructions);
  return (
    <div
      role="note"
      className={`p-3 rounded-[12px] text-[13px] font-semibold flex gap-2 ${
        allergy ? 'bg-red-50 border-2 border-red-500 text-red-900' : 'bg-amber-50 border border-amber-300 text-amber-950'
      }`}
    >
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
      <span className="break-words min-w-0">{order.specialInstructions}</span>
    </div>
  );
};

export const VendorKitchenApp: React.FC = () => {
  const {
    orders,
    updateOrderStatus,
    toggleItemPrepChecklist,
    isKitchenOnline,
    setIsKitchenOnline,
    kitchenNewOrderAlert,
    dismissKitchenAlert,
    chefProfile,
    isDemo
  } = useApp();

  const [activeTab, setActiveTab] = useState<'new' | 'preparing' | 'ready'>(isDemo ? 'preparing' : 'new');
  const [showChefProfile, setShowChefProfile] = useState<boolean>(false);

  const newOrders = orders.filter((o) => o.status === 'pending');
  const preparingOrders = orders.filter((o) => o.status === 'preparing' || o.status === 'accepted');
  const readyOrders = orders.filter((o) => o.status === 'ready' || o.status === 'picked_up');

  // Keep ringing until somebody accepts: a missed ticket is a hungry customer.
  const waiting = newOrders.length;
  useEffect(() => {
    if (isDemo || !waiting || !chefProfile.soundAlertsEnabled) return;
    playChime();
    const t = setInterval(playChime, 15_000);
    return () => clearInterval(t);
  }, [isDemo, waiting, chefProfile.soundAlertsEnabled]);

  const prepTimes = orders.filter((o) => o.acceptedAt && o.readyAt).map((o) => (o.readyAt! - o.acceptedAt!) / 60000);
  const averagePrep = isDemo ? '14.5 mins' : prepTimes.length ? `${(prepTimes.reduce((a, b) => a + b, 0) / prepTimes.length).toFixed(0)} min` : '—';

  const cancelTicket = (order: Order) => {
    if (window.confirm(`Cancel order ${order.orderNumber}? The customer is told straight away${order.paymentStatus === 'paid' ? ' and operations refund them' : ''}.`)) {
      updateOrderStatus(order.id, 'declined');
    }
  };

  const formatPrepTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimerColorClass = (seconds: number) => {
    if (seconds < 480) return 'text-[#34C759] bg-[#34C759]/10 border-[#34C759]/30';
    if (seconds < 720) return 'text-amber-500 bg-amber-500/10 border-amber-500/30';
    return 'text-red-500 bg-red-500/10 border-red-500/30 animate-pulse';
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F4F6] overflow-hidden select-none font-sans">
      {/* Kitchen Top Bar (iPad Glass) */}
      <div className="apple-glass px-4 sm:px-5 py-3 sm:py-3.5 border-b border-black/[0.05] flex items-center justify-between gap-3 shrink-0 z-10 shadow-xs">
        <button
          type="button"
          onClick={() => setShowChefProfile(true)}
          aria-label={`${chefProfile.name}, open chef profile`}
          className="flex items-center gap-3 text-left hover:opacity-80 transition-opacity apple-press min-w-0"
        >
          <div className="w-10 h-10 rounded-[14px] bg-black text-white flex items-center justify-center shadow-xs shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-extrabold text-[#0B0B0C] tracking-tight whitespace-nowrap truncate">{chefProfile.name}</h1>
              <span className="hidden sm:inline text-[10px] font-bold bg-black/[0.05] text-[#6E6E73] px-2 py-0.5 rounded-full whitespace-nowrap">
                Head Chef
              </span>
            </div>
            <p className="text-[11px] text-[#6E6E73] truncate">{chefProfile.branch}</p>
          </div>
        </button>

        {/* Online / Offline Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={isKitchenOnline}
            onClick={() => setIsKitchenOnline(!isKitchenOnline)}
            className={`flex items-center gap-2 px-3.5 min-h-[40px] whitespace-nowrap rounded-full text-xs font-bold transition-all apple-press ${
              isKitchenOnline
                ? 'bg-black text-white shadow-xs'
                : 'bg-black/[0.06] text-[#8E8E93]'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full ${
                isKitchenOnline ? 'bg-[#34C759] animate-pulse' : 'bg-[#8E8E93]'
              }`}
            />
            <span className="sm:hidden">{isKitchenOnline ? 'Open' : 'Paused'}</span>
            <span className="hidden sm:inline">{isKitchenOnline ? 'Kitchen Accepting Orders' : 'Kitchen Paused'}</span>
          </button>
          <SignOutButton className="w-10 h-10 rounded-full bg-black/[0.05] text-black" />
        </div>
      </div>

      {/* Audio & Alert Banner for Incoming Orders */}
      {kitchenNewOrderAlert && (
        <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between animate-fadeIn z-20 shadow-md">
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <div className="w-2.5 h-2.5 rounded-full bg-[#34C759] animate-ping" />
            <Bell className="w-4 h-4 text-[#34C759]" />
            <span>New Customer Order Arrived!</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setActiveTab('new');
                dismissKitchenAlert();
              }}
              className="bg-white text-black px-3 py-1 rounded-[10px] text-xs font-black apple-press"
            >
              View Ticket
            </button>
            <button
              type="button"
              onClick={dismissKitchenAlert}
              aria-label="Dismiss alert"
              className="text-white/60 hover:text-white w-9 h-9 flex items-center justify-center"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>
        </div>
      )}

      {/* iPad Style Segmented Control Header */}
      <div className="px-4 sm:px-5 py-3 bg-transparent flex items-center justify-between border-b border-black/[0.04] shrink-0">
        <div className="apple-glass rounded-[16px] p-1 flex items-center gap-1 border border-black/[0.05] shadow-2xs">
          {[
            { id: 'new', label: 'New Orders', count: newOrders.length },
            { id: 'preparing', label: 'In Prep', count: preparingOrders.length },
            { id: 'ready', label: 'Ready for Pickup', count: readyOrders.length }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-1.5 rounded-[12px] text-xs font-bold transition-all apple-press flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-black text-white shadow-xs'
                  : 'text-[#6E6E73] hover:text-black hover:bg-black/[0.02]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-black/[0.06] text-black'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="text-[11px] text-[#6E6E73] font-medium hidden sm:block">
          Average prep time: <strong>{averagePrep}</strong>
        </div>
      </div>

      {/* Scrollable Order Tickets Canvas */}
      <div className="flex-1 overflow-y-auto p-5 no-scrollbar">
        {/* NEW ORDERS TAB */}
        {activeTab === 'new' && (
          <div className="space-y-4">
            {newOrders.map((order) => (
              <div
                key={order.id}
                className="apple-glass-card rounded-[24px] p-5 space-y-4 border border-black/[0.06] shadow-sm animate-fadeIn"
              >
                <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
                  <div>
                    <span className="text-base font-black text-[#0B0B0C] tracking-tight">
                      Order #{order.orderNumber}
                    </span>
                    <p className="text-xs text-[#6E6E73]">{order.customerName} • {order.deliveryAddress.street}</p>
                  </div>
                  <span className="bg-[#34C759]/15 text-black px-3 py-1 rounded-full text-xs font-bold border border-[#34C759]/30">
                    {order.paymentMethod === 'cash'
                      ? `Cash on delivery · GHS ${order.total.toFixed(2)}`
                      : `Paid · ${order.paymentMethod === 'momo' ? 'MoMo' : 'Card'}`}
                  </span>
                </div>

                <div className="space-y-2">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs font-semibold text-[#0B0B0C]">
                      <span>{item.quantity}x {item.product.name} ({item.selectedSize.name})</span>
                      <span className="text-[#6E6E73]">
                        {item.selectedAddons.map((a) => a.name).join(', ') || 'No addons'}
                      </span>
                    </div>
                  ))}
                </div>

                <TicketNotes order={order} />

                <div className="flex gap-2 pt-2">
                  {!isDemo && (
                    <button
                      type="button"
                      onClick={() => cancelTicket(order)}
                      className="shrink-0 px-4 rounded-[16px] bg-red-50 text-red-700 text-xs font-bold apple-press"
                    >
                      Can't make it
                    </button>
                  )}
                  <button
                    onClick={() => updateOrderStatus(order.id, 'preparing')}
                    className="w-full bg-black text-white font-extrabold py-3.5 rounded-[16px] text-xs shadow-md apple-press hover:bg-neutral-800"
                  >
                    Accept & Start Cooking
                  </button>
                </div>
              </div>
            ))}

            {newOrders.length === 0 && (
              <div className="py-16 text-center text-[#8E8E93] space-y-2">
                <p className="text-sm font-semibold">No new tickets waiting.</p>
              </div>
            )}
          </div>
        )}

        {/* PREPARING TAB (KITCHEN PREP TICKETS) */}
        {activeTab === 'preparing' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {preparingOrders.map((order) => {
              const allChecked =
                order.itemPrepList.length > 0 && order.itemPrepList.every((i) => i.isCompleted);

              return (
                <div
                  key={order.id}
                  className="apple-glass-card rounded-[24px] p-5 flex flex-col justify-between space-y-4 border border-black/[0.06] shadow-sm animate-fadeIn"
                >
                  <div className="space-y-3">
                    {/* Header with Ticking Timer */}
                    <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-[#0B0B0C] tracking-tight">
                            #{order.orderNumber}
                          </span>
                          <span className="text-[10px] font-bold bg-black/[0.05] px-2 py-0.5 rounded-full text-[#6E6E73]">
                            {order.items.reduce((s, i) => s + i.quantity, 0)} Items
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6E73]">{order.customerName}</p>
                      </div>

                      {/* Live Ticking Timer Pill */}
                      <div
                        className={`px-3 py-1 rounded-full text-xs font-mono font-black border flex items-center gap-1.5 ${getTimerColorClass(
                          order.prepSecondsElapsed
                        )}`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatPrepTime(order.prepSecondsElapsed)}</span>
                      </div>
                    </div>

                    <TicketNotes order={order} />

                    {/* Interactive Item Prep Checklist */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-extrabold text-[#6E6E73] uppercase tracking-wider block">
                        Station Checklist
                      </span>

                      {order.itemPrepList.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => toggleItemPrepChecklist(order.id, idx)}
                          className={`p-3 rounded-[14px] border flex items-center justify-between cursor-pointer transition-all apple-press ${
                            item.isCompleted
                              ? 'bg-black/[0.03] border-transparent text-[#8E8E93] line-through'
                              : 'bg-white border-black/[0.06] text-[#0B0B0C] shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 ${
                                item.isCompleted ? 'bg-black border-black text-white' : 'border-black/20 bg-white'
                              }`}
                            >
                              {item.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">
                                {item.quantity}x {item.name} ({item.size})
                              </p>
                              {item.addons.length > 0 && (
                                <p className="text-[10px] opacity-75">{item.addons.join(', ')}</p>
                              )}
                              {order.items[idx]?.specialInstructions && (
                                <p className="text-xs font-bold text-red-700">{order.items[idx].specialInstructions}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mark Ready CTA */}
                  <button
                    onClick={() => updateOrderStatus(order.id, 'ready')}
                    className={`w-full font-black py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-md apple-press transition-all ${
                      allChecked
                        ? 'bg-[#34C759] text-black shadow-[0_8px_25px_rgba(52,199,89,0.35)]'
                        : 'bg-black text-white hover:bg-neutral-800'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {allChecked ? 'All Prepped • Mark Ready for Driver' : 'Mark Ready for Pickup'}
                    </span>
                  </button>
                  {!isDemo && (
                    <button type="button" onClick={() => cancelTicket(order)} className="w-full text-xs font-bold text-red-700 min-h-[36px]">
                      Can't make this order
                    </button>
                  )}
                </div>
              );
            })}

            {preparingOrders.length === 0 && (
              <div className="col-span-2 py-16 text-center text-[#8E8E93] space-y-2">
                <p className="text-sm font-semibold">No active cooking tickets.</p>
              </div>
            )}
          </div>
        )}

        {/* READY ORDERS TAB */}
        {activeTab === 'ready' && (
          <div className="space-y-3">
            {readyOrders.map((order) => (
              <div
                key={order.id}
                className="apple-glass-card rounded-[22px] p-4 flex items-center justify-between border border-black/[0.06] shadow-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-[#0B0B0C]">#{order.orderNumber}</span>
                    <span className="text-[10px] font-bold bg-[#34C759]/15 text-black px-2 py-0.5 rounded-full">
                      {order.status === 'picked_up' ? 'Picked up' : order.driver && !isDemo ? `${order.driver.name} is collecting` : 'Finding a rider'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6E6E73] mt-0.5">{order.customerName} • {order.deliveryAddress.street}</p>
                  {order.status !== 'picked_up' && <div className="mt-2"><TicketNotes order={order} /></div>}
                </div>

                <div className="text-right shrink-0 pl-3">
                  <span className="text-xs font-bold text-black font-mono">
                    GHS {order.total.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}

            {readyOrders.length === 0 && (
              <div className="py-16 text-center text-[#8E8E93] space-y-2">
                <p className="text-sm font-semibold">No packaged orders on the pickup shelf.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chef Profile Modal */}
      {showChefProfile && (
        <ChefProfileModal onClose={() => setShowChefProfile(false)} />
      )}
    </div>
  );
};
