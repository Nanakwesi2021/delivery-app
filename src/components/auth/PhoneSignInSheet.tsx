import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api, ApiError } from '../../services/api';
import { clearInviteCode, pendingInviteCode } from '../../services/account';

type Step = 'phone' | 'code' | 'profile';

interface PhoneSignInSheetProps {
  onClose: () => void;
  /** Short line explaining why we're asking, e.g. "Sign in to place your order". */
  reason?: string;
}

const RESEND_SECONDS = 30;

/** Customer sign-in: phone number -> 6-digit SMS code -> (new customers) name. */
export const PhoneSignInSheet: React.FC<PhoneSignInSheetProps> = ({ onClose, reason }) => {
  const { completeSignIn, customerProfile, showNotice } = useApp();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState(() => pendingInviteCode() || '');
  const [verificationToken, setVerificationToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [devMode, setDevMode] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  const digits = phone.replace(/\D/g, '');
  const phoneValid = /^0?[2-5]\d{8}$/.test(digits) || /^233[2-5]\d{8}$/.test(digits);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const res = await api.sendOtp(digits);
      setNormalizedPhone(res.phone);
      setDevMode(Boolean(res.devMode));
      setCode('');
      setResendIn(RESEND_SECONDS);
      setStep('code');
    });

  const verify = (value = code) =>
    run(async () => {
      const res = await api.verifyOtp(normalizedPhone || digits, value);
      if ('needsProfile' in res) {
        setVerificationToken(res.verificationToken);
        setStep('profile');
        return;
      }
      await completeSignIn(res);
      onClose();
    });

  const finishProfile = () =>
    run(async () => {
      const res: Awaited<ReturnType<typeof api.completePhoneSignup>> & { referral?: { applied: boolean; message?: string } } = await api.completePhoneSignup({
        verificationToken,
        name: name.trim(),
        email: email.trim() || undefined,
        defaultAddress: customerProfile.defaultAddress || undefined,
        referralCode: inviteCode.trim() || undefined
      });
      clearInviteCode();
      await completeSignIn(res);
      if (res.referral && !res.referral.applied && res.referral.message) {
        showNotice(`Account created. Invite code not applied: ${res.referral.message}`, 'info');
      } else if (res.referral?.applied) {
        showNotice('Invite code applied. Your welcome credit is in your wallet.', 'info');
      }
      onClose();
    });

  const onCodeChange = (value: string) => {
    const clean = value.replace(/\D/g, '').slice(0, 6);
    setCode(clean);
    if (clean.length === 6 && !busy) verify(clean);
  };

  const inputShell = 'flex items-center gap-2 border border-[#E8E8E8] bg-[#F6F6F6] px-3 py-3 rounded-[12px] focus-within:border-forest';
  const primary =
    'w-full bg-forest text-white font-bold py-3.5 rounded-[12px] text-sm flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-transform';

  return (
    <div
      className="absolute inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 animate-fadeIn"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] p-6 pb-safe-4 space-y-5 shadow-2xl animate-slideUp"
      >
        <div className="flex items-center justify-between">
          {step !== 'phone' ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(step === 'profile' ? 'code' : 'phone');
              }}
              aria-label="Back"
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-black/5"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden />
            </button>
          ) : (
            <span className="w-10 h-10 bg-forest text-white rounded-xl flex items-center justify-center font-black text-sm" aria-hidden>
              FB
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center hover:bg-black/5"
          >
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>

        {step === 'phone' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (phoneValid && !busy) sendCode();
            }}
          >
            <div className="space-y-1.5">
              <h2 id="signin-title" className="text-2xl font-extrabold text-neutral-900">
                Your phone number
              </h2>
              <p className="text-sm text-[#545454]">{reason || 'We’ll text you a 6-digit code to sign in or create your account.'}</p>
            </div>
            <label className={inputShell}>
              <span className="text-sm font-bold text-neutral-900 shrink-0">🇬🇭 +233</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                enterKeyHint="send"
                aria-label="Phone number"
                aria-invalid={phone.length > 0 && !phoneValid}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="24 123 4567"
                className="bg-transparent text-base font-semibold text-neutral-900 focus:outline-none flex-1 min-w-0"
                autoFocus
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-red-600 font-medium">
                {error}
              </p>
            )}
            <button type="submit" disabled={!phoneValid || busy} className={primary}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : null}
              <span>Send code</span>
            </button>
            <p className="text-[11px] text-center text-neutral-400">
              By continuing you agree to FreshBite’s terms and privacy policy. Read them under Profile › Legal.
            </p>
          </form>
        )}

        {step === 'code' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === 6 && !busy) verify();
            }}
          >
            <div className="space-y-1.5">
              <h2 id="signin-title" className="text-2xl font-extrabold text-neutral-900">
                Enter the code
              </h2>
              <p className="text-sm text-[#545454]">
                Sent by SMS to <strong className="text-neutral-900">{normalizedPhone}</strong>
              </p>
            </div>
            <input
              ref={codeRef}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              aria-label="6-digit verification code"
              value={code}
              onChange={(e) => onCodeChange(e.target.value)}
              placeholder="••••••"
              className="w-full text-center tracking-[0.6em] font-mono text-2xl font-bold py-3 rounded-[12px] bg-[#F6F6F6] border border-[#E8E8E8] focus:outline-none focus:border-forest"
            />
            {devMode && (
              <p className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden />
                SMS isn’t connected on this server yet. The code is printed in the server log.
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-600 font-medium">
                {error}
              </p>
            )}
            <button type="submit" disabled={code.length !== 6 || busy} className={primary}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : null}
              <span>Verify</span>
            </button>
            <button
              type="button"
              disabled={resendIn > 0 || busy}
              onClick={sendCode}
              className="w-full text-sm font-semibold text-neutral-900 disabled:text-neutral-400 py-2"
            >
              {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
            </button>
          </form>
        )}

        {step === 'profile' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length >= 2 && !busy) finishProfile();
            }}
          >
            <div className="space-y-1.5">
              <h2 id="signin-title" className="text-2xl font-extrabold text-neutral-900">
                Welcome to FreshBite
              </h2>
              <p className="text-sm text-[#545454]">What should the rider call you?</p>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase text-[#545454]">Your name</span>
              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ama Serwaa"
                className="w-full px-3 py-3 rounded-[12px] bg-[#F6F6F6] border border-[#E8E8E8] text-base font-semibold focus:outline-none focus:border-forest"
                autoFocus
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase text-[#545454]">Email for receipts (optional)</span>
              <input
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-3 rounded-[12px] bg-[#F6F6F6] border border-[#E8E8E8] text-base font-semibold focus:outline-none focus:border-forest"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase text-[#545454]">Invite code (optional)</span>
              <input
                type="text"
                autoCapitalize="characters"
                autoComplete="off"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))}
                placeholder="From a friend"
                className="w-full px-3 py-3 rounded-[12px] bg-[#F6F6F6] border border-[#E8E8E8] text-base font-semibold font-mono tracking-wider focus:outline-none focus:border-forest"
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-red-600 font-medium">
                {error}
              </p>
            )}
            <button type="submit" disabled={name.trim().length < 2 || busy} className={primary}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : null}
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" aria-hidden />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
