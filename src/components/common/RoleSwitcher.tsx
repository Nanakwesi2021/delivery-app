import React from 'react';
import { useApp } from '../../context/AppContext';
import { ShoppingBag, ChefHat, Bike, LayoutDashboard } from 'lucide-react';
import { Role } from '../../types';

export const RoleSwitcher: React.FC = () => {
  const { role, setRole, orders } = useApp();

  const newOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const inKitchenCount = orders.filter((o) => o.status === 'preparing' || o.status === 'accepted').length;
  const readyRiderCount = orders.filter((o) => o.status === 'ready' || o.status === 'picked_up' || o.status === 'en_route').length;

  const roles: { id: Role; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'customer',
      label: 'Customer App',
      icon: <ShoppingBag className="w-3.5 h-3.5" />
    },
    {
      id: 'vendor',
      label: 'Kitchen KDS',
      icon: <ChefHat className="w-3.5 h-3.5" />,
      badge: newOrdersCount > 0 ? newOrdersCount : inKitchenCount > 0 ? inKitchenCount : undefined
    },
    {
      id: 'driver',
      label: 'Driver App',
      icon: <Bike className="w-3.5 h-3.5" />,
      badge: readyRiderCount > 0 ? readyRiderCount : undefined
    },
    {
      id: 'admin',
      label: 'Admin Operations',
      icon: <LayoutDashboard className="w-3.5 h-3.5" />
    }
  ];

  return (
    <div className="w-full bg-[#000000] border-b border-[#222222] px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar shrink-0 z-30 select-none">
      <div className="flex items-center gap-1">
        <span className="text-[10px] uppercase font-black tracking-wider text-white px-2 py-0.5 bg-white/10 rounded-[4px]">
          FreshBite
        </span>
      </div>

      <div className="flex items-center gap-1">
        {roles.map((r) => {
          const isActive = role === r.id;
          return (
            <button
              key={r.id}
              onClick={() => setRole(r.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-[100px] text-xs font-semibold transition-all relative ${
                isActive
                  ? 'bg-white text-black shadow-xs font-bold'
                  : 'bg-[#1A1A1A] text-[#ABABAB] hover:text-white hover:bg-[#2A2A2A]'
              }`}
            >
              {r.icon}
              <span className="text-[11px]">{r.label}</span>
              {r.badge !== undefined && r.badge > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#06C167] text-black text-[9px] flex items-center justify-center font-black">
                  {r.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
