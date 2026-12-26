import React, { useEffect, useState } from 'react';
import { Send, CheckCircle2, LifeBuoy, Loader2 } from 'lucide-react';
import { request } from '../../services/api';
import type { SupportTicket } from '../../services/account';

type AdminTicket = SupportTicket & { customer: { id: string; name: string; phone: string } };

const FILTERS = [
  { id: 'open', label: 'Waiting' },
  { id: 'answered', label: 'Replied' },
  { id: 'closed', label: 'Closed' },
  { id: '', label: 'All' }
] as const;

const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return new Date(iso).toLocaleDateString('en-GH', { day: 'numeric', month: 'short' });
};

/** Ops inbox for customer help requests. Replies reach the customer's Inbox. */
export const AdminSupport: React.FC = () => {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('open');
  const [tickets, setTickets] = useState<AdminTicket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminTicket | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError(null);
    request<AdminTicket[]>(`/admin/support${filter ? `?status=${filter}` : ''}`)
      .then(setTickets)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  // New and updated requests arrive live.
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<AdminTicket>).detail;
      setTickets((prev) => {
        if (!prev) return prev;
        const rest = prev.filter((x) => x.id !== t.id);
        return !filter || t.status === filter ? [t, ...rest] : rest;
      });
      setSelected((cur) => (cur && cur.id === t.id ? t : cur));
    };
    window.addEventListener('freshbite:support-ticket', on);
    return () => window.removeEventListener('freshbite:support-ticket', on);
  }, [filter]);

  const send = async (close: boolean) => {
    if (!selected || (!reply.trim() && !close)) return;
    setBusy(true);
    try {
      const t = reply.trim()
        ? await request<AdminTicket>(`/admin/support/${selected.id}/reply`, { method: 'POST', body: { body: reply.trim(), close } })
        : await request<AdminTicket>(`/admin/support/${selected.id}/close`, { method: 'POST' });
      setSelected(t);
      setReply('');
      setTickets((prev) => (prev || []).map((x) => (x.id === t.id ? t : x)).filter((x) => !filter || x.status === filter));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 scroll-area p-4 md:p-6 no-scrollbar">
      <div className="grid lg:grid-cols-12 gap-4 min-h-0">
        <div className="lg:col-span-5 bg-white rounded-[16px] border border-[#ECECEE] shadow-xs flex flex-col min-h-[300px]">
          <div className="p-3 border-b border-[#F0F0F0] flex gap-1.5 overflow-x-auto no-scrollbar">
            {FILTERS.map((f) => (
              <button
                key={f.id || 'all'}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 min-h-[32px] rounded-full text-[13px] font-bold shrink-0 ${filter === f.id ? 'bg-forest text-white' : 'bg-[#F6F6F6] text-[#545454]'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {error && <p className="p-3 text-[13px] text-red-600">{error}</p>}
          {!tickets ? (
            <div className="p-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin" aria-label="Loading" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-[#545454] space-y-2">
              <LifeBuoy className="w-6 h-6 mx-auto text-[#6E6E73]" aria-hidden />
              <p>Nothing here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F0F0] overflow-y-auto">
              {tickets.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(t)}
                    className={`w-full text-left p-3 hover:bg-[#FAFAFA] ${selected?.id === t.id ? 'bg-[#F6F6F6]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-black truncate">{t.subject}</span>
                      <span className="text-[12px] text-[#6E6E73] shrink-0">{ago(t.updatedAt)}</span>
                    </div>
                    <p className="text-[13px] text-[#545454] mt-0.5 truncate">
                      {t.reference} • {t.categoryLabel} • {t.customer.name}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-[16px] border border-[#ECECEE] shadow-xs flex flex-col min-h-[300px]">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-[13px] text-[#6E6E73] p-8">Pick a request to read and reply.</div>
          ) : (
            <>
              <div className="p-4 border-b border-[#F0F0F0]">
                <h3 className="text-sm font-semibold text-black">{selected.subject}</h3>
                <p className="text-[13px] text-[#545454] mt-0.5">
                  {selected.reference} • {selected.categoryLabel}
                  {selected.orderNumber ? ` • Order ${selected.orderNumber}` : ''} • {selected.customer.name} •{' '}
                  <a className="underline" href={`tel:${selected.customer.phone}`}>
                    {selected.customer.phone}
                  </a>
                </p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {selected.messages.map((m, i) => (
                  <div key={i} className={`flex ${m.from === 'support' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-[12px] px-3 py-2 ${m.from === 'support' ? 'bg-forest text-white' : 'bg-[#F6F6F6] text-black'}`}>
                      <p className="text-[13px] whitespace-pre-wrap">{m.body}</p>
                      <p className={`text-[12px] mt-1 ${m.from === 'support' ? 'text-white/60' : 'text-[#6E6E73]'}`}>
                        {m.from === 'support' ? m.name || 'Support' : selected.customer.name} • {ago(m.at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              {selected.status !== 'closed' ? (
                <div className="p-3 border-t border-[#F0F0F0] space-y-2">
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    rows={3}
                    placeholder="Write a reply — it goes to the customer's Inbox"
                    aria-label="Reply"
                    className="w-full text-[13px] p-2.5 rounded-[12px] bg-[#F6F6F6] border border-[#F0F0F0] focus:outline-none focus:border-forest resize-none"
                  />
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => send(true)}
                      disabled={busy}
                      className="px-3 min-h-[36px] rounded-[12px] bg-[#F6F6F6] text-[13px] font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> {reply.trim() ? 'Reply & close' : 'Close'}
                    </button>
                    <button
                      type="button"
                      onClick={() => send(false)}
                      disabled={busy || !reply.trim()}
                      className="px-3 min-h-[36px] rounded-[12px] bg-forest text-white text-[13px] font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden /> Reply
                    </button>
                  </div>
                </div>
              ) : (
                <p className="p-3 border-t border-[#F0F0F0] text-[13px] text-[#545454] text-center">Closed</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
