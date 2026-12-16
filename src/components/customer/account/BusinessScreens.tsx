import React, { useMemo, useState } from 'react';
import { Briefcase, FileSpreadsheet, Receipt, Users, Building2, Check, Trash2, Send } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, errorText, BusinessProfile } from '../../../services/account';
import { SubScreen, SectionTitle, Card, Row, RowList, Field, Button, Sheet, ErrorBox, Loading, useLoad, downloadFile, ghs } from './ui';
import type { ScreenProps } from './types';

const monthKey = (ms: number) => new Date(ms).toISOString().slice(0, 7);
const monthName = (key: string) => new Date(`${key}-01T00:00:00`).toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Set up or edit the business profile and download monthly statements. */
export const BusinessProfileScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const { orders, refreshAccount } = useApp();
  const biz = useLoad(() => accountApi.business());
  const [editing, setEditing] = useState(false);

  const businessOrders = useMemo(() => orders.filter((o) => o.business && o.status !== 'declined'), [orders]);
  const months = useMemo(() => {
    const m = new Map<string, typeof businessOrders>();
    for (const o of businessOrders) {
      const k = monthKey(o.createdAt);
      m.set(k, [...(m.get(k) || []), o]);
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [businessOrders]);

  const downloadStatement = (key: string, list: typeof businessOrders) => {
    const b = biz.data;
    const header = ['Date', 'Order', 'Items', 'Subtotal (GHS)', 'Delivery (GHS)', 'Discount (GHS)', 'FreshBite Cash (GHS)', 'Paid (GHS)', 'Payment', 'Status', 'Company', 'TIN'];
    const rows = list
      .slice()
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((o) => [
        new Date(o.createdAt).toLocaleString('en-GH'),
        o.orderNumber,
        o.items.map((i) => `${i.quantity}x ${i.product.name}`).join('; '),
        o.subtotal.toFixed(2),
        o.deliveryFee.toFixed(2),
        o.discount.toFixed(2),
        (o.walletApplied || 0).toFixed(2),
        o.total.toFixed(2),
        o.paymentMethod,
        o.status,
        o.business?.companyName || '',
        o.business?.tin || ''
      ]);
    const total = list.reduce((s, o) => s + o.total, 0);
    const lines = [
      [`FreshBite statement — ${monthName(key)}`],
      [`Company: ${b?.companyName || ''}`, `TIN: ${b?.tin || ''}`],
      [],
      header,
      ...rows,
      [],
      ['', '', '', '', '', '', 'Total paid', total.toFixed(2)]
    ];
    downloadFile(`freshbite-statement-${key}.csv`, lines.map((r) => r.map(csvCell).join(',')).join('\n'), 'text/csv');
  };

  return (
    <SubScreen title="Business profile" onBack={onBack}>
      {biz.loading && biz.data === null ? (
        <Loading />
      ) : biz.error ? (
        <ErrorBox message={biz.error} onRetry={biz.reload} />
      ) : !biz.data ? (
        <>
          <div className="text-center space-y-3 pt-2">
            <div className="w-16 h-16 rounded-full bg-[#F3F3F5] mx-auto flex items-center justify-center">
              <Briefcase className="w-8 h-8" aria-hidden />
            </div>
            <h3 className="text-[22px] font-black text-black">Keep work meals separate</h3>
            <p className="text-[14px] text-[#6E6E73] max-w-sm mx-auto leading-relaxed">
              Add your company once. At checkout, switch on “Bill to business” and the order receipt carries your company name and TIN. Download a statement each month for expenses.
            </p>
          </div>
          <Button onClick={() => setEditing(true)}>Set up business profile</Button>
        </>
      ) : (
        <>
          <Card className="p-4 flex items-start gap-4">
            <Building2 className="w-6 h-6 shrink-0 mt-0.5" aria-hidden />
            <div className="flex-1 min-w-0">
              <p className="text-[16px] font-bold text-black">{biz.data.companyName}</p>
              <p className="text-[13px] text-[#6E6E73] mt-0.5">{biz.data.tin ? `TIN ${biz.data.tin}` : 'No TIN added'}</p>
              {biz.data.workEmail && <p className="text-[13px] text-[#6E6E73]">{biz.data.workEmail}</p>}
              {biz.data.billingAddress && <p className="text-[13px] text-[#6E6E73]">{biz.data.billingAddress}</p>}
            </div>
            <button type="button" onClick={() => setEditing(true)} className="text-[14px] font-bold text-[#007AFF] shrink-0">
              Edit
            </button>
          </Card>

          <section>
            <SectionTitle>Monthly statements</SectionTitle>
            {months.length === 0 ? (
              <Card className="p-4">
                <p className="text-[14px] text-[#6E6E73]">No business orders yet. Switch on “Bill to business” at checkout and they'll appear here.</p>
              </Card>
            ) : (
              <Card className="px-4">
                <RowList>
                  {months.map(([key, list]) => (
                    <Row
                      key={key}
                      icon={<FileSpreadsheet className="w-6 h-6" />}
                      title={monthName(key)}
                      subtitle={`${list.length} order${list.length === 1 ? '' : 's'} • ${ghs(list.reduce((s, o) => s + o.total, 0))}`}
                      trailing={<span className="text-[14px] font-bold text-[#007AFF] shrink-0">Download</span>}
                      onClick={() => downloadStatement(key, list)}
                    />
                  ))}
                </RowList>
              </Card>
            )}
            <p className="text-[12px] text-[#8E8E93] mt-2">Statements are CSV files that open in Excel or Google Sheets.</p>
          </section>
        </>
      )}

      {editing && (
        <BusinessSheet
          initial={biz.data}
          onClose={() => setEditing(false)}
          onSaved={(b) => {
            biz.setData(b);
            refreshAccount();
            setEditing(false);
          }}
        />
      )}
    </SubScreen>
  );
};

const BusinessSheet: React.FC<{ initial: BusinessProfile | null; onClose: () => void; onSaved: (b: BusinessProfile | null) => void }> = ({
  initial,
  onClose,
  onSaved
}) => {
  const [companyName, setCompanyName] = useState(initial?.companyName || '');
  const [tin, setTin] = useState(initial?.tin || '');
  const [workEmail, setWorkEmail] = useState(initial?.workEmail || '');
  const [billingAddress, setBillingAddress] = useState(initial?.billingAddress || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tinOk = !tin.trim() || /^([A-Za-z][0-9A-Za-z]{10}|GHA-?[0-9]{9}-?[0-9])$/.test(tin.trim());
  const emailOk = !workEmail.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail.trim());

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await accountApi.saveBusiness({ companyName: companyName.trim(), tin: tin.trim(), workEmail: workEmail.trim(), billingAddress: billingAddress.trim() }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await accountApi.removeBusiness();
      onSaved(null);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={initial ? 'Edit business profile' : 'Business profile'}
      onClose={onClose}
      footer={
        <div className="space-y-2">
          {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
          <Button onClick={save} busy={busy} disabled={companyName.trim().length < 2 || !tinOk || !emailOk}>
            <Check className="w-4 h-4" aria-hidden /> Save
          </Button>
          {initial && (
            <button type="button" onClick={remove} disabled={busy} className="w-full text-[14px] font-bold text-red-600 py-2 flex items-center justify-center gap-1.5">
              <Trash2 className="w-4 h-4" aria-hidden /> Remove business profile
            </button>
          )}
        </div>
      }
    >
      <Field label="Company or team name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} maxLength={120} placeholder="e.g. Accra Tech Ltd" />
      <Field
        label="TIN (optional)"
        value={tin}
        onChange={(e) => setTin(e.target.value.toUpperCase())}
        maxLength={16}
        placeholder="C0012345678 or GHA-123456789-0"
        className="font-mono"
        error={tinOk ? null : 'Enter an 11-character GRA TIN or a Ghana Card PIN.'}
        hint="Printed on business receipts and statements."
      />
      <Field
        label="Work email (optional)"
        type="email"
        inputMode="email"
        value={workEmail}
        onChange={(e) => setWorkEmail(e.target.value)}
        placeholder="you@company.com"
        error={emailOk ? null : 'Enter a valid email.'}
      />
      <Field label="Billing address (optional)" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} maxLength={300} />
    </Sheet>
  );
};

/** What FreshBite for Business offers, with a way to talk to the team. */
export const ForBusinessScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { account, isDemo, authStatus, requestSignIn } = useApp();
  const [form, setForm] = useState(false);
  return (
    <SubScreen title="FreshBite for Business" onBack={onBack}>
      <div className="rounded-[22px] bg-black text-white p-5 space-y-2">
        <Building2 className="w-8 h-8 text-[#34C759]" aria-hidden />
        <h3 className="text-[22px] font-black leading-tight">Lunch for your team, sorted</h3>
        <p className="text-[14px] text-white/70 leading-relaxed">Office lunches, meetings and events from our Osu kitchen, delivered across Accra.</p>
      </div>

      <section>
        <SectionTitle>What you get today</SectionTitle>
        <Card className="px-4">
          <RowList>
            <Row icon={<Receipt className="w-6 h-6" />} title="Receipts with your company and TIN" subtitle="Switch on “Bill to business” at checkout" />
            <Row icon={<FileSpreadsheet className="w-6 h-6" />} title="Monthly statements" subtitle="CSV you can hand to finance" />
            <Row icon={<Users className="w-6 h-6" />} title="Saved groups" subtitle="Your office address and team, one tap to order" onClick={() => go('groups')} />
          </RowList>
        </Card>
      </section>

      <div className="space-y-3">
        <Button onClick={() => go('business_profile')}>{account?.business ? 'Open business profile' : 'Set up business profile'}</Button>
        <Button variant="secondary" onClick={() => (isDemo || authStatus === 'signedIn' ? setForm(true) : requestSignIn())}>
          <Send className="w-4 h-4" aria-hidden /> Ordering for a big team? Talk to us
        </Button>
      </div>

      {form && <SalesSheet onClose={() => setForm(false)} onSent={() => go('help')} />}
    </SubScreen>
  );
};

const SalesSheet: React.FC<{ onClose: () => void; onSent: () => void }> = ({ onClose, onSent }) => {
  const { account } = useApp();
  const [company, setCompany] = useState(account?.business?.companyName || '');
  const [size, setSize] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await accountApi.createTicket({
        category: 'business',
        subject: `Business enquiry: ${company.trim()}`,
        message: [`Company: ${company.trim()}`, size ? `Team size: ${size}` : '', details.trim()].filter(Boolean).join('\n')
      });
      setSent(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Sheet title="Thanks — we'll be in touch" onClose={onClose} footer={<Button onClick={onSent}>See my requests</Button>}>
        <p className="text-[14px] text-[#3A3A3C]">Our team will reply in your Inbox and under Help › Your requests.</p>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Talk to our business team"
      onClose={onClose}
      footer={
        <Button onClick={send} busy={busy} disabled={company.trim().length < 2 || details.trim().length < 5}>
          Send
        </Button>
      }
    >
      <Field label="Company" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} />
      <div className="space-y-1.5">
        <span className="block text-[13px] font-bold text-[#3A3A3C]">Team size</span>
        <div className="flex flex-wrap gap-2">
          {['1–10', '11–50', '51–200', '200+'].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={size === s}
              onClick={() => setSize(s)}
              className={`px-3.5 min-h-[40px] rounded-full text-[14px] font-semibold border ${size === s ? 'bg-black text-white border-black' : 'bg-white text-black border-black/15'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <Field
        label="What do you need?"
        textarea
        rows={4}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={1500}
        placeholder="e.g. Daily lunch for 25 people at Airport City, invoiced monthly"
        error={error}
      />
    </Sheet>
  );
};
