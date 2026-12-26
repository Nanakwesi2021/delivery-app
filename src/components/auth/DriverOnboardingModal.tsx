import React, { useState } from 'react';
import { X, Bike, CreditCard, ShieldCheck, ArrowRight, User, Phone, Mail } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface DriverOnboardingModalProps {
  onClose: () => void;
}

export const DriverOnboardingModal: React.FC<DriverOnboardingModalProps> = ({ onClose }) => {
  const { isDemo, customerProfile } = useApp();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(isDemo ? '' : customerProfile.name);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleType, setVehicleType] = useState('Motorbike (150cc)');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [ghanaCardNumber, setGhanaCardNumber] = useState('');
  const [momoNumber, setMomoNumber] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (!isDemo) {
        await api.signupDriver({ name, email, password, vehicleType, vehiclePlate, licenseNumber, ghanaCardNumber, momoNumber });
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Driver onboarding failed.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="absolute inset-0 bg-black/50 z-50 flex flex-col justify-end p-3 animate-fadeIn text-black">
        <div role="status" className="bg-white rounded-[28px] border border-black/[0.08] p-6 space-y-3 text-center animate-slideUp">
          <h3 className="text-lg font-semibold">Application received</h3>
          <p className="text-sm text-[#6E6E73]">
            Thanks! Our fleet team checks your licence and Ghana Card, then calls you to finish onboarding. Once you're approved, sign in to
            the rider app with this email or your phone number, and the password you just chose.
          </p>
          <button type="button" onClick={onClose} className="w-full bg-forest text-white font-bold py-3 rounded-[14px] text-sm">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black/50 z-50 flex flex-col justify-end p-3 animate-fadeIn text-black">
      <div className="bg-white rounded-[28px] border border-black/[0.08] p-5 space-y-4 animate-slideUp">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.08] pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
              <h3 className="text-sm font-semibold text-black">
                Rider Fleet Onboarding
              </h3>
            </div>
            <p className="text-[13px] text-[#6E6E73] mt-0.5">
              Register as a verified dispatch courier in Greater Accra
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-10 h-10 shrink-0 rounded-full bg-[#F4F4F5] hover:bg-[#EAEAEC] flex items-center justify-center text-black apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-[14px] font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 max-h-[420px] overflow-y-auto no-scrollbar pr-1">
          <div>
            <label htmlFor="driver-driver-full-name" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
              Driver Full Name
            </label>
            <input id="driver-driver-full-name"
              type="text"
              required
              placeholder="e.g. Kwame Mensah"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="driver-phone-number" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                Phone Number
              </label>
              <input id="driver-phone-number"
                type="tel"
                required
                readOnly={!isDemo}
                placeholder="+233 50 987 6543"
                value={isDemo ? phone : customerProfile.phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
            <div>
              <label htmlFor="driver-email-address" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                Email Address
              </label>
              <input id="driver-email-address"
                type="email"
                required
                placeholder="kwame@delivery.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="driver-vehicle-plate-number" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                Vehicle Plate Number
              </label>
              <input id="driver-vehicle-plate-number"
                type="text"
                required
                placeholder="Plate on your bike"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
            <div>
              <label htmlFor="driver-dvla-license-number" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                DVLA License Number
              </label>
              <input id="driver-dvla-license-number"
                type="text"
                required
                placeholder="Licence number"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="driver-ghana-card-number" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                Ghana Card Number
              </label>
              <input id="driver-ghana-card-number"
                type="text"
                required
                placeholder="GHA-…"
                value={ghanaCardNumber}
                onChange={(e) => setGhanaCardNumber(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
            <div>
              <label htmlFor="driver-momo-payout-number" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                MoMo Payout Number
              </label>
              <input id="driver-momo-payout-number"
                type="tel"
                required
                placeholder="055 123 4567"
                value={momoNumber}
                onChange={(e) => setMomoNumber(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
          </div>

          {!isDemo && (
            <div>
              <label htmlFor="rider-password" className="text-[12px] font-bold text-[#6E6E73] block mb-1">
                Rider app password (10 characters or more)
              </label>
              <input
                id="rider-password"
                type="password"
                required
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#F4F4F5] border border-black/[0.08] rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-black focus:outline-none focus:border-forest"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-forest text-white font-semibold py-3.5 rounded-[16px] text-[14px] flex items-center justify-center gap-2 apple-press disabled:opacity-50 mt-2"
          >
            <span>{loading ? 'Submitting Registration...' : 'Complete Driver Registration'}</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </button>
        </form>
      </div>
    </div>
  );
};
