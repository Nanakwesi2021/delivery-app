import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, ChefHat, Clock, Bell, Printer, ShieldCheck, Check, Volume2, Flame } from 'lucide-react';

interface ChefProfileModalProps {
  onClose: () => void;
}

export const ChefProfileModal: React.FC<ChefProfileModalProps> = ({ onClose }) => {
  const { chefProfile, updateChefProfile, isDemo, orders } = useApp();
  const today = new Date().toDateString();
  const preparedToday = isDemo
    ? chefProfile.ordersCookedToday
    : orders.filter((o) => o.readyAt && new Date(o.readyAt).toDateString() === today).length;

  const [name, setName] = useState<string>(chefProfile.name);
  const [station, setStation] = useState<string>(chefProfile.station);
  const [targetMins, setTargetMins] = useState<number>(chefProfile.targetPrepTimeMinutes);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(chefProfile.soundAlertsEnabled);
  const [autoPrint, setAutoPrint] = useState<boolean>(chefProfile.autoPrintTickets);
  const [saved, setSaved] = useState<boolean>(false);

  const handleSave = () => {
    updateChefProfile({
      name,
      station,
      targetPrepTimeMinutes: targetMins,
      soundAlertsEnabled: soundEnabled,
      autoPrintTickets: autoPrint
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none animate-fadeIn">
      <div className="bg-white rounded-[20px] max-w-md w-full p-5 space-y-4 shadow-2xl border border-neutral-200 animate-scaleIn">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center">
              <ChefHat className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#000000]">Kitchen Chef Profile</h3>
              <p className="text-[10px] text-[#545454]">{chefProfile.branch}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black hover:bg-[#EAEAEA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card */}
        <div className="p-3.5 rounded-[12px] bg-[#F6F6F6] border border-[#F0F0F0] flex items-center gap-3">
          <img
            src={chefProfile.avatarUrl}
            alt={chefProfile.name}
            className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-xs"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold text-[#000000] truncate">{chefProfile.name}</h4>
              <span className="text-[9px] font-extrabold bg-black text-white px-1.5 py-0.2 rounded-[4px]">
                Head Chef
              </span>
            </div>
            <p className="text-[11px] text-[#545454]">{chefProfile.shiftHours}</p>
            <span className="text-[10px] text-[#06C167] font-semibold flex items-center gap-0.5 mt-0.5">
              <Flame className="w-3 h-3" /> {preparedToday} orders prepared today
            </span>
          </div>
        </div>

        {/* Inputs */}
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-[#545454] mb-1">Chef Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-[#000000] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#545454] mb-1">Kitchen Station</label>
            <input
              type="text"
              value={station}
              onChange={(e) => setStation(e.target.value)}
              className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-[#000000] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#545454] mb-1">
              Target Order Prep SLA (Minutes)
            </label>
            <input
              type="number"
              value={targetMins}
              onChange={(e) => setTargetMins(Number(e.target.value))}
              className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-[#000000] focus:outline-none"
            />
          </div>

          {/* Audio Alert Toggle */}
          <div className="flex items-center justify-between p-3 rounded-[8px] bg-[#F6F6F6] border border-[#F0F0F0]">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-black" />
              <div>
                <p className="font-bold text-[#000000]">Audio Order Chime Alert</p>
                <p className="text-[10px] text-[#545454]">Rings until a new order is accepted</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label="Sound for new orders"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`w-10 h-6 rounded-full transition-colors flex items-center px-1 ${
                soundEnabled ? 'bg-black' : 'bg-[#ABABAB]'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  soundEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Thermal ticket printer: no printer is connected yet, so only the demo shows it */}
          {isDemo && <div className="flex items-center justify-between p-3 rounded-[8px] bg-[#F6F6F6] border border-[#F0F0F0]">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-black" />
              <div>
                <p className="font-bold text-[#000000]">Auto-Print Kitchen Slip</p>
                <p className="text-[10px] text-[#545454]">ESC/POS kitchen printer connected</p>
              </div>
            </div>
            <button
              onClick={() => setAutoPrint(!autoPrint)}
              className={`w-10 h-6 rounded-full transition-colors flex items-center px-1 ${
                autoPrint ? 'bg-black' : 'bg-[#ABABAB]'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  autoPrint ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>}
        </div>

        {/* Save CTA */}
        <button
          onClick={handleSave}
          className="w-full bg-[#000000] text-white font-bold py-3 rounded-[8px] text-xs flex items-center justify-center gap-2 active:scale-98"
        >
          {saved ? (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Settings Updated!</span>
            </>
          ) : (
            <span>Save Kitchen Preferences</span>
          )}
        </button>
      </div>
    </div>
  );
};
