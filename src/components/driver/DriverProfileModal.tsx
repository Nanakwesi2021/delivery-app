import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Bike,
  ShieldCheck,
  Award,
  Wallet,
  Phone,
  Check,
  CreditCard,
  FileText,
  UserPlus
} from 'lucide-react';
import { DriverOnboardingModal } from '../auth/DriverOnboardingModal';
import { Avatar } from '../common/Avatar';
import { SignOutButton } from '../common/SignOutButton';
import { api } from '../../services/api';

interface DriverProfileModalProps {
  onClose: () => void;
}

/** Live: what the server knows. Only the payout number can be changed by the rider. */
const LiveDriverProfile: React.FC<DriverProfileModalProps> = ({ onClose }) => {
  const { driverProfile, refreshRider, showNotice } = useApp();
  const [momo, setMomo] = useState(driverProfile.momoPayoutPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.setPayoutNumber(momo);
      refreshRider();
      showNotice('Payout number saved.', 'info');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
      setBusy(false);
    }
  };

  const facts = [
    ['Phone', driverProfile.phone],
    ['Vehicle', [driverProfile.vehicleType, driverProfile.vehiclePlate].filter(Boolean).join(' • ')],
    ['Licence', driverProfile.driverLicenseNumber || 'Not on file'],
    ['Deliveries', String(driverProfile.totalDeliveries)]
  ];

  return (
    <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-4 text-white" role="dialog" aria-modal="true" aria-label="Your rider profile">
      <div className="bg-[#111111] rounded-[20px] max-w-md w-full max-h-full overflow-y-auto p-5 space-y-4 border border-[#2A2A2A]">
        <div className="flex items-center gap-3">
          <Avatar name={driverProfile.name} src={driverProfile.avatarUrl} className="w-12 h-12" />
          <h3 className="flex-1 text-base font-extrabold truncate">{driverProfile.name}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full bg-[#222222] flex items-center justify-center">
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>
        <dl className="text-xs divide-y divide-[#222222]">
          {facts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5">
              <dt className="text-[#ABABAB]">{k}</dt>
              <dd className="font-semibold text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <form onSubmit={save} className="space-y-2">
          <label htmlFor="payout-number" className="block text-xs font-bold">MoMo number we pay you on</label>
          <input
            id="payout-number"
            type="tel"
            required
            value={momo}
            onChange={(e) => setMomo(e.target.value)}
            placeholder="024 123 4567"
            className="w-full font-semibold px-3 py-3 rounded-[10px] border border-[#2A2A2A] bg-[#1A1A1A] text-sm"
          />
          {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
          <button type="submit" disabled={busy} className="w-full bg-white text-black font-extrabold py-3 rounded-[12px] text-sm disabled:opacity-50">Save number</button>
        </form>
        <p className="text-[11px] text-[#ABABAB]">To change your name, vehicle or licence, contact operations.</p>
        <SignOutButton label="Sign out" className="w-full py-3 rounded-[12px] bg-white/5 text-sm font-bold" />
      </div>
    </div>
  );
};

export const DriverProfileModal: React.FC<DriverProfileModalProps> = (props) => {
  const { isDemo } = useApp();
  return isDemo ? <DemoDriverProfile {...props} /> : <LiveDriverProfile {...props} />;
};

const DemoDriverProfile: React.FC<DriverProfileModalProps> = ({ onClose }) => {
  const { driverProfile, updateDriverProfile } = useApp();
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);

  const [name, setName] = useState<string>(driverProfile.name);
  const [payoutPhone, setPayoutPhone] = useState<string>(driverProfile.momoPayoutPhone);
  const [network, setNetwork] = useState<'MTN MoMo' | 'Telecel Cash' | 'AT Money'>(
    driverProfile.momoNetwork
  );
  const [emergencyContact, setEmergencyContact] = useState<string>(
    driverProfile.emergencyContact
  );
  const [saved, setSaved] = useState<boolean>(false);

  const handleSave = () => {
    updateDriverProfile({
      name,
      momoPayoutPhone: payoutPhone,
      momoNetwork: network,
      emergencyContact
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none animate-fadeIn text-white">
      <div className="bg-[#111111] rounded-[20px] max-w-md w-full p-5 space-y-4 shadow-2xl border border-[#2A2A2A] animate-scaleIn">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#222222] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#222222] text-white flex items-center justify-center border border-[#333333]">
              <Bike className="w-5 h-5 text-[#06C167]" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">Driver Partner Profile</h3>
              <p className="text-[10px] text-[#ABABAB]">Accra Fleet • {driverProfile.tier}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#222222] flex items-center justify-center text-[#ABABAB] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card */}
        <div className="p-3.5 rounded-[12px] bg-[#1A1A1A] border border-[#2A2A2A] flex items-center gap-3">
          <img
            src={driverProfile.avatarUrl}
            alt={driverProfile.name}
            className="w-12 h-12 rounded-full object-cover border border-[#333333]"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold text-white">{driverProfile.name}</h4>
              <span className="text-[9px] font-extrabold bg-[#06C167] text-black px-1.5 py-0.2 rounded">
                Verified Rider
              </span>
            </div>
            <p className="text-[11px] text-[#ABABAB]">
              {driverProfile.vehicleType} • {driverProfile.vehiclePlate}
            </p>
            <div className="flex items-center gap-2 mt-1 text-[10px] text-[#ABABAB]">
              <span className="text-white font-bold">★ {driverProfile.rating}</span>
              <span>•</span>
              <span>{driverProfile.totalDeliveries} Completed Trips</span>
            </div>
          </div>
        </div>

        {/* Form Details */}
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-[#ABABAB] mb-1">Rider Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#2A2A2A] bg-[#1A1A1A] text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#ABABAB] mb-1">
              Ghana DVLA License Number
            </label>
            <input
              type="text"
              value={driverProfile.driverLicenseNumber}
              disabled
              className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#2A2A2A] bg-[#0A0A0A] text-[#ABABAB] cursor-not-allowed"
            />
          </div>

          {/* MoMo Payout Account */}
          <div className="p-3 bg-[#1A1A1A] rounded-[10px] border border-[#2A2A2A] space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
              <Wallet className="w-3.5 h-3.5 text-[#06C167]" />
              <span>Daily MoMo Payout Account</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['MTN MoMo', 'Telecel Cash', 'AT Money'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetwork(net)}
                  className={`py-1.5 px-2 rounded-[6px] text-[10px] font-bold border transition-all ${
                    network === net
                      ? 'border-[#06C167] bg-[#06C167]/10 text-white'
                      : 'border-[#2A2A2A] bg-[#111111] text-[#ABABAB]'
                  }`}
                >
                  {net}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={payoutPhone}
              onChange={(e) => setPayoutPhone(e.target.value)}
              placeholder="050 987 6543"
              className="w-full font-semibold px-3 py-2 rounded-[6px] border border-[#2A2A2A] bg-[#111111] text-white focus:outline-none text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#ABABAB] mb-1">
              Emergency Contact (Ghana)
            </label>
            <input
              type="text"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#2A2A2A] bg-[#1A1A1A] text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Save CTA */}
        <button
          onClick={handleSave}
          className="w-full bg-white text-black font-extrabold py-3 rounded-[12px] text-xs flex items-center justify-center gap-2 apple-press shadow-md"
        >
          {saved ? (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Driver Profile Saved!</span>
            </>
          ) : (
            <span>Save Payout & Profile Details</span>
          )}
        </button>

        {/* Onboard New Driver / Register */}
        <button
          type="button"
          onClick={() => setShowOnboarding(true)}
          className="w-full py-2.5 rounded-[12px] bg-white/5 hover:bg-white/10 text-white text-xs font-bold apple-press flex items-center justify-center gap-1.5 border border-white/10"
        >
          <UserPlus className="w-3.5 h-3.5 text-[#34C759]" />
          <span>Register New Dispatch Rider (Ghana Card)</span>
        </button>
      </div>

      {showOnboarding && (
        <DriverOnboardingModal onClose={() => setShowOnboarding(false)} />
      )}
    </div>
  );
};
