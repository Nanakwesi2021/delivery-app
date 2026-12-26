import React, { useEffect, useState } from 'react';
import { CreditCard, Gift, Share2, Smartphone } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, errorText, GiftCard, InboxItem } from '../../../services/account';
import { startGiftCardPayment } from '../../../services/payments';
import { Button, EmptyState, ErrorBox, Field, Loading, SectionTitle, Sheet, SubScreen, ghs, shareOrCopy, timeAgo, useLoad } from './ui';
import type { ScreenProps } from './types';

const DESIGNS: Record<string, { name: string; cls: string }> = {
  classic: { name: 'Black', cls: 'bg-black text-white' },
  fresh: { name: 'Green', cls: 'bg-[#06C167] text-black' },
  gold: { name: 'Gold', cls: 'bg-[#F5B82E] text-black' },
  pepper: { name: 'Red', cls: 'bg-[#C5221B] text-white' }
};

const CardFace: React.FC<{ design: string; amount: number; to?: string; code?: string; used?: boolean }> = ({ design, amount, to, code, used }) => (
  <div className={`w-full aspect-[1.75] rounded-[22px] p-5 flex flex-col justify-between ${(DESIGNS[design] || DESIGNS.classic).cls} ${used ? 'opacity-45' : ''}`}>
    <div className="flex items-start justify-between gap-3">
      <span className="text-[17px] font-black tracking-tight">FreshBite</span>
      <Gift className="w-6 h-6" aria-hidden />
    </div>
    <div>
      <p className="text-[32px] font-black leading-none">{ghs(amount)}</p>
      <p className="text-[14px] font-semibold mt-2 truncate">{to ? `For ${to}` : 'Gift card'}</p>
      {code && <p className="font-mono text-[14px] font-bold mt-1 select-all">{code}</p>}
    </div>
  </div>
);

const AMOUNTS = [50, 100, 200, 500];

export const GiftCardsScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const { refreshAccount, storeConfig, isDemo } = useApp();
  const cards = useLoad(() => accountApi.giftCards());
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<{ amount: number; from: string; message: string } | null>(null);
  const [buying, setBuying] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const canBuy = isDemo || storeConfig?.onlinePayments !== false;

  // A card was paid for, or a friend just used one.
  useEffect(() => {
    const onNote = (e: Event) => (e as CustomEvent<InboxItem>).detail.kind === 'wallet' && cards.reload();
    window.addEventListener('freshbite:notification', onNote);
    return () => window.removeEventListener('freshbite:notification', onNote);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setRedeemed(null);
    try {
      setRedeemed(await accountApi.redeemGiftCard(code));
      setCode('');
      refreshAccount();
      cards.reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const share = async (c: GiftCard) => {
    const result = await shareOrCopy({
      title: 'A FreshBite gift card for you',
      text: `${c.message ? `${c.message}\n\n` : ''}Here's ${ghs(c.amount)} to spend on FreshBite. Sign in, open Profile › Gift Cards and enter this code: ${c.code}`,
      url: location.origin
    });
    setShared(result === 'copied' ? c.id : null);
  };

  return (
    <SubScreen title="Gift Cards" onBack={onBack} footer={canBuy ? <Button onClick={() => setBuying(true)}>Buy a gift card</Button> : undefined}>
      <form onSubmit={redeem} className="space-y-3">
        <Field
          label="Got a code?"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          error={error}
          className="font-mono"
        />
        <Button type="submit" variant="secondary" busy={busy} disabled={code.replace(/[^A-Z0-9]/g, '').length < 16}>
          Add to my wallet
        </Button>
        {redeemed && (
          <div role="status" className="rounded-[14px] bg-[#06C167]/10 border border-[#06C167]/25 p-4 text-[14px] text-black">
            <p className="font-bold">
              {ghs(redeemed.amount)} added to your wallet{redeemed.from ? `, from ${redeemed.from}` : ''}.
            </p>
            {redeemed.message && <p className="mt-1">“{redeemed.message}”</p>}
          </div>
        )}
      </form>

      <section>
        <SectionTitle>Cards you bought</SectionTitle>
        {cards.loading && !cards.data ? (
          <Loading />
        ) : cards.error ? (
          <ErrorBox message={cards.error} onRetry={cards.reload} />
        ) : !cards.data?.length ? (
          <EmptyState
            icon={<Gift className="w-6 h-6" />}
            title="Treat someone to a meal"
            body={canBuy ? 'Choose an amount, pay, and share the code. It becomes FreshBite Cash in their wallet.' : 'Gift cards need online payment, which is not available right now.'}
          />
        ) : (
          <ul className="space-y-6">
            {cards.data.map((c) => (
              <li key={c.id} className="space-y-3">
                <CardFace design={c.design} amount={c.amount} to={c.recipientName} code={c.code} used={c.status === 'redeemed'} />
                {c.status === 'redeemed' ? (
                  <p className="text-[13px] text-[#6E6E73]">Used {c.redeemedAt ? timeAgo(c.redeemedAt).toLowerCase() : ''}</p>
                ) : (
                  <>
                    <Button variant="secondary" onClick={() => share(c)}>
                      <Share2 className="w-4 h-4" aria-hidden /> Share this card
                    </Button>
                    {shared === c.id && (
                      <p role="status" className="text-[13px] font-semibold text-[#057A41]">
                        Message copied. Paste it to the person it's for.
                      </p>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {buying && (
        <BuySheet
          onClose={() => setBuying(false)}
          onBought={() => {
            setBuying(false);
            cards.reload();
          }}
        />
      )}
    </SubScreen>
  );
};

const BuySheet: React.FC<{ onClose: () => void; onBought: () => void }> = ({ onClose, onBought }) => {
  const { customerProfile, isDemo, storeConfig } = useApp();
  const [amountText, setAmountText] = useState('100');
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [design, setDesign] = useState('classic');
  const [method, setMethod] = useState<'momo' | 'card'>(customerProfile.favoritePayment === 'card' ? 'card' : 'momo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = Number(amountText);
  const ok = Number.isInteger(amount) && amount >= 20 && amount <= 1000;

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      if ((await startGiftCardPayment({ amount, recipientName: to.trim(), message: message.trim(), design, method })) === 'paid') onBought();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Buy a gift card"
      onClose={onClose}
      footer={
        <div className="space-y-2">
          {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
          <Button onClick={pay} busy={busy} disabled={!ok}>
            {ok ? `Pay ${ghs(amount)}` : 'Pay'}
          </Button>
          {(isDemo || storeConfig?.paymentsTestMode) && <p className="text-[12px] text-center text-[#6E6E73]">Test mode: no real money is taken.</p>}
        </div>
      }
    >
      <CardFace design={design} amount={ok ? amount : 0} to={to.trim()} />
      <div className="flex justify-center gap-3" role="radiogroup" aria-label="Card colour">
        {Object.entries(DESIGNS).map(([id, d]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={design === id}
            aria-label={d.name}
            onClick={() => setDesign(id)}
            className={`w-10 h-10 rounded-full ${d.cls} ${design === id ? 'ring-2 ring-forest ring-offset-2' : ''}`}
          />
        ))}
      </div>
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-2">
          {AMOUNTS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={amount === a}
              onClick={() => setAmountText(String(a))}
              className={`min-h-[44px] rounded-[12px] text-[15px] font-bold border ${amount === a ? 'bg-forest text-white border-forest' : 'bg-white text-black border-black/15'}`}
            >
              {a}
            </button>
          ))}
        </div>
        <Field
          label="Amount in GHS"
          inputMode="numeric"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value.replace(/\D/g, '').slice(0, 4))}
          error={amountText && !ok ? 'Choose a whole amount from 20 to 1,000.' : null}
        />
      </div>
      <Field label="Who is it for? (optional)" value={to} onChange={(e) => setTo(e.target.value)} maxLength={60} placeholder="Their name" />
      <Field label="Message (optional)" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={200} placeholder="Happy birthday! Lunch is on me." />
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pay with">
        {([['momo', 'Mobile Money', Smartphone], ['card', 'Card', CreditCard]] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={method === id}
            onClick={() => setMethod(id)}
            className={`min-h-[48px] rounded-[12px] text-[14px] font-bold border flex items-center justify-center gap-2 ${
              method === id ? 'bg-forest text-white border-forest' : 'bg-white text-black border-black/15'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
    </Sheet>
  );
};
