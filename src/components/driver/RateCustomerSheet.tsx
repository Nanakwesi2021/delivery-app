import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';

/** After a handover: how was the customer? Optional, and the customer only sees an average. */
export const RateCustomerSheet: React.FC<{ orderId: string; name: string; onClose: () => void }> = ({ orderId, name, onClose }) => {
  const { isDemo, showNotice } = useApp();
  const [busy, setBusy] = useState(false);

  const rate = async (stars: number) => {
    setBusy(true);
    try {
      if (!isDemo) await api.rateCustomer(orderId, stars);
    } catch (e) {
      showNotice((e as Error).message);
    }
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 bg-black/60 flex items-end animate-fadeIn">
      <div role="dialog" aria-modal="true" aria-labelledby="rate-title" className="w-full bg-white text-black rounded-t-[24px] p-6 pb-safe-4 text-center animate-slideUp">
        <h2 id="rate-title" className="text-[18px] font-semibold">How was the handover with {name.split(' ')[0]}?</h2>
        <p className="text-[13px] text-[#6E6E73] mt-1">They only see their average, not your rating.</p>
        <div className="flex justify-center gap-1 my-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" disabled={busy} onClick={() => rate(n)} aria-label={`${n} star${n === 1 ? '' : 's'}`} className="p-2.5 text-[#A87400] apple-press disabled:opacity-50">
              <Star className="w-8 h-8" aria-hidden />
            </button>
          ))}
        </div>
        <button type="button" disabled={busy} onClick={onClose} className="w-full min-h-[48px] text-[15px] font-bold text-[#6E6E73]">
          Skip
        </button>
      </div>
    </div>
  );
};
