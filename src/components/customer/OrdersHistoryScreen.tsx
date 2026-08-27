import React from 'react';
import { useApp } from '../../context/AppContext';
import { Clock, ArrowRight, RotateCcw } from 'lucide-react';
import { Order } from '../../types';

interface OrdersHistoryScreenProps {
  onSelectOrder: (order: Order) => void;
}

export const OrdersHistoryScreen: React.FC<OrdersHistoryScreenProps> = ({ onSelectOrder }) => {
  const { orders } = useApp();

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden select-none">
      <div className="p-4 border-b border-[#F0F0F0] bg-white">
        <h1 className="text-base font-extrabold text-[#000000]">Your Orders</h1>
        <p className="text-xs text-[#545454]">Active deliveries & past orders from FreshBite</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
        {orders.map((ord) => (
          <div
            key={ord.id}
            onClick={() => onSelectOrder(ord)}
            className="p-3.5 rounded-[12px] bg-white border border-[#F0F0F0] hover:border-[#E0E0E0] cursor-pointer transition-all space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-bold text-[#000000]">#{ord.orderNumber}</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-[100px] uppercase ${
                  ord.status === 'delivered'
                    ? 'bg-[#F6F6F6] text-[#545454]'
                    : 'bg-[#000000] text-white'
                }`}
              >
                {ord.status.replace('_', ' ')}
              </span>
            </div>

            <p className="text-xs text-[#545454] line-clamp-1">
              {ord.items.map((i) => `${i.quantity}x ${i.product.name}`).join(', ')}
            </p>

            <div className="flex items-center justify-between pt-1 border-t border-[#F0F0F0] text-xs">
              <span className="font-extrabold text-[#000000]">GHS {ord.total.toFixed(2)}</span>
              <span className="text-[11px] font-bold text-black flex items-center gap-1">
                <span>View Status</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
