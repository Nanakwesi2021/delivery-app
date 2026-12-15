import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ShieldCheck, Phone, MapPin, ArrowRight, CheckCircle2, Clock, Star, Sparkles } from 'lucide-react';

interface OnboardingAuthModalProps {
  onClose: () => void;
}

export const OnboardingAuthModal: React.FC<OnboardingAuthModalProps> = ({ onClose }) => {
  const { user, setUser, setIsOnboarded } = useApp();
  const [step, setStep] = useState<'splash' | 'phone' | 'otp' | 'address'>('splash');
  const [phone, setPhone] = useState<string>(user.phone || '024 123 4567');
  const [otp, setOtp] = useState<string>('4892');
  const [address, setAddress] = useState<string>(user.defaultAddress || 'House 14, Oxford Street, Osu, Accra');

  const phoneDigits = phone.replace(/\D/g, '');
  const phoneValid = phoneDigits.length >= 9 && phoneDigits.length <= 10;

  const handleVerifyOtp = () => {
    setUser((prev) => ({ ...prev, phone, isPhoneVerified: true }));
    setStep('address');
  };

  const handleSaveAddressAndFinish = () => {
    setUser((prev) => ({ ...prev, defaultAddress: address }));
    setIsOnboarded(true);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to FreshBite"
      className="absolute inset-0 bg-white z-50 flex flex-col justify-between p-6 pb-safe-4 scroll-area animate-fadeIn"
    >
      {step === 'splash' && (
        <div className="flex-1 flex flex-col justify-between py-6">
          <div className="text-center space-y-4 pt-8">
            <div className="w-16 h-16 bg-black text-white rounded-2xl mx-auto flex items-center justify-center font-black text-2xl tracking-tighter shadow-lg">
              FB
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">FreshBite</h1>
              <p className="text-sm text-neutral-500 font-medium mt-1">Ghost Kitchen Delivery • Accra</p>
            </div>

            {/* Value Props */}
            <div className="grid grid-cols-3 gap-2 pt-6 text-center">
              <div className="bg-[#F6F6F6] p-3 rounded-xl">
                <Clock className="w-5 h-5 mx-auto mb-1 text-neutral-900" />
                <span className="text-[11px] font-bold text-neutral-900 block">30-min</span>
                <span className="text-[10px] text-neutral-500">Delivery</span>
              </div>
              <div className="bg-[#F6F6F6] p-3 rounded-xl">
                <Sparkles className="w-5 h-5 mx-auto mb-1 text-neutral-900" />
                <span className="text-[11px] font-bold text-neutral-900 block">Fresh Daily</span>
                <span className="text-[10px] text-neutral-500">One Kitchen</span>
              </div>
              <div className="bg-[#F6F6F6] p-3 rounded-xl">
                <Star className="w-5 h-5 mx-auto mb-1 text-neutral-900" />
                <span className="text-[11px] font-bold text-neutral-900 block">4.9 ★</span>
                <span className="text-[10px] text-neutral-500">Top Rated</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => setStep('phone')}
              className="w-full bg-[#000000] text-white font-bold py-4 rounded-[8px] flex items-center justify-center gap-2 active:scale-98 transition-transform text-sm"
            >
              <span>Get started</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[11px] text-center text-neutral-400">
              Dedicated kitchen. Dedicated riders. Osu & Greater Accra.
            </p>
          </div>
        </div>
      )}

      {step === 'phone' && (
        <div className="flex-1 flex flex-col justify-between py-4">
          <div className="space-y-4 pt-4">
            <h2 className="text-2xl font-extrabold text-neutral-900">Enter your phone number</h2>
            <p className="text-xs text-[#545454]">
              We'll send an OTP code via SMS to confirm your account and enable instant MTN MoMo payments.
            </p>

            <div className="flex items-center gap-2 border border-[#F0F0F0] bg-[#F6F6F6] p-3 rounded-[8px]">
              <span className="text-sm font-bold text-neutral-900 flex items-center gap-1" aria-hidden>
                🇬🇭 +233
              </span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                enterKeyHint="send"
                aria-label="Phone number, Ghana +233"
                aria-invalid={!phoneValid}
                onKeyDown={(e) => e.key === 'Enter' && phoneValid && setStep('otp')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="24 123 4567"
                className="bg-transparent border-none text-sm font-semibold text-neutral-900 focus:outline-none flex-1"
                autoFocus
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('otp')}
            disabled={!phoneValid}
            className="w-full bg-[#000000] text-white font-bold py-3.5 rounded-[8px] text-sm active:scale-98 disabled:opacity-40"
          >
            Send OTP Code
          </button>
        </div>
      )}

      {step === 'otp' && (
        <div className="flex-1 flex flex-col justify-between py-4">
          <div className="space-y-4 pt-4">
            <h2 className="text-2xl font-extrabold text-neutral-900">Enter 4-digit OTP</h2>
            <p className="text-xs text-[#545454]">
              Enter the verification code sent to <strong className="text-neutral-900">{phone}</strong>
            </p>

            <div className="flex justify-center gap-3 py-4">
              {['4', '8', '9', '2'].map((digit, idx) => (
                <div
                  key={idx}
                  className="w-12 h-14 bg-[#F6F6F6] border border-[#F0F0F0] rounded-[8px] flex items-center justify-center font-extrabold text-xl text-neutral-900"
                >
                  {digit}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-1.5 justify-center text-xs text-[#06C167] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Auto-verified in sandbox</span>
            </div>
          </div>

          <button
            onClick={handleVerifyOtp}
            className="w-full bg-[#000000] text-white font-bold py-3.5 rounded-[8px] text-sm active:scale-98"
          >
            Confirm & Continue
          </button>
        </div>
      )}

      {step === 'address' && (
        <div className="flex-1 flex flex-col justify-between py-4">
          <div className="space-y-4 pt-4">
            <h2 className="text-2xl font-extrabold text-neutral-900">Where should we deliver?</h2>
            <p className="text-xs text-[#545454]">
              Set your primary delivery address in Osu, Cantonments, Labone or Accra.
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase text-[#545454]">
                Street Address / Landmark
              </label>
              <div className="flex items-center gap-2 border border-[#F0F0F0] bg-[#F6F6F6] p-3 rounded-[8px]">
                <MapPin className="w-4 h-4 text-neutral-900 shrink-0" />
                <input
                  type="text"
                  autoComplete="street-address"
                  aria-label="Street address or landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Oxford Street, Osu, Accra"
                  className="bg-transparent border-none text-sm font-semibold text-neutral-900 focus:outline-none flex-1"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveAddressAndFinish}
            disabled={address.trim().length < 5}
            className="w-full disabled:opacity-40 bg-[#000000] text-white font-bold py-3.5 rounded-[8px] text-sm active:scale-98 flex items-center justify-center gap-2"
          >
            <span>Start Ordering</span>
            <CheckCircle2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
