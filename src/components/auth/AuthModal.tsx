import React, { useState } from 'react';
import { X, Phone, Mail, User, Lock, MapPin, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface AuthModalProps {
  onClose: () => void;
  initialMode?: 'signin' | 'signup';
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, initialMode = 'signup' }) => {
  const { updateCustomerProfile } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup' | 'otp'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+233 ');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('Oxford Street, Osu, Accra');
  const [otpCode, setOtpCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'signup') {
        const res = await api.signupCustomer({
          name,
          email,
          phone: phone.replace(/\s+/g, ''),
          password,
          defaultAddress: address
        });
        updateCustomerProfile({
          name: res.user.name,
          email: res.user.email,
          phone: res.user.phone,
          defaultAddress: address,
          favoritePayment: 'momo',
          cutleryPreference: true
        });
        setMode('otp');
      } else if (mode === 'signin') {
        const res = await api.login(phone.replace(/\s+/g, '') || email, password);
        updateCustomerProfile({
          name: res.user.name,
          email: res.user.email,
          phone: res.user.phone,
          defaultAddress: address,
          favoritePayment: 'momo',
          cutleryPreference: true
        });
        onClose();
      } else if (mode === 'otp') {
        await api.verifyOtp(phone, otpCode);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Authentication error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-md z-50 flex flex-col justify-end p-3 animate-fadeIn">
      <div className="apple-glass rounded-[28px] border border-white/40 p-5 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.2)] animate-slideUp bg-white/95 text-[#0B0B0C]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34C759]" />
              <h3 className="text-sm font-extrabold text-[#0B0B0C] tracking-tight">
                {mode === 'signup' && 'Create FreshBite Account'}
                {mode === 'signin' && 'Sign In to FreshBite'}
                {mode === 'otp' && 'Verify Phone Number'}
              </h3>
            </div>
            <p className="text-[11px] text-[#6E6E73] mt-0.5">
              {mode === 'signup' && 'Fast 25-min delivery from Osu Ghost Kitchen'}
              {mode === 'signin' && 'Enter your phone or email to continue'}
              {mode === 'otp' && `Enter 4-digit code sent to ${phone}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center text-black apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <>
              <div>
                <label className="text-[10px] font-bold text-[#6E6E73] uppercase tracking-wider block mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8E8E93] absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Barnabas Eshun"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-black/[0.03] border border-black/[0.08] rounded-[14px] pl-9 pr-3 py-2.5 text-xs font-semibold text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#6E6E73] uppercase tracking-wider block mb-1">
                  Ghana Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#8E8E93] absolute left-3 top-3" />
                  <input
                    type="tel"
                    required
                    placeholder="+233 50 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-black/[0.03] border border-black/[0.08] rounded-[14px] pl-9 pr-3 py-2.5 text-xs font-semibold text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#6E6E73] uppercase tracking-wider block mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8E8E93] absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    placeholder="barnabas@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-black/[0.03] border border-black/[0.08] rounded-[14px] pl-9 pr-3 py-2.5 text-xs font-semibold text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#6E6E73] uppercase tracking-wider block mb-1">
                  Delivery Address in Accra
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#8E8E93] absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="House 14, Oxford Street, Osu"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-black/[0.03] border border-black/[0.08] rounded-[14px] pl-9 pr-3 py-2.5 text-xs font-semibold text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'signin' && (
            <>
              <div>
                <label className="text-[10px] font-bold text-[#6E6E73] uppercase tracking-wider block mb-1">
                  Phone Number or Email
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#8E8E93] absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="+233 50 123 4567 or email"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-black/[0.03] border border-black/[0.08] rounded-[14px] pl-9 pr-3 py-2.5 text-xs font-semibold text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#6E6E73] uppercase tracking-wider block mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8E8E93] absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-black/[0.03] border border-black/[0.08] rounded-[14px] pl-9 pr-3 py-2.5 text-xs font-semibold text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'otp' && (
            <div className="text-center py-4 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#34C759]/10 text-[#34C759] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <input
                type="text"
                maxLength={4}
                autoFocus
                placeholder="1 2 3 4"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-40 text-center tracking-[0.5em] text-xl font-mono font-black bg-black/[0.04] border border-black/10 rounded-[14px] py-2.5 focus:outline-none focus:border-black"
              />
              <p className="text-[10px] text-[#6E6E73]">Enter 4-digit code (Use 1234 in demo)</p>
            </div>
          )}

          {/* CTA Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white font-extrabold py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-lg apple-press disabled:opacity-50"
          >
            <span>
              {loading
                ? 'Processing...'
                : mode === 'signup'
                ? 'Create Account & Continue'
                : mode === 'signin'
                ? 'Sign In'
                : 'Verify & Start Ordering'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Toggle Mode Footer */}
        <div className="text-center pt-1 border-t border-black/[0.05]">
          {mode === 'signup' && (
            <p className="text-xs text-[#6E6E73]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="font-bold text-black hover:underline"
              >
                Sign In
              </button>
            </p>
          )}
          {mode === 'signin' && (
            <p className="text-xs text-[#6E6E73]">
              New to FreshBite?{' '}
              <button
                type="button"
                onClick={() => setMode('signup')}
                className="font-bold text-black hover:underline"
              >
                Sign Up
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
