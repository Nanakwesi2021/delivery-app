import React, { useState } from 'react';
import { Home, Briefcase, MapPin, Plus, Trash2, Check, Wallet, Smartphone, Bell, Utensils } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { LocationSelectorModal } from '../LocationSelectorModal';
import { SubScreen, SectionTitle, Card, Row, RowList, Field, Button, Toggle } from './ui';
import type { ScreenProps } from './types';

const PAY_LABEL = { momo: 'Mobile Money', card: 'Card', cash: 'Cash on delivery' } as const;

export const SettingsScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { customerProfile, updateCustomerProfile } = useApp();
  const [name, setName] = useState(customerProfile.name);
  const [email, setEmail] = useState(customerProfile.email || '');
  const [notes, setNotes] = useState(customerProfile.dietaryNotes || '');
  const [saved, setSaved] = useState(false);
  const [picker, setPicker] = useState(false);

  const emailOk = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const dirty =
    name.trim() !== customerProfile.name || email.trim() !== (customerProfile.email || '') || notes.trim() !== (customerProfile.dietaryNotes || '');

  const save = () => {
    updateCustomerProfile({ name: name.trim(), email: email.trim(), dietaryNotes: notes.trim() });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const places = customerProfile.savedAddresses;
  const setDefault = (address: string, lat?: number, lng?: number) =>
    updateCustomerProfile({
      defaultAddress: address,
      defaultLocation: lat !== undefined && lng !== undefined ? { lat, lng } : customerProfile.defaultLocation,
      savedAddresses: places.map((a) => ({ ...a, isDefault: a.address === address }))
    });
  const remove = (id: string) => updateCustomerProfile({ savedAddresses: places.filter((a) => a.id !== id) });

  return (
    <SubScreen
      title="Settings"
      onBack={onBack}
      footer={
        dirty || saved ? (
          <Button onClick={save} disabled={!saved && (name.trim().length < 2 || !emailOk)} variant={saved ? 'green' : 'primary'}>
            {saved ? (
              <>
                <Check className="w-4 h-4" aria-hidden /> Saved
              </>
            ) : (
              'Save changes'
            )}
          </Button>
        ) : undefined
      }
    >
      <section className="space-y-3">
        <SectionTitle>Profile</SectionTitle>
        <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
        <Field
          label="Email for receipts"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          error={emailOk ? null : 'Enter a valid email or leave it empty.'}
        />
        <Field label="Phone" value={customerProfile.phone} readOnly disabled hint="Your phone number is how you sign in. Contact Help to change it." />
      </section>

      <section>
        <SectionTitle
          action={
            <button type="button" onClick={() => setPicker(true)} className="text-[14px] font-bold text-[#007AFF] flex items-center gap-1">
              <Plus className="w-4 h-4" aria-hidden /> Add place
            </button>
          }
        >
          Saved places
        </SectionTitle>
        {places.length === 0 ? (
          <Card className="p-4">
            <p className="text-[14px] text-[#6E6E73]">Save Home and Work to check out faster. You'll drop a pin on the map so your rider finds the door.</p>
          </Card>
        ) : (
          <Card className="px-4">
            <RowList>
              {places.map((a) => {
                const isDefault = customerProfile.defaultAddress === a.address;
                const label = a.label.toLowerCase();
                return (
                  <div key={a.id} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <Row
                        icon={label.includes('home') ? <Home className="w-6 h-6" /> : label.includes('work') ? <Briefcase className="w-6 h-6" /> : <MapPin className="w-6 h-6" />}
                        title={
                          <span className="flex items-center gap-2">
                            {a.label}
                            {isDefault && <span className="text-[10px] font-black bg-black text-white px-2 py-0.5 rounded-full uppercase">Default</span>}
                          </span>
                        }
                        subtitle={
                          <>
                            <span className="block truncate">{a.address}</span>
                            {a.lat === undefined && <span className="block text-amber-700">No map pin — tap to use, then add a pin at checkout</span>}
                          </>
                        }
                        onClick={() => setDefault(a.address, a.lat, a.lng)}
                        chevron={false}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(a.id)}
                      aria-label={`Remove ${a.label}`}
                      className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-[#AEAEB2] hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </RowList>
          </Card>
        )}
        <p className="text-[12px] text-[#8E8E93] mt-2">Tap a place to make it your default delivery address.</p>
      </section>

      <section className="space-y-3">
        <SectionTitle>Food & packaging</SectionTitle>
        <Card className="p-4 flex items-center justify-between gap-4">
          <span className="flex items-center gap-4">
            <Utensils className="w-6 h-6 shrink-0" aria-hidden />
            <span>
              <span className="block text-[15px] font-semibold text-black">Include cutlery & napkins</span>
              <span className="block text-[13px] text-[#6E6E73]">Leave off to cut plastic waste</span>
            </span>
          </span>
          <Toggle label="Include cutlery" checked={!!customerProfile.cutleryPreference} onChange={(v) => updateCustomerProfile({ cutleryPreference: v })} />
        </Card>
        <Field
          label="Allergies & diet"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={300}
          placeholder="e.g. No peanuts, mild spice only"
          hint="Printed on the kitchen ticket for every order."
        />
      </section>

      <section>
        <SectionTitle>App</SectionTitle>
        <Card className="px-4">
          <RowList>
            <Row
              icon={<Smartphone className="w-6 h-6" />}
              title="Simple mode"
              subtitle="Bigger text and buttons"
              trailing={<Toggle label="Simple mode" checked={!!customerProfile.simpleMode} onChange={(v) => updateCustomerProfile({ simpleMode: v })} />}
            />
            <Row
              icon={<Bell className="w-6 h-6" />}
              title="Order updates in Inbox"
              trailing={
                <Toggle label="Order updates" checked={customerProfile.orderUpdates !== false} onChange={(v) => updateCustomerProfile({ orderUpdates: v })} />
              }
            />
            <Row
              icon={<Bell className="w-6 h-6" />}
              title="Offers and new dishes"
              trailing={<Toggle label="Offers" checked={!!customerProfile.marketingOptIn} onChange={(v) => updateCustomerProfile({ marketingOptIn: v })} />}
            />
            <Row icon={<Wallet className="w-6 h-6" />} title="Preferred payment" subtitle={PAY_LABEL[customerProfile.favoritePayment || 'momo']} onClick={() => go('wallet')} />
          </RowList>
        </Card>
      </section>

      {picker && <LocationSelectorModal onClose={() => setPicker(false)} />}
    </SubScreen>
  );
};
