import React from 'react';
import { useApp } from '../../context/AppContext';
import { Clock, ArrowRight, RotateCcw } from 'lucide-react';
import { Order } from '../../types';

interface OrdersHistoryScreenProps {
  onSelectOrder: (order: Order) => void;
}

export const OrdersHistoryScreen: React.FC<OrdersHistoryScreenProps> = ({ onSelectOrder }) => {
  const { orders, isDemo, authStatus, requestSignIn } = useApp();

  const STATUS_LABEL: Record<Order['status'], string> = {
    pending: 'Awaiting kitchen',
    accepted: 'Confirmed',
    preparing: 'Preparing',
    ready: 'Ready for pickup',
    picked_up: 'Picked up',
    en_route: 'On the way',
    delivered: 'Delivered',
    declined: isDemo ? 'Declined' : 'Cancelled'
  };

  const labelFor = (o: Order) =>
    !isDemo && o.status === 'pending' && o.paymentMethod !== 'cash' && o.paymentStatus !== 'paid'
      ? 'Awaiting payment'
      : STATUS_LABEL[o.status];

  const sorted = [...orders].sort(
    (a, b) => b.createdAt - a.createdAt
  );

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      <div className="p-4 border-b border-[#F0F0F0] bg-white">
        <h1 className="text-lg font-extrabold text-[#000000]">Your Orders</h1>
        <p className="text-xs text-[#545454]">Active deliveries & past orders from FreshBite</p>
      </div>

      <div className="flex-1 scroll-area p-4 no-scrollbar">
        {!isDemo && authStatus !== 'signedIn' ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm font-bold text-black">Sign in to see your orders</p>
            <p className="text-xs text-[#545454]">Use the phone number you order with.</p>
            <button
              type="button"
              onClick={requestSignIn}
              className="px-5 min-h-[44px] rounded-full bg-black text-white text-sm font-bold"
            >
              Sign in
            </button>
          </div>
        ) : sorted.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F6F6F6] flex items-center justify-center text-black">
              <RotateCcw className="w-5 h-5" aria-hidden />
            </div>
            <p className="text-sm font-bold text-black">No orders yet</p>
            <p className="text-xs text-[#6E6E73]">Your first FreshBite order will show up here.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {sorted.map((ord) => {
              const isActive = ord.status !== 'delivered' && ord.status !== 'declined';
              return (
                <li key={ord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectOrder(ord)}
                    className="w-full text-left p-3.5 rounded-[12px] bg-white border border-[#F0F0F0] hover:border-[#E0E0E0] active:bg-[#FAFAFA] cursor-pointer transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black" aria-hidden>
                          <Clock className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-sm font-bold text-[#000000]">#{ord.orderNumber}</span>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-[100px] whitespace-nowrap ${
                          isActive ? 'bg-[#000000] text-white' : 'bg-[#F6F6F6] text-[#545454]'
                        }`}
                      >
                        {labelFor(ord) ?? ord.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <p className="text-xs text-[#545454] line-clamp-1">
                      {ord.items.map((i) => `${i.quantity}× ${i.product.name}`).join(', ')}
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F0F0F0] text-xs">
                      <span className="text-sm font-extrabold text-[#000000]">GHS {ord.total.toFixed(2)}</span>
                      <span className="text-xs font-bold text-black flex items-center gap-1">
                        <span>{isActive ? 'Track order' : 'View details'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
