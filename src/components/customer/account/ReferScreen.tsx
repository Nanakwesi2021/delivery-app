import React, { useState } from 'react';
import { Gift, Copy, Share2, MessageCircle, Users, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, errorText } from '../../../services/account';
import { SubScreen, SectionTitle, Card, Button, Field, ErrorBox, Loading, useLoad, copyText, shareOrCopy } from './ui';
import type { ScreenProps } from './types';

export const ReferScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const { refreshAccount } = useApp();
  const ref = useLoad(() => accountApi.referral());
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<number | null>(null);

  const r = ref.data ? { ...ref.data, link: ref.data.link || `${location.origin}/?ref=${ref.data.code}` } : null;
  const message = r
    ? `Get GHS ${r.friendGhs} off your first FreshBite meal. Sign up with my code ${r.code}:`
    : '';

  const copy = async () => {
    if (!r) return;
    if (await copyText(`${message} ${r.link}`)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const redeem = async () => {
    setRedeeming(true);
    setRedeemError(null);
    try {
      const res = await accountApi.redeemReferral(code.trim());
      setRedeemed(res.friendGhs);
      refreshAccount();
      ref.reload();
    } catch (e) {
      setRedeemError(errorText(e));
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <SubScreen title="Invite friends" onBack={onBack}>
      {ref.loading && !r ? (
        <Loading />
      ) : ref.error || !r ? (
        <ErrorBox message={ref.error || 'Could not load your invite code.'} onRetry={ref.reload} />
      ) : (
        <>
          <div className="text-center space-y-3 pt-2">
            <div className="w-16 h-16 rounded-full bg-[#34C759]/15 text-[#0B7A4B] mx-auto flex items-center justify-center">
              <Gift className="w-8 h-8" aria-hidden />
            </div>
            <h3 className="text-[24px] font-black text-black leading-tight">Give GHS {r.friendGhs}, get GHS {r.referrerGhs}</h3>
            <p className="text-[14px] text-[#6E6E73] max-w-sm mx-auto leading-relaxed">
              Friends get GHS {r.friendGhs} FreshBite Cash when they sign up with your code. You get GHS {r.referrerGhs} when their first order is delivered.
            </p>
          </div>

          <Card className="p-4 flex items-center justify-between gap-3">
            <span>
              <span className="block text-[12px] font-bold text-[#6E6E73] uppercase tracking-wide">Your code</span>
              <span className="block font-mono text-[22px] font-black text-black tracking-wider">{r.code}</span>
            </span>
            <button
              type="button"
              onClick={copy}
              className="px-4 min-h-[44px] rounded-[12px] bg-forest text-white text-[14px] font-bold flex items-center gap-1.5 apple-press shrink-0"
            >
              {copied ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <Copy className="w-4 h-4" aria-hidden />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${message} ${r.link}`)}`}
              target="_blank"
              rel="noreferrer"
              className="min-h-[50px] rounded-[14px] bg-[#25D366] text-black text-[15px] font-bold flex items-center justify-center gap-2 apple-press"
            >
              <MessageCircle className="w-4 h-4" aria-hidden /> WhatsApp
            </a>
            <Button variant="secondary" onClick={() => shareOrCopy({ title: 'FreshBite', text: message, url: r.link }).then((x) => {
                if (x === 'copied') {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }
              })}>
              <Share2 className="w-4 h-4" aria-hidden /> More
            </Button>
          </div>

          <section>
            <SectionTitle>Your invites</SectionTitle>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Joined', value: String(r.joined) },
                { label: 'Ordered', value: String(r.completed) },
                { label: 'Earned (GHS)', value: Number.isInteger(r.earned) ? String(r.earned) : r.earned.toFixed(2) }
              ].map((s) => (
                <Card key={s.label} className="p-3.5 text-center flex flex-col justify-center min-h-[76px]">
                  <span className="block text-[20px] font-black text-black leading-tight whitespace-nowrap">{s.value}</span>
                  <span className="block text-[12px] font-semibold text-[#6E6E73] mt-0.5">{s.label}</span>
                </Card>
              ))}
            </div>
          </section>

          {(r.canRedeem || redeemed !== null) && (
            <section>
              <SectionTitle>Got a friend's code?</SectionTitle>
              {redeemed !== null ? (
                <Card className="p-4 flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#34C759] shrink-0" aria-hidden />
                  <span className="text-[14px] font-semibold text-black">GHS {redeemed} added to your wallet. Use it at checkout.</span>
                </Card>
              ) : (
                <Card className="p-4 space-y-3">
                  <Field
                    label="Invite code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))}
                    placeholder="e.g. AMA4F2C"
                    className="font-mono tracking-wider bg-white"
                    error={redeemError}
                    hint="For new customers before their first order."
                  />
                  <Button onClick={redeem} busy={redeeming} disabled={code.trim().length < 4}>
                    Apply code
                  </Button>
                </Card>
              )}
            </section>
          )}

          {r.redeemedCode && redeemed === null && (
            <p className="text-[13px] text-[#6E6E73] flex items-center gap-1.5">
              <Users className="w-4 h-4" aria-hidden /> You joined with code {r.redeemedCode}.
            </p>
          )}
        </>
      )}
    </SubScreen>
  );
};
