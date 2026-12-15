import React, { useEffect } from 'react';
import { AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/** App-wide message for failed requests and session changes. */
export const NoticeToast: React.FC = () => {
  const { notice, clearNotice } = useApp();

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(clearNotice, notice.tone === 'error' ? 6000 : 4000);
    return () => clearTimeout(t);
  }, [notice, clearNotice]);

  if (!notice) return null;
  const Icon = notice.tone === 'error' ? AlertCircle : Info;
  return (
    <div className="absolute inset-x-0 top-0 z-[80] flex justify-center px-3 pt-3 safe-top pointer-events-none">
      <div
        role={notice.tone === 'error' ? 'alert' : 'status'}
        className={`pointer-events-auto max-w-md w-full flex items-start gap-2.5 rounded-2xl px-4 py-3 shadow-xl text-sm font-medium animate-slideUp ${
          notice.tone === 'error' ? 'bg-[#1C1C1E] text-white' : 'bg-white text-neutral-900 border border-black/10'
        }`}
      >
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${notice.tone === 'error' ? 'text-red-400' : 'text-neutral-500'}`} aria-hidden />
        <p className="flex-1">{notice.text}</p>
        <button type="button" onClick={clearNotice} aria-label="Dismiss" className="-mr-1 -mt-0.5 p-1 rounded-full hover:bg-white/10">
          <X className="w-4 h-4" aria-hidden />
        </button>
      </div>
    </div>
  );
};
