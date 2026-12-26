import React from 'react';
import { useT } from '../../i18n';
import { TabArt } from './Art';
import { AvatarArt } from './account/AvatarArt';
import { useApp } from '../../context/AppContext';

export type CustomerTab = 'home' | 'search' | 'orders' | 'support' | 'profile';

interface BottomNavProps {
  activeTab: CustomerTab;
  onChangeTab: (tab: CustomerTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const { activeOrder, inboxUnread, customerProfile, isDemo, authStatus } = useApp();
  const t = useT();
  const signedIn = isDemo || authStatus === 'signedIn';

  const inProgress = !!activeOrder && !['delivered', 'declined'].includes(activeOrder.status);
  const tabs: { id: CustomerTab; label: string; badge?: number | string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'search', label: 'Search' },
    { id: 'orders', label: 'Orders', badge: inProgress ? '•' : undefined },
    { id: 'support', label: 'Support' },
    { id: 'profile', label: 'Profile', badge: inboxUnread > 0 ? inboxUnread : undefined }
  ];

  return (
    <nav
      aria-label="Main"
      className="px-4 pt-1 pb-safe-3 bg-transparent shrink-0 z-30 pointer-events-none select-none"
    >
      <div className="rounded-full bg-white px-3 py-1.5 flex items-center justify-around shadow-[0_6px_24px_rgba(0,0,0,0.14)] pointer-events-auto max-w-md mx-auto">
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
                  ? t(tab.label)
                  : typeof tab.badge === 'number'
                    ? `${t(tab.label)}, ${tab.badge} new message${tab.badge === 1 ? '' : 's'}`
                    : `${t(tab.label)}, order in progress`
              }
              className={`flex-1 min-h-[48px] flex flex-col items-center justify-center py-1.5 px-1 rounded-full relative apple-press ${isActive ? 'text-black' : 'text-[#6E6E73]'}`}
            >
              <div className="relative" aria-hidden>
                {isActive && (
                  <svg viewBox="0 0 48 48" className="absolute left-1/2 top-1/2 w-[52px] h-[52px] max-w-none -translate-x-1/2 -translate-y-1/2" aria-hidden>
                    <path d="M24 0l6 15 16-4-10 13 10 13-16-4-6 15-6-15-16 4 10-13L2 11l16 4z" fill="#DDF3E7" />
                  </svg>
                )}
                {tab.id === 'profile' ? (
                  <AvatarArt id={signedIn ? customerProfile.avatar : undefined} className="relative w-7 h-7 rounded-full" />
                ) : (
                  <TabArt id={tab.id} className={`relative w-7 h-7 ${isActive ? '' : 'grayscale opacity-75'}`} />
                )}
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
                className={`relative text-[12px] mt-1.5 leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}
              >
                {t(tab.label)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
