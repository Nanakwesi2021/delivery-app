import React, { useEffect, useState } from 'react';
import { Loader2, Check, X, Ban } from 'lucide-react';
import { request } from '../../services/api';

interface Rider {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: 'active' | 'pending_review' | 'rejected' | 'suspended';
  appliedAt: string | null;
  vehicleType: string;
  vehiclePlate: string;
  licenseNumber: string;
  ghanaCardNumber: string;
  momoNumber: string;
  isOnline: boolean;
  rating: number | null;
  completedDeliveries: number;
  owedGhs: number;
  cashHeldGhs: number;
}

const STATUS: Record<Rider['status'], { label: string; cls: string }> = {
  pending_review: { label: 'Needs review', cls: 'bg-amber-100 text-amber-800' },
  active: { label: 'Active', cls: 'bg-[#06C167]/15 text-[#057A41]' },
  rejected: { label: 'Rejected', cls: 'bg-[#F6F6F6] text-[#545454]' },
  suspended: { label: 'Suspended', cls: 'bg-red-50 text-red-700' }
};

/** Real riders, with applications from the customer app waiting for approval. */
export const AdminRiders: React.FC = () => {
  const [riders, setRiders] = useState<Rider[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    setError(null);
    request<Rider[]>('/admin/riders')
      .then(setRiders)
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const setStatus = async (r: Rider, status: 'active' | 'rejected' | 'suspended') => {
    setBusyId(r.id);
    try {
      const updated = await request<Rider>(`/admin/riders/${r.id}/status`, { method: 'POST', body: { status } });
      setRiders((prev) => (prev || []).map((x) => (x.id === r.id ? { ...x, ...updated } : x)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const settle = async (r: Rider) => {
    const difference = r.owedGhs - r.cashHeldGhs;
    const money =
      difference >= 0 ? `Pay ${r.name} GHS ${difference.toFixed(2)}` : `Collect GHS ${(-difference).toFixed(2)} from ${r.name}`;
    if (!window.confirm(`${money}, then press OK to record it.\n\nEarned: GHS ${r.owedGhs.toFixed(2)}\nCash they are holding: GHS ${r.cashHeldGhs.toFixed(2)}`)) return;
    setBusyId(r.id);
    try {
      const updated = await request<Rider>(`/admin/riders/${r.id}/settle`, { method: 'POST' });
      setRiders((prev) => (prev || []).map((x) => (x.id === r.id ? { ...x, ...updated } : x)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const pending = (riders || []).filter((r) => r.status === 'pending_review');
  const others = (riders || []).filter((r) => r.status !== 'pending_review');

  const card = (r: Rider) => (
    <div key={r.id} className="p-4 bg-white rounded-[12px] border border-[#F0F0F0] shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#F6F6F6] flex items-center justify-center font-bold text-xs shrink-0">
            {r.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-black truncate">{r.name}</h4>
            <p className="text-[10px] text-[#545454]">
              {r.phone} • {r.vehicleType} {r.vehiclePlate && `• ${r.vehiclePlate}`}
            </p>
          </div>
        </div>
        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase shrink-0 ${STATUS[r.status]?.cls || ''}`}>
          {r.status === 'active' && r.isOnline ? 'Online' : STATUS[r.status]?.label || r.status}
        </span>
      </div>

      {r.status === 'pending_review' ? (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
            <dt className="text-[#ABABAB]">Ghana Card</dt>
            <dd className="font-mono text-black">{r.ghanaCardNumber || '—'}</dd>
            <dt className="text-[#ABABAB]">Licence</dt>
            <dd className="font-mono text-black">{r.licenseNumber || '—'}</dd>
            <dt className="text-[#ABABAB]">MoMo for payouts</dt>
            <dd className="font-mono text-black">{r.momoNumber || '—'}</dd>
            <dt className="text-[#ABABAB]">Applied</dt>
            <dd className="text-black">{r.appliedAt ? new Date(r.appliedAt).toLocaleDateString('en-GH') : '—'}</dd>
          </dl>
          <p className="text-[10px] text-[#545454]">Check the Ghana Card and licence in person before approving.</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => setStatus(r, 'active')}
              className="flex-1 min-h-[36px] rounded-[8px] bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" aria-hidden /> Approve
            </button>
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => setStatus(r, 'rejected')}
              className="flex-1 min-h-[36px] rounded-[8px] bg-[#F6F6F6] text-black text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <X className="w-3.5 h-3.5" aria-hidden /> Reject
            </button>
          </div>
        </>
      ) : (
        <>
        {r.owedGhs > 0 && (
          <div className="flex items-center justify-between gap-3 p-2.5 rounded-[8px] bg-[#F6F6F6] text-[11px]">
            <span>
              Earned <strong>GHS {r.owedGhs.toFixed(2)}</strong>, holding <strong>GHS {r.cashHeldGhs.toFixed(2)}</strong> cash
            </span>
            <button type="button" disabled={busyId === r.id} onClick={() => settle(r)} className="px-3 min-h-[32px] rounded-[6px] bg-black text-white font-bold shrink-0 disabled:opacity-40">
              Settle up
            </button>
          </div>
        )}
        <div className="flex items-center justify-between text-[11px] text-[#545454]">
          <span>
            {r.completedDeliveries} deliveries • MoMo {r.momoNumber || 'not set'}
          </span>
          {r.status === 'active' ? (
            <button type="button" disabled={busyId === r.id} onClick={() => setStatus(r, 'suspended')} className="text-red-600 font-bold flex items-center gap-1 disabled:opacity-40">
              <Ban className="w-3.5 h-3.5" aria-hidden /> Suspend
            </button>
          ) : (
            <button type="button" disabled={busyId === r.id} onClick={() => setStatus(r, 'active')} className="text-black font-bold underline disabled:opacity-40">
              Reactivate
            </button>
          )}
        </div>
        </>
      )}
    </div>
  );

  return (
    <div className="flex-1 scroll-area p-4 md:p-6 space-y-6 no-scrollbar">
      {error && <p className="text-xs text-red-600">{error}</p>}
      {!riders ? (
        <div className="p-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin" aria-label="Loading" />
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h3 className="text-base font-extrabold text-black">
              Applications {pending.length > 0 && <span className="text-xs font-bold text-amber-700">({pending.length} waiting)</span>}
            </h3>
            {pending.length === 0 ? (
              <p className="text-xs text-[#545454]">No applications waiting. New riders apply from Account › Earn by driving or delivering.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-3">{pending.map(card)}</div>
            )}
          </section>
          <section className="space-y-3">
            <h3 className="text-base font-extrabold text-black">Riders</h3>
            {others.length === 0 ? <p className="text-xs text-[#545454]">No riders yet.</p> : <div className="grid md:grid-cols-2 gap-3">{others.map(card)}</div>}
          </section>
        </>
      )}
    </div>
  );
};
