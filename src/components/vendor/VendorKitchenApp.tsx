import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ChefHat, Flame, Bell, CheckSquare, Square, Check, X, Clock, Volume2, AlertCircle } from 'lucide-react';
import { Order } from '../../types';
import { playChime } from '../../utils/chime';
import { TileArt } from '../customer/Art';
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
    if (seconds < 480) return 'text-[#0B7A4B] bg-[#34C759]/10 border-[#34C759]/30';
    if (seconds < 720) return 'text-amber-500 bg-amber-500/10 border-amber-500/30';
    return 'text-red-500 bg-red-500/10 border-red-500/30 animate-pulse';
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F7F5] overflow-hidden select-none">
      {/* Kitchen Top Bar (iPad Glass) */}
      <div className="bg-white px-4 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-3 shrink-0 z-10 shadow-xs">
        <button
          type="button"
          onClick={() => setShowChefProfile(true)}
          aria-label={`${chefProfile.name}, open chef profile`}
          className="flex items-center gap-3 text-left hover:opacity-80 transition-opacity apple-press min-w-0"
        >
          <div className="w-10 h-10 rounded-[14px] bg-forest text-white flex items-center justify-center shadow-xs shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[18px] font-semibold text-[#0B0B0C] tracking-tight whitespace-nowrap truncate">{chefProfile.name}</h1>
              <span className="hidden sm:inline text-[12px] font-bold bg-black/[0.05] text-[#6E6E73] px-2 py-0.5 rounded-full whitespace-nowrap">
                Head Chef
              </span>
            </div>
            <p className="text-[13px] text-[#6E6E73] truncate">{chefProfile.branch}</p>
          </div>
        </button>

        {/* Online / Offline Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={isKitchenOnline}
            onClick={() => setIsKitchenOnline(!isKitchenOnline)}
            className={`flex items-center gap-2 px-3.5 min-h-[40px] whitespace-nowrap rounded-full text-[14px] font-bold transition-all apple-press ${
              isKitchenOnline
                ? 'bg-forest text-white shadow-xs'
                : 'bg-black/[0.06] text-[#6E6E73]'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full ${
                isKitchenOnline ? 'bg-[#34C759] animate-pulse' : 'bg-[#8E8E93]'
              }`}
            />
            <span className="sm:hidden">{isKitchenOnline ? 'Open' : 'Paused'}</span>
            <span className="hidden sm:inline">{isKitchenOnline ? 'Kitchen open' : 'Kitchen paused'}</span>
          </button>
          <SignOutButton className="w-10 h-10 rounded-full bg-black/[0.05] text-black" />
        </div>
      </div>

      {/* Audio & Alert Banner for Incoming Orders */}
      {kitchenNewOrderAlert && (
        <div className="bg-sun text-black px-4 py-2.5 flex items-center justify-between animate-fadeIn z-20">
          <div className="flex items-center gap-2.5 text-[14px] font-bold">
            <Bell className="w-5 h-5" aria-hidden />
            <span>A new order just came in</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setActiveTab('new');
                dismissKitchenAlert();
              }}
              className="bg-forest text-white px-4 min-h-[40px] rounded-full text-[14px] font-semibold apple-press"
            >
              View Ticket
            </button>
            <button
              type="button"
              onClick={dismissKitchenAlert}
              aria-label="Dismiss alert"
              className="text-black w-10 h-10 flex items-center justify-center"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>
        </div>
      )}

      {/* iPad Style Segmented Control Header */}
      <div className="px-4 sm:px-5 py-3 bg-transparent flex items-center justify-between border-b border-black/[0.04] shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'new', label: 'New orders', count: newOrders.length },
            { id: 'preparing', label: 'Cooking', count: preparingOrders.length },
            { id: 'ready', label: 'Ready', count: readyOrders.length }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 sm:px-4 min-h-[44px] rounded-full text-[14px] sm:text-[15px] font-medium whitespace-nowrap transition-colors apple-press flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-forest text-white shadow-xs'
                  : 'bg-white text-black'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[13px] min-w-[22px] px-1.5 py-0.5 text-center rounded-full ${
                  activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-black/[0.06] text-black'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="text-[13px] text-[#6E6E73] font-medium hidden sm:block">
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
                className="bg-white rounded-[20px] p-5 space-y-4 animate-fadeIn"
              >
                <div className="flex items-center justify-between gap-3 border-b border-black/[0.05] pb-3">
                  <div>
                    <span className="text-[19px] font-semibold text-black whitespace-nowrap tracking-tight">
                      Order #{order.orderNumber}
                    </span>
                    <p className="text-[14px] text-[#6E6E73]">{order.customerName} • {order.deliveryAddress.street}</p>
                  </div>
                  <span className="shrink-0 bg-[#34C759]/15 text-black px-3 py-1 rounded-full text-[13px] font-bold border border-[#34C759]/30">
                    {order.paymentMethod === 'cash'
                      ? `Cash on delivery · GHS ${order.total.toFixed(2)}`
                      : `Paid · ${order.paymentMethod === 'momo' ? 'MoMo' : 'Card'}`}
                  </span>
                </div>

                <div className="space-y-2">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[16px] font-medium text-black">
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
                      className="shrink-0 px-4 rounded-[16px] bg-red-50 text-red-700 text-[14px] font-bold apple-press"
                    >
                      Can't make it
                    </button>
                  )}
                  <button
                    onClick={() => updateOrderStatus(order.id, 'preparing')}
                    className="w-full min-h-[54px] bg-forest text-white font-semibold rounded-[16px] text-[16px] apple-press hover:bg-[#0F6047]"
                  >
                    Accept and start cooking
                  </button>
                </div>
              </div>
            ))}

            {newOrders.length === 0 && (
              <div className="py-16 flex flex-col items-center text-center text-[#6E6E73] gap-3">
                <TileArt kind="food" className="h-20" />
                <p className="text-[16px] font-medium">No new tickets waiting.</p>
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
                  className="bg-white rounded-[20px] p-5 flex flex-col justify-between space-y-4 animate-fadeIn"
                >
                  <div className="space-y-3">
                    {/* Header with Ticking Timer */}
                    <div className="flex items-center justify-between gap-3 border-b border-black/[0.05] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[19px] font-semibold text-black whitespace-nowrap tracking-tight">
                            #{order.orderNumber}
                          </span>
                          <span className="text-[12px] font-bold bg-black/[0.05] px-2 py-0.5 rounded-full text-[#6E6E73]">
                            {order.items.reduce((s, i) => s + i.quantity, 0)} Items
                          </span>
                        </div>
                        <p className="text-[14px] text-[#6E6E73]">{order.customerName}</p>
                      </div>

                      {/* Live Ticking Timer Pill */}
                      <div
                        className={`px-3 py-1 rounded-full text-[14px] font-semibold border flex items-center gap-1.5 ${getTimerColorClass(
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
                      <span className="text-[12px] font-semibold text-[#6E6E73] block">
                        To prepare
                      </span>

                      {order.itemPrepList.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => toggleItemPrepChecklist(order.id, idx)}
                          role="checkbox"
                          aria-checked={item.isCompleted}
                          aria-label={`${item.quantity} ${item.name}, ${item.size}`}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key !== ' ' && e.key !== 'Enter') return;
                            e.preventDefault();
                            toggleItemPrepChecklist(order.id, idx);
                          }}
                          className={`p-3 rounded-[14px] border flex items-center justify-between cursor-pointer transition-all apple-press ${
                            item.isCompleted
                              ? 'bg-[#E3F4EB] border-transparent text-[#3A3A3C] line-through'
                              : 'bg-[#FFF8E6] border-transparent text-black'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 ${
                                item.isCompleted ? 'bg-forest border-forest text-white' : 'border-black/20 bg-white'
                              }`}
                            >
                              {item.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[16px] font-semibold">
                                {item.quantity}x {item.name} ({item.size})
                              </p>
                              {item.addons.length > 0 && (
                                <p className="text-[12px] opacity-75">{item.addons.join(', ')}</p>
                              )}
                              {order.items[idx]?.specialInstructions && (
                                <p className="text-[14px] font-bold text-red-700">{order.items[idx].specialInstructions}</p>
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
                    className={`w-full min-h-[54px] font-semibold rounded-[16px] text-[16px] flex items-center justify-center gap-2 apple-press transition-all ${
                      allChecked
                        ? 'bg-sun text-black'
                        : 'bg-forest text-white hover:bg-[#0F6047]'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {allChecked ? 'All done, ready for the rider' : 'Mark ready for pickup'}
                    </span>
                  </button>
                  {!isDemo && (
                    <button type="button" onClick={() => cancelTicket(order)} className="w-full text-[14px] font-bold text-red-700 min-h-[36px]">
                      Can't make this order
                    </button>
                  )}
                </div>
              );
            })}

            {preparingOrders.length === 0 && (
              <div className="col-span-2 py-16 flex flex-col items-center text-center text-[#6E6E73] gap-3">
                <TileArt kind="food" className="h-20" />
                <p className="text-[16px] font-medium">No active cooking tickets.</p>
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
                className="bg-white rounded-[20px] p-4 flex items-center justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[18px] font-semibold text-black whitespace-nowrap">#{order.orderNumber}</span>
                    <span className="text-[12px] font-bold bg-[#34C759]/15 text-black px-2 py-0.5 rounded-full">
                      {order.status === 'picked_up' ? 'Picked up' : order.driver && !isDemo ? `${order.driver.name} is collecting` : 'Finding a rider'}
                    </span>
                  </div>
                  <p className="text-[14px] text-[#6E6E73] mt-0.5">{order.customerName} • {order.deliveryAddress.street}</p>
                  {order.status !== 'picked_up' && <div className="mt-2"><TicketNotes order={order} /></div>}
                </div>

                <div className="text-right shrink-0 pl-3">
                  <span className="text-[14px] font-bold text-black">
                    GHS {order.total.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}

            {readyOrders.length === 0 && (
              <div className="py-16 flex flex-col items-center text-center text-[#6E6E73] gap-3">
                <TileArt kind="food" className="h-20" />
                <p className="text-[16px] font-medium">No packaged orders on the pickup shelf.</p>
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
