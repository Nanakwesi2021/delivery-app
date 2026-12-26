import React, { useEffect, useState } from 'react';
import { Download, Loader2, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { API_BASE, AdminAnalytics, AdminCustomers, AdminSettings, api } from '../../services/api';
import type { Order } from '../../types';

/** Real-data versions of the admin tabs. The demo keeps its illustrated ones. */

const page = 'flex-1 scroll-area p-4 md:p-6 space-y-4 no-scrollbar';
const cardCls = 'bg-white p-4 rounded-[16px] border border-[#ECECEE]';
const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

const Loading = () => (
  <div className="p-8 flex justify-center">
    <Loader2 className="w-5 h-5 animate-spin" aria-label="Loading" />
  </div>
);
const Problem: React.FC<{ text: string }> = ({ text }) => <p role="alert" className="text-[13px] text-red-600">{text}</p>;

const Stat: React.FC<{ label: string; value: string; note?: string; colour: string }> = ({ label, value, note, colour }) => (
  <div className={`p-4 rounded-[16px] ${colour}`}>
    <span className="text-[14px] text-[#3A3A3C] font-medium">{label}</span>
    <p className="text-[24px] leading-tight font-semibold text-black mt-1">{value}</p>
    {note && <p className="text-[13px] text-[#3A3A3C] mt-0.5">{note}</p>}
  </div>
);

function backupText(b: AdminSettings['backup']): string {
  const last = b.lastGoodAt ? `Last good one: ${new Date(b.lastGoodAt).toLocaleString('en-GH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'None yet';
  if (b.state === 'off') return 'Not set up. If the database is lost, everything is lost.';
  if (b.state === 'waiting') return 'Set up. The first one is on its way.';
  if (b.state === 'failing') return `Failing. ${last}.${b.error ? ` ${b.error}` : ''}`;
  return `Every ${b.everyHours} hours. ${last}.`;
}

export const LiveAnalytics: React.FC = () => {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.getAnalytics().then(setData).catch((e) => setError(errorText(e)));
  }, []);
  return (
    <div className={page}>
      <h3 className="text-base font-semibold text-black">Last 30 days</h3>
      {error && <Problem text={error} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat colour="bg-[#FFF3E0]" label="Delivered" value={String(data.delivered)} note={`${data.cancelled} cancelled`} />
            <Stat colour="bg-[#E3F4EB]" label="Sales" value={`GHS ${data.revenue.toFixed(2)}`} note="Delivered orders" />
            <Stat colour="bg-[#EFEFFF]" label="Average order" value={data.delivered ? `GHS ${data.averageOrder.toFixed(2)}` : '—'} />
            <Stat colour="bg-[#EAF5FF]" label="Order to door" value={data.averageMinutes === null ? '—' : `${data.averageMinutes} min`} note="Average" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className={cardCls}>
              <h4 className="text-[13px] font-bold text-[#6E6E73]">Best sellers</h4>
              {data.topItems.length === 0 && <p className="text-[13px] text-[#545454] mt-2">No delivered orders yet.</p>}
              <ol className="mt-2 space-y-1.5 text-[13px]">
                {data.topItems.map((i) => (
                  <li key={i.name} className="flex justify-between gap-3">
                    <span className="font-semibold truncate">{i.name}</span>
                    <span className="text-[#545454] shrink-0">{i.sold} sold</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className={cardCls}>
              <h4 className="text-[13px] font-bold text-[#6E6E73]">How people pay</h4>
              <dl className="mt-2 space-y-1.5 text-[13px]">
                {([['Mobile Money', data.paymentShare.momo], ['Card', data.paymentShare.card], ['Cash', data.paymentShare.cash]] as const).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <dt className="font-semibold">{k}</dt>
                    <dd className="text-[#545454]">{v}%</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const LiveCustomers: React.FC = () => {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<AdminCustomers | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    const t = setTimeout(() => {
      api.getCustomers(query).then((d) => current && (setData(d), setError(''))).catch((e) => current && setError(errorText(e)));
    }, 250);
    return () => {
      current = false;
      clearTimeout(t);
    };
  }, [query]);
  return (
    <div className={page}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="text-base font-semibold text-black">Customers{data ? ` (${data.total})` : ''}</h3>
        <label className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73]" aria-hidden />
          <input
            type="search"
            aria-label="Search customers by name or phone"
            placeholder="Name or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8 pr-3 py-2 bg-white border border-[#E0E0E0] rounded-[12px] text-[13px]"
          />
        </label>
      </div>
      {error && <Problem text={error} />}
      {!data && !error && <Loading />}
      {data && (
        <div className="bg-white rounded-[16px] border border-[#ECECEE] overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[13px]">
            <thead className="bg-[#F6F6F6] text-[#545454]">
              <tr>{['Name', 'Phone', 'Orders', 'Spent', 'Last order'].map((h) => <th key={h} className="p-3.5">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {data.customers.map((c) => (
                <tr key={c.id}>
                  <td className="p-3.5 font-bold text-black">{c.name}</td>
                  <td className="p-3.5">{c.phone}</td>
                  <td className="p-3.5">{c.orders}</td>
                  <td className="p-3.5">GHS {c.spent.toFixed(2)}</td>
                  <td className="p-3.5">{c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('en-GH') : '—'}</td>
                </tr>
              ))}
              {data.customers.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-[#545454]">No customers found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const PAYMENTS = {
  live: ['On, taking real money', true],
  test: ['Test keys: no real money moves', false],
  mock: ['Fake checkout for development', false],
  off: ['Off: no Paystack key on the server', false]
} as const;
const SMS = {
  on: ['On', true],
  log: ['Codes are printed to the server log (development)', false],
  off: ['Off: customers cannot sign in', false]
} as const;

const StatusRow: React.FC<{ label: string; text: string; ok: boolean }> = ({ label, text, ok }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
    <dt className="font-bold text-black">{label}</dt>
    <dd className={`text-right font-semibold ${ok ? 'text-[#0B7A4B]' : 'text-amber-700'}`}>{text}</dd>
  </div>
);

export const LiveSettings: React.FC = () => {
  const { adminProfile, showNotice } = useApp();
  const [data, setData] = useState<AdminSettings | null>(null);
  const [fee, setFee] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const show = (s: AdminSettings) => {
    setData(s);
    setFee(String(s.deliveryFeeGhs));
  };
  useEffect(() => {
    api.getSettings().then(show).catch((e) => setError(errorText(e)));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      show(await api.saveSettings({ deliveryFeeGhs: Number(fee) }));
      showNotice('Delivery fee saved.', 'info');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    setBusy(true);
    try {
      const blob = new Blob([JSON.stringify(await api.exportAll())], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `freshbite-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={page}>
      <div className={cardCls}>
        <h3 className="text-sm font-semibold text-black">{adminProfile.name}</h3>
        <p className="text-[13px] text-[#545454]">{adminProfile.email}</p>
      </div>
      {error && <Problem text={error} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <form onSubmit={save} className={`${cardCls} space-y-2`}>
            <label htmlFor="delivery-fee" className="block text-[13px] font-bold text-black">Delivery fee (GHS)</label>
            <div className="flex gap-2">
              <input
                id="delivery-fee"
                type="number"
                min="0"
                max="500"
                step="0.5"
                required
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="w-32 font-bold px-3 py-2 rounded-[12px] border border-[#E0E0E0] text-[13px]"
              />
              <button type="submit" disabled={busy || fee === '' || Number(fee) === data.deliveryFeeGhs} className="px-4 rounded-[12px] bg-forest text-white text-[13px] font-bold disabled:opacity-40">Save</button>
            </div>
            <p className="text-[13px] text-[#545454]">Charged on every new order. Riders earn 80% of it. Orders further than {data.maxDeliveryKm} km from the kitchen are refused.</p>
          </form>
          <div className={cardCls}>
            <h4 className="text-[13px] font-bold text-[#6E6E73]">Connected services</h4>
            <dl className="divide-y divide-[#F0F0F0]">
              <StatusRow label="Paystack payments" text={PAYMENTS[data.payments][0]} ok={PAYMENTS[data.payments][1]} />
              <StatusRow label="SMS sign-in codes" text={SMS[data.sms][0]} ok={SMS[data.sms][1]} />
              <StatusRow
                label="Database"
                text={data.storage.ok ? `${data.storage.engine === 'postgres' ? 'Postgres' : 'Built-in, for development'}, ${data.storage.sizeMb} MB` : 'Not answering. Check the server now.'}
                ok={data.storage.ok && data.storage.engine === 'postgres'}
              />
              <StatusRow label="Backups" text={backupText(data.backup)} ok={data.backup.state === 'ok'} />
            </dl>
            <p className="text-[13px] text-[#545454] mt-2 break-all">Paystack webhook address: {API_BASE}/payments/webhook</p>
          </div>
          <div className={`${cardCls} flex items-center justify-between gap-4 flex-wrap`}>
            <p className="text-[13px] text-[#545454] max-w-md">Download all accounts and orders, without passwords. For your own use: automatic backups are above. The file holds customers' personal details, so keep it somewhere private.</p>
            <button type="button" onClick={download} disabled={busy} className="px-3.5 py-2 rounded-[12px] border border-[#E0E0E0] text-[13px] font-bold flex items-center gap-1.5 disabled:opacity-40">
              <Download className="w-3.5 h-3.5" aria-hidden /> Download backup
            </button>
          </div>
        </>
      )}
    </div>
  );
};

/** What ops can do to one order. The server checks every action again. */
export const LiveOrderActions: React.FC<{ order: Order }> = ({ order }) => {
  const { applyOrder, showNotice } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (question: string, action: () => Promise<Order>) => {
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      applyOrder(await action());
    } catch (e) {
      showNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const open = !['delivered', 'declined'].includes(order.status);
  const refundDue = order.refund?.status === 'due';
  if (!open && !order.refund) return null;
  const btn = 'px-2.5 min-h-[32px] rounded-[6px] border border-[#E0E0E0] text-[13px] font-bold disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {open && order.driver && (
        <button type="button" disabled={busy} className={btn} onClick={() => run(`Take ${order.orderNumber} back from ${order.driver!.name} and find another rider?`, () => api.unassignRider(order.id))}>
          Change rider
        </button>
      )}
      {open && (
        <button type="button" disabled={busy} className={`${btn} text-red-600`} onClick={() => run(`Cancel ${order.orderNumber}? The customer is told straight away.`, () => api.updateOrderStatus(order.id, 'declined'))}>
          Cancel order
        </button>
      )}
      {refundDue && (
        <>
          <button type="button" disabled={busy} className={`${btn} bg-forest text-white`} onClick={() => run(`Refund GHS ${order.refund!.amount.toFixed(2)} for ${order.orderNumber} through Paystack? This sends real money back.`, () => api.refundOrder(order.id, false))}>
            Refund GHS {order.refund!.amount.toFixed(2)}
          </button>
          <button type="button" disabled={busy} className={btn} onClick={() => run(`Mark ${order.orderNumber} as already refunded? No money is sent.`, () => api.refundOrder(order.id, true))}>
            Already refunded
          </button>
        </>
      )}
      {order.refund && !refundDue && <span className="text-[13px] text-[#545454]">Refund {order.refund.status === 'done' ? 'sent' : 'requested'}: GHS {order.refund.amount.toFixed(2)}</span>}
    </div>
  );
};
