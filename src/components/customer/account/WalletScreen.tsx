import React from 'react';
import { Gift, ArrowDownLeft, ArrowUpRight, RotateCcw, Smartphone, CreditCard, Banknote, Check, Wallet } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, WalletTx } from '../../../services/account';
import { SubScreen, SectionTitle, Card, Row, RowList, EmptyState, ErrorBox, Loading, useLoad, ghs, timeAgo } from './ui';
import type { ScreenProps } from './types';

const TX_ICON: Record<WalletTx['type'], React.ReactNode> = {
  referral_welcome: <Gift className="w-5 h-5" />,
  referral_reward: <Gift className="w-5 h-5" />,
  order_payment: <ArrowUpRight className="w-5 h-5" />,
  order_refund: <RotateCcw className="w-5 h-5" />,
  gift_card: <Gift className="w-5 h-5" />,
  adjustment: <ArrowDownLeft className="w-5 h-5" />
};

const METHODS: { id: 'momo' | 'card' | 'cash'; label: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'momo', label: 'Mobile Money', sub: 'MTN, Telecel or AT', icon: <Smartphone className="w-6 h-6" /> },
  { id: 'card', label: 'Card', sub: 'Visa or Mastercard', icon: <CreditCard className="w-6 h-6" /> },
  { id: 'cash', label: 'Cash on delivery', sub: 'Pay the rider', icon: <Banknote className="w-6 h-6" /> }
];

export const WalletScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { customerProfile, updateCustomerProfile, refreshAccount } = useApp();
  const wallet = useLoad(async () => {
    const w = await accountApi.wallet();
    refreshAccount();
    return w;
  });

  return (
    <SubScreen title="Wallet" onBack={onBack}>
      <div className="rounded-[22px] bg-forest text-white p-5 space-y-1">
        <p className="text-[12px] font-bold uppercase tracking-wide text-white/60">FreshBite Cash</p>
        <p className="text-[34px] font-black leading-tight">{wallet.data ? ghs(wallet.data.balance) : '—'}</p>
        <p className="text-[13px] text-sun font-semibold">Switch on “Use FreshBite Cash” at checkout to spend it</p>
      </div>

      <button
        type="button"
        onClick={() => go('refer')}
        className="w-full p-4 rounded-[18px] bg-[#34C759]/10 border border-[#34C759]/20 flex items-center gap-3 text-left apple-press"
      >
        <Gift className="w-6 h-6 text-[#0B7A4B] shrink-0" aria-hidden />
        <span className="flex-1 text-[14px] font-semibold text-black">Earn FreshBite Cash by inviting friends</span>
      </button>

      <button
        type="button"
        onClick={() => go('gift_cards')}
        className="w-full p-4 rounded-[18px] bg-[#F6F6F8] border border-black/[0.03] flex items-center gap-3 text-left apple-press"
      >
        <CreditCard className="w-6 h-6 text-black shrink-0" aria-hidden />
        <span className="flex-1 text-[14px] font-semibold text-black">Got a gift card? Add it to your wallet</span>
      </button>

      <section>
        <SectionTitle>Preferred way to pay</SectionTitle>
        <Card className="px-4">
          <RowList>
            {METHODS.map((m) => (
              <Row
                key={m.id}
                icon={m.icon}
                title={m.label}
                subtitle={m.id === 'momo' && customerProfile.phone ? `${m.sub} • ${customerProfile.phone}` : m.sub}
                trailing={customerProfile.favoritePayment === m.id ? <Check className="w-5 h-5 text-[#34C759]" aria-label="Selected" /> : <span className="w-5" />}
                onClick={() => updateCustomerProfile({ favoritePayment: m.id })}
              />
            ))}
          </RowList>
        </Card>
        <p className="text-[12px] text-[#6E6E73] mt-2">Checkout starts with this method. We never store card or MoMo PINs — payments go through Paystack.</p>
      </section>

      <section>
        <SectionTitle>Activity</SectionTitle>
        {wallet.loading && !wallet.data ? (
          <Loading />
        ) : wallet.error ? (
          <ErrorBox message={wallet.error} onRetry={wallet.reload} />
        ) : !wallet.data?.transactions.length ? (
          <EmptyState icon={<Wallet className="w-6 h-6" />} title="No activity yet" body="Invite rewards, refunds and cash you spend will show here." />
        ) : (
          <Card className="px-4">
            <RowList>
              {wallet.data.transactions.map((t) => (
                <Row
                  key={t.id}
                  icon={TX_ICON[t.type]}
                  title={t.description}
                  subtitle={timeAgo(t.createdAt)}
                  trailing={
                    <span className={`text-[15px] font-bold shrink-0 ${t.amount >= 0 ? 'text-[#0B7A4B]' : 'text-black'}`}>
                      {t.amount >= 0 ? '+' : '−'}
                      {ghs(Math.abs(t.amount))}
                    </span>
                  }
                />
              ))}
            </RowList>
          </Card>
        )}
      </section>
    </SubScreen>
  );
};
