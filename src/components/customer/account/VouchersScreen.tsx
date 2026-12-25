import React, { useState } from 'react';
import { TicketPercent } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi } from '../../../services/account';
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, SectionTitle, SubScreen, useLoad } from './ui';
import type { ScreenProps } from './types';

export const VouchersScreen: React.FC<ScreenProps & { onBrowseMenu: () => void }> = ({ onBack, go, onBrowseMenu }) => {
  const { appliedPromo, applyPromoCode, removePromoCode, cartCount } = useApp();
  const vouchers = useLoad(() => accountApi.vouchers());
  const [error, setError] = useState<string | null>(null);

  const use = (code: string) => {
    const r = applyPromoCode(code);
    setError(r.success ? null : r.message);
  };

  const list = vouchers.data || [];
  const ready = list.filter((v) => !v.used);
  const used = list.filter((v) => v.used);

  return (
    <SubScreen
      title="Vouchers"
      onBack={onBack}
      footer={appliedPromo && !cartCount ? <Button onClick={onBrowseMenu}>Browse the menu</Button> : undefined}
    >
      <p className="text-[14px] text-[#6E6E73] leading-relaxed">Tap Use and it comes off at checkout. One voucher per order, and each works once.</p>
      {error && <ErrorBox message={error} />}
      {vouchers.loading && !vouchers.data ? (
        <Loading />
      ) : vouchers.error ? (
        <ErrorBox message={vouchers.error} onRetry={vouchers.reload} />
      ) : !ready.length ? (
        <EmptyState
          icon={<TicketPercent className="w-6 h-6" />}
          title="No vouchers right now"
          body="You've used them all. Invite a friend to earn FreshBite Cash instead."
          action={<Button onClick={() => go('refer')}>Invite friends</Button>}
        />
      ) : (
        <div className="space-y-3">
          {ready.map((v) => {
            const on = appliedPromo === v.code;
            return (
              <Card key={v.code} className="p-4 flex items-center gap-4">
                <span className="w-11 h-11 shrink-0 rounded-[14px] bg-forest text-white flex items-center justify-center">
                  <TicketPercent className="w-5 h-5" aria-hidden />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-bold text-black">{v.title}</span>
                  <span className="block text-[13px] text-[#6E6E73] leading-snug mt-0.5">{v.body}</span>
                  <span className="block text-[12px] font-mono font-bold text-black mt-1.5 select-all">{v.code}</span>
                </span>
                <button
                  type="button"
                  onClick={() => (on ? removePromoCode() : use(v.code))}
                  aria-label={on ? `Remove ${v.title}` : `Use ${v.title}`}
                  className={`shrink-0 px-4 min-h-[40px] rounded-full text-[14px] font-bold apple-press ${on ? 'bg-white border border-black/15 text-black' : 'bg-forest text-white'}`}
                >
                  {on ? 'Remove' : 'Use'}
                </button>
              </Card>
            );
          })}
        </div>
      )}
      {appliedPromo && (
        <p role="status" className="text-[14px] font-semibold text-[#057A41]">
          {appliedPromo} will be used on your next order.
        </p>
      )}
      {used.length > 0 && (
        <section>
          <SectionTitle>Used</SectionTitle>
          <Card className="px-4 divide-y divide-black/[0.06]">
            {used.map((v) => (
              <div key={v.code} className="min-h-[56px] flex items-center justify-between gap-3">
                <span className="text-[15px] text-[#6E6E73]">{v.title}</span>
                <Badge tone="gray">Used</Badge>
              </div>
            ))}
          </Card>
        </section>
      )}
    </SubScreen>
  );
};
