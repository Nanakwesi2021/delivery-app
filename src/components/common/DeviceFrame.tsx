import React, { useState, useEffect } from 'react';
import { Wifi, Battery, Signal, Maximize2, Smartphone, Tablet } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface DeviceFrameProps {
  children: React.ReactNode;
}

export const DeviceFrame: React.FC<DeviceFrameProps> = ({ children }) => {
  const { isDeviceFrame, setIsDeviceFrame, role } = useApp();
  const [time, setTime] = useState<string>('9:41');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  // 1. ADMIN DASHBOARD: macOS Sequoia Desktop Layout
  if (role === 'admin' || !isDeviceFrame) {
    return (
      <div className="min-h-screen bg-[#0D0D0E] flex flex-col justify-between select-none">
        <div className="w-full min-h-screen bg-[#FBFBFC] shadow-2xl relative flex flex-col">
          {children}
        </div>
      </div>
    );
  }

  // 2. KITCHEN APP: iPad Pro Studio Glass Layout
  if (role === 'vendor') {
    return (
      <div className="min-h-screen bg-radial from-[#1C1C1E] via-[#121214] to-[#0A0A0B] flex flex-col items-center justify-center p-3 sm:p-6 select-none">
        {/* Top Control Pill */}
        <div className="mb-3.5 flex items-center gap-3 apple-glass-dark px-4 py-1.5 rounded-full text-xs text-[#A1A1A6] shadow-xl">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Tablet className="w-3.5 h-3.5 text-[#34C759]" />
            <span>iPad KDS Display</span>
          </div>
          <span className="text-white/20">|</span>
          <button
            onClick={() => setIsDeviceFrame(false)}
            className="flex items-center gap-1 hover:text-white transition-colors apple-press"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Width</span>
          </button>
        </div>

        {/* iPad Bezel with Apple Specular Glow */}
        <div className="relative w-full max-w-[880px] h-[640px] max-h-[90vh] bg-[#161618] rounded-[40px] p-3.5 shadow-[0_25px_70px_rgba(0,0,0,0.65)] border border-white/10 flex flex-col overflow-hidden ring-1 ring-white/5">
          <div className="relative w-full h-full bg-[#F4F4F6] rounded-[28px] overflow-hidden flex flex-col">
            {children}
          </div>
        </div>
      </div>
    );
  }

  // 3. DRIVER APP: iPhone 16 Pro Dark Titanium Glass Layout
  if (role === 'driver') {
    return (
      <div className="min-h-screen bg-radial from-[#1A1A1C] via-[#0E0E10] to-[#050506] flex flex-col items-center justify-center p-2 sm:p-6 select-none">
        <div className="mb-3.5 flex items-center gap-3 apple-glass-dark px-4 py-1.5 rounded-full text-xs text-[#A1A1A6] shadow-xl">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Smartphone className="w-3.5 h-3.5 text-[#34C759]" />
            <span>iPhone Driver Outdoor Mode</span>
          </div>
          <span className="text-white/20">|</span>
          <button
            onClick={() => setIsDeviceFrame(false)}
            className="flex items-center gap-1 hover:text-white transition-colors apple-press"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Screen</span>
          </button>
        </div>

        {/* iPhone 16 Pro Titanium Bezel */}
        <div className="relative w-full max-w-[393px] h-[852px] max-h-[94vh] bg-[#1C1C1E] rounded-[54px] p-3 shadow-[0_30px_90px_rgba(0,0,0,0.75)] border border-white/15 flex flex-col overflow-hidden ring-1 ring-white/10">
          <div className="relative w-full h-full bg-[#000000] rounded-[44px] overflow-hidden flex flex-col">
            {/* Apple Dynamic Island & Status Bar */}
            <div className="h-11 w-full bg-black/90 backdrop-blur-md px-7 flex items-center justify-between text-white text-[13px] font-semibold tracking-tight z-40 shrink-0 select-none">
              <span className="w-12 font-medium">{time}</span>
              {/* Dynamic Island Pill */}
              <div className="w-[105px] h-7 bg-black rounded-full flex items-center justify-end px-2.5 gap-2 border border-white/10 shadow-inner">
                <div className="w-2.5 h-2.5 rounded-full bg-[#080808] border border-white/5" />
              </div>
              <div className="flex items-center gap-1.5 w-12 justify-end opacity-90">
                <Signal className="w-3.5 h-3.5 fill-white stroke-none" />
                <Wifi className="w-3.5 h-3.5 stroke-[2.5]" />
                <Battery className="w-4 h-4 fill-white stroke-none" />
              </div>
            </div>

            <div className="flex-1 overflow-hidden relative flex flex-col bg-[#000000]">
              {children}
            </div>

            {/* Apple Home Indicator */}
            <div className="h-5 w-full bg-black flex items-center justify-center shrink-0 z-40">
              <div className="w-32 h-1 bg-white/40 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. CUSTOMER APP: iPhone 16 Pro Frosted Glass Layout
  return (
    <div className="min-h-screen bg-radial from-[#222226] via-[#121214] to-[#070708] flex flex-col items-center justify-center p-2 sm:p-6 select-none">
      {/* Top Floating Pill */}
      <div className="mb-3.5 flex items-center gap-3 apple-glass-dark px-4 py-1.5 rounded-full text-xs text-[#A1A1A6] shadow-xl">
        <div className="flex items-center gap-1.5 font-semibold text-white">
          <Smartphone className="w-3.5 h-3.5 text-white" />
          <span>FreshBite iOS App</span>
        </div>
        <span className="text-white/20">|</span>
        <button
          onClick={() => setIsDeviceFrame(false)}
          className="flex items-center gap-1 hover:text-white transition-colors apple-press"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Full Screen</span>
        </button>
      </div>

      {/* iPhone 16 Pro Natural Titanium Glass Bezel */}
      <div className="relative w-full max-w-[393px] h-[852px] max-h-[94vh] bg-[#222224] rounded-[54px] p-3 shadow-[0_30px_90px_rgba(0,0,0,0.7)] border border-white/20 flex flex-col overflow-hidden ring-1 ring-white/10">
        <div className="relative w-full h-full bg-[#FFFFFF] rounded-[44px] overflow-hidden flex flex-col">
          {/* Apple Dynamic Island & Frosted Glass Status Bar */}
          <div className="h-11 w-full bg-white/80 backdrop-blur-xl px-7 flex items-center justify-between text-black text-[13px] font-semibold tracking-tight z-40 shrink-0 select-none border-b border-black/[0.04]">
            <span className="w-12 font-medium">{time}</span>
            {/* Dynamic Island */}
            <div className="w-[105px] h-7 bg-black rounded-full flex items-center justify-end px-2.5 gap-2 shadow-sm">
              <div className="w-2.5 h-2.5 rounded-full bg-[#111111]" />
            </div>
            <div className="flex items-center gap-1.5 w-12 justify-end">
              <Signal className="w-3.5 h-3.5 fill-black stroke-none" />
              <Wifi className="w-3.5 h-3.5 stroke-[2.5]" />
              <Battery className="w-4 h-4 fill-black stroke-none" />
            </div>
          </div>

          <div className="flex-1 overflow-hidden relative flex flex-col bg-[#FBFBFC]">
            {children}
          </div>

          {/* Apple Home Bar */}
          <div className="h-5 w-full bg-white/80 backdrop-blur-xl flex items-center justify-center shrink-0 z-40 border-t border-black/[0.02]">
            <div className="w-32 h-1 bg-black/30 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
};
