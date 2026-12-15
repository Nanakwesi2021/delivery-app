import React, { useState, useEffect } from 'react';
import { Wifi, Battery, Signal, Maximize2, Smartphone, Tablet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useIsCompactDevice } from '../../hooks/useMediaQuery';

interface DeviceFrameProps {
  children: React.ReactNode;
}

const ROLE_SURFACE: Record<string, string> = {
  customer: 'bg-[#FBFBFC]',
  driver: 'bg-black',
  vendor: 'bg-[#F4F4F6]',
  admin: 'bg-[#F6F6F6]'
};

export const DeviceFrame: React.FC<DeviceFrameProps> = ({ children }) => {
  const { isDeviceFrame, setIsDeviceFrame, role } = useApp();
  const isCompact = useIsCompactDevice();
  const showFrame = isDeviceFrame && !isCompact && role !== 'admin';
  const [time, setTime] = useState<string>('9:41');

  useEffect(() => {
    if (!showFrame) return;
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, [showFrame]);

  // FULL-BLEED: real phones, installed PWA, native shell, admin, or "Full Screen" on desktop.
  // The container is locked to the dynamic viewport height so headers, bottom nav and sticky
  // checkout bars stay pinned while only the content area scrolls.
  if (!showFrame) {
    const isPhoneStyleApp = role === 'customer' || role === 'driver';
    return (
      <div className={`app-viewport w-full flex justify-center ${isPhoneStyleApp && !isCompact ? 'bg-[#0D0D0E]' : ROLE_SURFACE[role]}`}>
        <div
          className={`relative w-full h-full flex flex-col overflow-hidden safe-top safe-x ${ROLE_SURFACE[role]} ${
            isPhoneStyleApp && !isCompact ? 'max-w-[560px] shadow-2xl' : ''
          }`}
        >
          {children}
        </div>
      </div>
    );
  }

  const switchToFullScreen = (
    <button
      type="button"
      onClick={() => setIsDeviceFrame(false)}
      className="flex items-center gap-1 hover:text-white transition-colors apple-press"
    >
      <Maximize2 className="w-3.5 h-3.5" aria-hidden />
      <span>Full Screen</span>
    </button>
  );

  // KITCHEN APP: iPad frame (desktop showcase only)
  if (role === 'vendor') {
    return (
      <div className="app-viewport bg-radial from-[#1C1C1E] via-[#121214] to-[#0A0A0B] flex flex-col items-center justify-center p-6">
        <div className="mb-3.5 flex items-center gap-3 apple-glass-dark px-4 py-1.5 rounded-full text-xs text-[#A1A1A6] shadow-xl">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Tablet className="w-3.5 h-3.5 text-[#34C759]" aria-hidden />
            <span>iPad KDS Display</span>
          </div>
          <span className="text-white/20" aria-hidden>|</span>
          {switchToFullScreen}
        </div>

        <div className="relative w-full max-w-[880px] h-[640px] max-h-[88vh] bg-[#161618] rounded-[40px] p-3.5 shadow-[0_25px_70px_rgba(0,0,0,0.65)] border border-white/10 flex flex-col overflow-hidden ring-1 ring-white/5">
          <div className="relative w-full h-full bg-[#F4F4F6] rounded-[28px] overflow-hidden flex flex-col">
            {children}
          </div>
        </div>
      </div>
    );
  }

  const isDriver = role === 'driver';

  // CUSTOMER / DRIVER: iPhone frame (desktop showcase only)
  return (
    <div
      className={`app-viewport bg-radial flex flex-col items-center justify-center p-6 ${
        isDriver ? 'from-[#1A1A1C] via-[#0E0E10] to-[#050506]' : 'from-[#222226] via-[#121214] to-[#070708]'
      }`}
    >
      <div className="mb-3.5 flex items-center gap-3 apple-glass-dark px-4 py-1.5 rounded-full text-xs text-[#A1A1A6] shadow-xl">
        <div className="flex items-center gap-1.5 font-semibold text-white">
          <Smartphone className={`w-3.5 h-3.5 ${isDriver ? 'text-[#34C759]' : 'text-white'}`} aria-hidden />
          <span>{isDriver ? 'iPhone Driver Outdoor Mode' : 'FreshBite iOS App'}</span>
        </div>
        <span className="text-white/20" aria-hidden>|</span>
        {switchToFullScreen}
      </div>

      <div
        className={`relative w-full max-w-[393px] h-[852px] max-h-[calc(100dvh-5rem)] rounded-[54px] p-3 flex flex-col overflow-hidden ring-1 ring-white/10 ${
          isDriver
            ? 'bg-[#1C1C1E] shadow-[0_30px_90px_rgba(0,0,0,0.75)] border border-white/15'
            : 'bg-[#222224] shadow-[0_30px_90px_rgba(0,0,0,0.7)] border border-white/20'
        }`}
      >
        <div className={`relative w-full h-full rounded-[44px] overflow-hidden flex flex-col ${isDriver ? 'bg-black' : 'bg-white'}`}>
          {/* Mock status bar & Dynamic Island (decorative) */}
          <div
            aria-hidden
            className={`h-11 w-full px-7 flex items-center justify-between text-[13px] font-semibold tracking-tight z-40 shrink-0 ${
              isDriver ? 'bg-black/90 text-white' : 'bg-white/80 backdrop-blur-xl text-black border-b border-black/[0.04]'
            }`}
          >
            <span className="w-12 font-medium">{time}</span>
            <div className="w-[105px] h-7 bg-black rounded-full flex items-center justify-end px-2.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#111111]" />
            </div>
            <div className="flex items-center gap-1.5 w-12 justify-end">
              <Signal className={`w-3.5 h-3.5 stroke-none ${isDriver ? 'fill-white' : 'fill-black'}`} />
              <Wifi className="w-3.5 h-3.5 stroke-[2.5]" />
              <Battery className={`w-4 h-4 stroke-none ${isDriver ? 'fill-white' : 'fill-black'}`} />
            </div>
          </div>

          <div className={`flex-1 overflow-hidden relative flex flex-col ${isDriver ? 'bg-black' : 'bg-[#FBFBFC]'}`}>
            {children}
          </div>

          {/* Mock home indicator (decorative) */}
          <div
            aria-hidden
            className={`h-5 w-full flex items-center justify-center shrink-0 z-40 ${isDriver ? 'bg-black' : 'bg-white/80'}`}
          >
            <div className={`w-32 h-1 rounded-full ${isDriver ? 'bg-white/40' : 'bg-black/30'}`} />
          </div>
        </div>
      </div>
    </div>
  );
};
