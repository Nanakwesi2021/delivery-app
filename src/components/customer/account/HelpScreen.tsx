import React, { useEffect, useState } from 'react';
import { MessageCircle, Phone, Mail, ChevronDown, Send, Package, LifeBuoy, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  accountApi,
  errorText,
  SupportCategory,
  SupportTicket,
  SUPPORT_CATEGORY_LABEL
} from '../../../services/account';
import { SubScreen, Sheet, SectionTitle, Card, Row, RowList, Field, Button, Badge, EmptyState, ErrorBox, Loading, useLoad, timeAgo, ghs } from './ui';
import type { AccountNavParams, ScreenProps } from './types';

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Where is my order?',
    a: 'Open the Orders tab and tap your order. Once a rider picks it up you can follow them live on the map.'
  },
  {
    q: 'Can I cancel my order?',
    a: 'You can cancel from the tracking screen until the kitchen accepts it. After that, send us a request below and we will help.'
  },
  {
    q: 'I paid but the order says payment pending',
    a: 'Mobile Money can take a minute to confirm. If it still says pending after 10 minutes, send a payment request below with your order.'
  },
  {
    q: 'How do I tell the kitchen about allergies?',
    a: 'Add them in Account › Settings or the Privacy checkup. They are printed on every order ticket the kitchen sees.'
  },
  {
    q: 'What is FreshBite Cash?',
    a: 'Credit in your Wallet from invites and refunds. Switch it on at checkout to take it off your total. If an order is cancelled, the cash comes back.'
  },
  {
    q: 'Where do you deliver?',
    a: 'Within about 12 km of our Osu kitchen. The map shows if your pin is too far.'
  }
];

const STATUS_BADGE: Record<SupportTicket['status'], React.ReactNode> = {
  open: <Badge tone="amber">Waiting</Badge>,
  answered: <Badge tone="green">Replied</Badge>,
  closed: <Badge tone="gray">Closed</Badge>
};

export const HelpScreen: React.FC<ScreenProps & { params?: AccountNavParams }> = ({ onBack, params }) => {
  const { storeConfig, orders, isDemo } = useApp();
  const tickets = useLoad(() => accountApi.tickets());
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [composer, setComposer] = useState<{ category: SupportCategory; orderId?: string; subject?: string } | null>(
    params?.helpCategory ? { category: params.helpCategory, orderId: params.helpOrderId, subject: params.helpSubject } : null
  );
  const [thread, setThread] = useState<SupportTicket | null>(null);

  // Replies from support arrive over the socket.
  useEffect(() => {
    const onTicket = (e: Event) => {
      const t = (e as CustomEvent<SupportTicket>).detail;
      tickets.setData((prev) => (prev ? [t, ...prev.filter((x) => x.id !== t.id)] : [t]));
      setThread((cur) => (cur && cur.id === t.id ? t : cur));
    };
    window.addEventListener('freshbite:support-ticket', onTicket);
    return () => window.removeEventListener('freshbite:support-ticket', onTicket);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const support = storeConfig?.support;
  const recent = orders.slice(0, 3);

  return (
    <SubScreen title="Help" onBack={onBack}>
      {(support?.whatsapp || support?.phone || support?.email) && (
        <section>
          <SectionTitle>Talk to us</SectionTitle>
          <Card className="px-4">
            <RowList>
              {support.whatsapp && (
                <Row
                  icon={<MessageCircle className="w-6 h-6 text-[#25D366]" />}
                  title="WhatsApp"
                  subtitle="Chat with the FreshBite team"
                  href={`https://wa.me/${support.whatsapp}`}
                />
              )}
              {support.phone && <Row icon={<Phone className="w-6 h-6" />} title="Call us" subtitle={support.phone} href={`tel:${support.phone}`} />}
              {support.email && <Row icon={<Mail className="w-6 h-6" />} title="Email" subtitle={support.email} href={`mailto:${support.email}`} />}
            </RowList>
          </Card>
        </section>
      )}

      {recent.length > 0 && (
        <section>
          <SectionTitle>Help with a recent order</SectionTitle>
          <Card className="px-4">
            <RowList>
              {recent.map((o) => (
                <Row
                  key={o.id}
                  icon={<Package className="w-6 h-6" />}
                  title={`Order ${o.orderNumber}`}
                  subtitle={`${new Date(o.createdAt).toLocaleDateString('en-GH', { day: 'numeric', month: 'short' })} • ${ghs(o.total)} • ${o.items.length} item${o.items.length === 1 ? '' : 's'}`}
                  onClick={() => setComposer({ category: 'order', orderId: isDemo ? undefined : o.id, subject: `Problem with ${o.orderNumber}` })}
                />
              ))}
            </RowList>
          </Card>
        </section>
      )}

      <section>
        <SectionTitle>Common questions</SectionTitle>
        <Card className="px-4">
          <RowList>
            {FAQ.map((f, i) => (
              <div key={f.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  aria-expanded={openFaq === i}
                  className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left"
                >
                  <span className="text-[15px] font-semibold text-black">{f.q}</span>
                  <ChevronDown className={`w-4 h-4 shrink-0 text-[#8E8E93] transition-transform ${openFaq === i ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {openFaq === i && <p className="pb-4 -mt-1 text-[14px] text-[#3A3A3C] leading-relaxed">{f.a}</p>}
              </div>
            ))}
          </RowList>
        </Card>
      </section>

      <section>
        <SectionTitle
          action={
            <button type="button" onClick={() => setComposer({ category: 'other' })} className="text-[14px] font-bold text-[#007AFF]">
              New request
            </button>
          }
        >
          Your requests
        </SectionTitle>
        {tickets.loading && !tickets.data ? (
          <Loading />
        ) : tickets.error ? (
          <ErrorBox message={tickets.error} onRetry={tickets.reload} />
        ) : !tickets.data?.length ? (
          <EmptyState
            icon={<LifeBuoy className="w-6 h-6" />}
            title="No requests yet"
            body="Something not right? Send us a message and we'll reply here and in your Inbox."
            action={<Button onClick={() => setComposer({ category: 'other' })}>Send a message</Button>}
          />
        ) : (
          <Card className="px-4">
            <RowList>
              {tickets.data.map((t) => (
                <Row
                  key={t.id}
                  title={
                    <span className="flex items-center gap-2">
                      <span className="truncate">{t.subject}</span>
                      {STATUS_BADGE[t.status]}
                    </span>
                  }
                  subtitle={`${t.reference} • ${t.categoryLabel} • ${timeAgo(t.updatedAt)}`}
                  onClick={() => setThread(t)}
                />
              ))}
            </RowList>
          </Card>
        )}
      </section>

      {composer && (
        <NewRequestSheet
          initial={composer}
          onClose={() => setComposer(null)}
          onCreated={(t) => {
            tickets.setData((prev) => [t, ...(prev || [])]);
            setComposer(null);
            setThread(t);
          }}
        />
      )}

      {thread && (
        <ThreadSheet
          ticket={thread}
          onClose={() => setThread(null)}
          onChange={(t) => {
            setThread(t);
            tickets.setData((prev) => (prev || []).map((x) => (x.id === t.id ? t : x)));
          }}
        />
      )}
    </SubScreen>
  );
};

const NewRequestSheet: React.FC<{
  initial: { category: SupportCategory; orderId?: string; subject?: string };
  onClose: () => void;
  onCreated: (t: SupportTicket) => void;
}> = ({ initial, onClose, onCreated }) => {
  const [category, setCategory] = useState<SupportCategory>(initial.category);
  const [subject, setSubject] = useState(initial.subject || '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      onCreated(await accountApi.createTicket({ category, subject: subject.trim(), message: message.trim(), orderId: initial.orderId }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const ok = subject.trim().length >= 3 && message.trim().length >= 5;

  return (
    <Sheet
      title={category === 'safety' ? 'Report a safety issue' : category === 'business' ? 'Talk to our business team' : 'Send us a message'}
      onClose={onClose}
      footer={
        <Button onClick={submit} busy={busy} disabled={!ok}>
          <Send className="w-4 h-4" aria-hidden /> Send
        </Button>
      }
    >
      <label className="block space-y-1.5">
        <span className="block text-[13px] font-bold text-[#3A3A3C]">Topic</span>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as SupportCategory)}
          className="w-full text-base px-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] text-black focus:outline-none focus:border-black"
        >
          {(Object.keys(SUPPORT_CATEGORY_LABEL) as SupportCategory[]).map((c) => (
            <option key={c} value={c}>
              {SUPPORT_CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </label>
      <Field label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="In a few words" />
      <Field
        label="What happened?"
        textarea
        rows={5}
        value={message}
        onChange={(e) => setMessage((e.target as unknown as HTMLTextAreaElement).value)}
        maxLength={2000}
        placeholder={category === 'safety' ? 'Tell us what happened, when and where. If anyone is in danger, call 112 first.' : 'Tell us what went wrong'}
        error={error}
        hint="We reply here and in your Inbox, usually within a few hours."
      />
    </Sheet>
  );
};

const ThreadSheet: React.FC<{ ticket: SupportTicket; onClose: () => void; onChange: (t: SupportTicket) => void }> = ({ ticket, onClose, onChange }) => {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<SupportTicket>) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await fn());
      setReply('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={ticket.subject}
      onClose={onClose}
      footer={
        ticket.status === 'closed' ? (
          <p className="text-center text-[13px] text-[#6E6E73] flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#34C759]" aria-hidden /> This request is closed. Send a new one if you need more help.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Add a message"
                aria-label="Add a message"
                maxLength={2000}
                className="flex-1 min-w-0 text-base px-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] focus:outline-none focus:border-black"
              />
              <button
                type="button"
                aria-label="Send"
                disabled={!reply.trim() || busy}
                onClick={() => run(() => accountApi.replyTicket(ticket.id, reply.trim()))}
                className="w-12 h-12 shrink-0 rounded-[12px] bg-black text-white flex items-center justify-center disabled:opacity-40"
              >
                <Send className="w-4 h-4" aria-hidden />
              </button>
            </div>
            <button type="button" disabled={busy} onClick={() => run(() => accountApi.closeTicket(ticket.id))} className="w-full text-[13px] font-bold text-[#6E6E73] py-1">
              My problem is solved, close this request
            </button>
            {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
          </div>
        )
      }
    >
      <p className="text-[13px] text-[#6E6E73]">
        {ticket.reference} • {ticket.categoryLabel}
        {ticket.orderNumber ? ` • Order ${ticket.orderNumber}` : ''}
      </p>
      <div className="space-y-3">
        {ticket.messages.map((m, i) => (
          <div key={i} className={`flex ${m.from === 'customer' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-[16px] px-3.5 py-2.5 ${
                m.from === 'customer' ? 'bg-black text-white rounded-br-[6px]' : 'bg-[#F3F3F5] text-black rounded-bl-[6px]'
              }`}
            >
              {m.from === 'support' && <p className="text-[11px] font-bold text-[#6E6E73] mb-0.5">{m.name || 'FreshBite support'}</p>}
              <p className="text-[14px] leading-snug whitespace-pre-wrap">{m.body}</p>
              <p className={`text-[11px] mt-1 ${m.from === 'customer' ? 'text-white/60' : 'text-[#8E8E93]'}`}>{timeAgo(m.at)}</p>
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  );
};
