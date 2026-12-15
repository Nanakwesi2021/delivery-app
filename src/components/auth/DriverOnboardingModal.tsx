import React, { useState } from 'react';
import { X, Bike, CreditCard, ShieldCheck, ArrowRight, User, Phone, Mail } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface DriverOnboardingModalProps {
  onClose: () => void;
}

export const DriverOnboardingModal: React.FC<DriverOnboardingModalProps> = ({ onClose }) => {
  const { updateDriverProfile } = useApp();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+233 50 ');
  const [email, setEmail] = useState('');
  const [vehicleType, setVehicleType] = useState('Motorbike (150cc)');
  const [vehiclePlate, setVehiclePlate] = useState('GW-4821-24');
  const [licenseNumber, setLicenseNumber] = useState('DVLA-GH-88921');
  const [ghanaCardNumber, setGhanaCardNumber] = useState('GHA-7281920-1');
  const [momoNumber, setMomoNumber] = useState('0551234567');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.signupDriver({
        name,
        email,
        phone: phone.replace(/\s+/g, ''),
        vehicleType,
        vehiclePlate,
        licenseNumber,
        ghanaCardNumber,
        momoNumber
      });

      updateDriverProfile({
        name: res.user.name,
        phone: res.user.phone,
        vehicleType,
        vehiclePlate,
        driverLicenseNumber: licenseNumber,
        momoPayoutPhone: momoNumber,
        momoNetwork: 'MTN MoMo',
        rating: 5.0,
        totalDeliveries: 0,
        todayEarnings: 0.0,
        tier: 'Gold Tier',
        isLicenseVerified: false
      });

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Driver onboarding failed.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-50 flex flex-col justify-end p-3 animate-fadeIn text-white font-sans">
        <div role="status" className="apple-glass-dark rounded-[28px] border border-white/20 p-6 space-y-3 text-center animate-slideUp">
          <h3 className="text-lg font-black">Application received</h3>
          <p className="text-sm text-white/70">
            Thanks! Our fleet team checks your licence and Ghana Card, then calls you to finish onboarding. You can sign in to
            the rider app once your account is approved.
          </p>
          <button type="button" onClick={onClose} className="w-full bg-white text-black font-bold py-3 rounded-[14px] text-sm">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-50 flex flex-col justify-end p-3 animate-fadeIn text-white font-sans">
      <div className="apple-glass-dark rounded-[28px] border border-white/20 p-5 space-y-4 shadow-[0_20px_60px_rgba(0,0,0,0.8)] animate-slideUp">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
              <h3 className="text-sm font-black uppercase tracking-wider text-white">
                Rider Fleet Onboarding
              </h3>
            </div>
            <p className="text-[11px] text-white/60 mt-0.5">
              Register as a verified dispatch courier in Greater Accra
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-[12px] bg-red-900/50 border border-red-500 text-red-200 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 max-h-[420px] overflow-y-auto no-scrollbar pr-1">
          <div>
            <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
              Driver Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Kwame Mensah"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                placeholder="+233 50 987 6543"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                placeholder="kwame@delivery.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
                Vehicle Plate Number
              </label>
              <input
                type="text"
                required
                placeholder="GW-4821-24"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
                DVLA License Number
              </label>
              <input
                type="text"
                required
                placeholder="DVLA-GH-88921"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
                Ghana Card Number
              </label>
              <input
                type="text"
                required
                placeholder="GHA-7281920-1"
                value={ghanaCardNumber}
                onChange={(e) => setGhanaCardNumber(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-white/70 uppercase tracking-wider block mb-1">
                MTN MoMo Payout Number
              </label>
              <input
                type="tel"
                required
                placeholder="0551234567"
                value={momoNumber}
                onChange={(e) => setMomoNumber(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-[14px] px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#34C759]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#34C759] text-black font-black py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(52,199,89,0.4)] apple-press disabled:opacity-50 mt-2"
          >
            <span>{loading ? 'Submitting Registration...' : 'Complete Driver Registration'}</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </button>
        </form>
      </div>
    </div>
  );
};
