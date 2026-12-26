import React, { useState } from 'react';
import { Utensils, MapPin, Bell, Download, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { api } from '../../../services/api';
import { errorText } from '../../../services/account';
import { SubScreen, Card, Field, Button, Toggle, downloadFile } from './ui';
import type { ScreenProps } from './types';

const COMMON_ALLERGENS = ['Peanuts', 'Tree nuts', 'Shellfish', 'Fish', 'Eggs', 'Milk', 'Gluten', 'Soy', 'Sesame'];

const STEPS = [
  { key: 'food', title: 'Food allergies & diet', icon: <Utensils className="w-6 h-6" /> },
  { key: 'location', title: 'Your location', icon: <MapPin className="w-6 h-6" /> },
  { key: 'messages', title: 'Messages from us', icon: <Bell className="w-6 h-6" /> },
  { key: 'data', title: 'Your data', icon: <Download className="w-6 h-6" /> }
] as const;

export const PrivacyCheckupScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { customerProfile, updateCustomerProfile, isDemo } = useApp();
  const [step, setStep] = useState(0);
  const [notes, setNotes] = useState(customerProfile.dietaryNotes || '');
  const [cutlery, setCutlery] = useState(!!customerProfile.cutleryPreference);
  const [orderUpdates, setOrderUpdates] = useState(customerProfile.orderUpdates !== false);
  const [marketing, setMarketing] = useState(!!customerProfile.marketingOptIn);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const chosen = new Set(
    notes
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const toggleAllergen = (a: string) => {
    const parts = notes.split(',').map((s) => s.trim()).filter(Boolean);
    const has = parts.some((p) => p.toLowerCase() === a.toLowerCase());
    const next = has ? parts.filter((p) => p.toLowerCase() !== a.toLowerCase()) : [...parts, a];
    setNotes(next.join(', '));
  };

  const next = () => {
    if (step === 0) updateCustomerProfile({ dietaryNotes: notes.trim(), cutleryPreference: cutlery });
    if (step === 2) updateCustomerProfile({ orderUpdates, marketingOptIn: marketing });
    if (step === STEPS.length - 1) {
      updateCustomerProfile({ privacyCheckupAt: new Date().toISOString() });
      setDone(true);
      return;
    }
    setStep(step + 1);
  };

  const exportData = async () => {
    setExporting(true);
    setExportMsg(null);
    try {
      const data = isDemo ? { profile: customerProfile, note: 'Demo mode: data stored on this device only.' } : await api.getMyData();
      downloadFile(`freshbite-my-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
      setExportMsg('Downloaded. The file has your profile, orders, people, groups, wallet and messages.');
    } catch (e) {
      setExportMsg(errorText(e, 'Could not download your data. Try again.'));
    } finally {
      setExporting(false);
    }
  };

  if (done) {
    return (
      <SubScreen title="Privacy checkup" onBack={onBack}>
        <div className="text-center py-10 space-y-4">
          <CheckCircle2 className="w-16 h-16 text-[#34C759] mx-auto" aria-hidden />
          <div>
            <h3 className="text-[22px] font-black text-black">You're all set</h3>
            <p className="text-[14px] text-[#6E6E73] mt-1 max-w-sm mx-auto">
              Your choices are saved to your account and apply on every device. Run the checkup again any time.
            </p>
          </div>
          <div className="max-w-xs mx-auto">
            <Button onClick={onBack}>Back to Profile</Button>
          </div>
        </div>
      </SubScreen>
    );
  }

  const s = STEPS[step];

  return (
    <SubScreen
      title="Privacy checkup"
      onBack={step === 0 ? onBack : () => setStep(step - 1)}
      footer={<Button onClick={next}>{step === STEPS.length - 1 ? 'Finish' : 'Save and continue'}</Button>}
    >
      {/* Progress */}
      <div className="flex gap-1.5" role="img" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((x, i) => (
          <span key={x.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-forest' : 'bg-black/10'}`} />
        ))}
      </div>

      <div className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-full bg-[#F3F3F5] flex items-center justify-center text-black shrink-0">{s.icon}</span>
        <div>
          <p className="text-[12px] font-bold text-[#6E6E73] uppercase tracking-wide">
            Step {step + 1} of {STEPS.length}
          </p>
          <h3 className="text-[20px] font-black text-black leading-tight">{s.title}</h3>
        </div>
      </div>

      {s.key === 'food' && (
        <div className="space-y-4">
          <p className="text-[14px] text-[#3A3A3C] leading-relaxed">
            Anything you add here is printed on the kitchen ticket for <strong>every</strong> order, so the chef sees it before cooking.
          </p>
          <div className="flex flex-wrap gap-2">
            {COMMON_ALLERGENS.map((a) => {
              const on = chosen.has(a.toLowerCase());
              return (
                <button
                  key={a}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleAllergen(a)}
                  className={`px-3.5 min-h-[40px] rounded-full text-[14px] font-semibold border ${
                    on ? 'bg-forest text-white border-forest' : 'bg-white text-black border-black/15'
                  }`}
                >
                  {a}
                </button>
              );
            })}
          </div>
          <Field
            label="Allergies or diet notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
            placeholder="e.g. No peanuts, mild spice only, halal"
          />
          <Card className="p-4 flex items-center justify-between gap-4">
            <span>
              <span className="block text-[15px] font-semibold text-black">Include cutlery & napkins</span>
              <span className="block text-[13px] text-[#6E6E73]">Leave off to cut plastic waste</span>
            </span>
            <Toggle label="Include cutlery" checked={cutlery} onChange={setCutlery} />
          </Card>
        </div>
      )}

      {s.key === 'location' && (
        <div className="space-y-3 text-[14px] text-[#3A3A3C] leading-relaxed">
          <Card className="p-4 space-y-2">
            <p className="font-bold text-black text-[15px]">What we use</p>
            <p>The pin you drop for each delivery address. Your phone's GPS is only used when you tap “Use my location”.</p>
          </Card>
          <Card className="p-4 space-y-2">
            <p className="font-bold text-black text-[15px]">Who sees it</p>
            <p>Your rider sees your drop-off pin and address only while they're delivering your order. The kitchen sees your address, not your live location.</p>
          </Card>
          <Card className="p-4 space-y-2">
            <p className="font-bold text-black text-[15px]">Riders' location</p>
            <p>You see your rider on the map from pickup until delivery. Nobody can follow you or them outside a delivery.</p>
          </Card>
          <button type="button" onClick={() => go('addresses')} className="text-[14px] font-bold text-[#0062CC]">
            Manage saved places
          </button>
        </div>
      )}

      {s.key === 'messages' && (
        <div className="space-y-3">
          <Card className="p-4 flex items-center justify-between gap-4">
            <span>
              <span className="block text-[15px] font-semibold text-black">Order updates</span>
              <span className="block text-[13px] text-[#6E6E73]">Confirmed, on the way and delivered, in your Inbox</span>
            </span>
            <Toggle label="Order updates" checked={orderUpdates} onChange={setOrderUpdates} />
          </Card>
          <Card className="p-4 flex items-center justify-between gap-4">
            <span>
              <span className="block text-[15px] font-semibold text-black">Offers and new dishes</span>
              <span className="block text-[13px] text-[#6E6E73]">Promo codes and menu news. Off unless you turn it on.</span>
            </span>
            <Toggle label="Offers and new dishes" checked={marketing} onChange={setMarketing} />
          </Card>
          <p className="text-[12px] text-[#6E6E73]">Cancellations, refunds and replies from our team always reach your Inbox.</p>
        </div>
      )}

      {s.key === 'data' && (
        <div className="space-y-4 text-[14px] text-[#3A3A3C] leading-relaxed">
          <p>
            Under Ghana's Data Protection Act, 2012 (Act 843) you can get a copy of the personal data we hold about you, or ask us to delete it.
          </p>
          <Button variant="secondary" onClick={exportData} busy={exporting}>
            <Download className="w-4 h-4" aria-hidden /> Download my data
          </Button>
          {exportMsg && <p className="text-[13px] text-[#3A3A3C]" role="status">{exportMsg}</p>}
          <button type="button" onClick={() => go('manage')} className="text-[14px] font-bold text-red-600">
            Delete my account
          </button>
        </div>
      )}
    </SubScreen>
  );
};
