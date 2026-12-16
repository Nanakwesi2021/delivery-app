import React from 'react';
import { Compass, Search, ReceiptText, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export type CustomerTab = 'home' | 'search' | 'orders' | 'profile';

interface BottomNavProps {
  activeTab: CustomerTab;
  onChangeTab: (tab: CustomerTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const { cartCount, activeOrder, inboxUnread } = useApp();

  const tabs: { id: CustomerTab; label: string; icon: React.ReactNode; badge?: number | string }[] = [
    {
      id: 'home',
      label: 'Explore',
      icon: <Compass className={`w-5 h-5 transition-transform ${activeTab === 'home' ? 'scale-105' : ''}`} strokeWidth={activeTab === 'home' ? 2.5 : 1.8} />
    },
    {
      id: 'search',
      label: 'Search',
      icon: <Search className={`w-5 h-5 transition-transform ${activeTab === 'search' ? 'scale-105' : ''}`} strokeWidth={activeTab === 'search' ? 2.5 : 1.8} />
    },
    {
      id: 'orders',
      label: 'Orders',
      icon: <ReceiptText className={`w-5 h-5 transition-transform ${activeTab === 'orders' ? 'scale-105' : ''}`} strokeWidth={activeTab === 'orders' ? 2.5 : 1.8} />,
      badge: activeOrder && activeOrder.status !== 'delivered' ? '•' : undefined
    },
    {
      id: 'profile',
      label: 'Account',
      icon: <User className={`w-5 h-5 transition-transform ${activeTab === 'profile' ? 'scale-105' : ''}`} strokeWidth={activeTab === 'profile' ? 2.5 : 1.8} />,
      badge: inboxUnread > 0 ? inboxUnread : undefined
    }
  ];

  return (
    <nav
      aria-label="Main"
      className="px-4 pt-1 pb-safe-3 bg-transparent shrink-0 z-30 pointer-events-none select-none"
    >
      {/* Floating Apple Glass Dock */}
      <div className="apple-glass-dock rounded-full px-2 py-1.5 flex items-center justify-around shadow-[0_12px_36px_rgba(0,0,0,0.08)] border border-white/90 pointer-events-auto max-w-md mx-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                tab.badge === undefined
                  ? tab.label
                  : typeof tab.badge === 'number'
                    ? `${tab.label}, ${tab.badge} new message${tab.badge === 1 ? '' : 's'}`
                    : `${tab.label}, order in progress`
              }
              className={`flex-1 min-h-[48px] flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-all duration-200 relative apple-press ${
                isActive
                  ? 'text-[#0B0B0C] bg-black/[0.06]'
                  : 'text-[#6E6E73] hover:text-[#0B0B0C] hover:bg-black/[0.02]'
              }`}
            >
              <div className="relative" aria-hidden>
                {tab.icon}
                {typeof tab.badge === 'number' ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-[#34C759] text-black text-[10px] font-black rounded-full ring-2 ring-white flex items-center justify-center">
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </span>
                ) : tab.badge ? (
                  <span className="absolute -top-1 -right-1.5 w-2 h-2 bg-[#34C759] rounded-full ring-2 ring-white animate-pulse" />
                ) : null}
              </div>
              <span
                aria-hidden
                className={`text-[11px] tracking-tight mt-1 leading-none ${
                  isActive ? 'font-black text-[#0B0B0C]' : 'font-semibold text-[#6E6E73]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
