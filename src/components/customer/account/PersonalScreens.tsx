import React, { useState } from 'react';
import { Bell, Briefcase, Check, Home, MapPin, Plus, Smartphone, Trash2, UserCog, Utensils, Wallet } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { LocationSelectorModal } from '../LocationSelectorModal';
import { AVATARS, AvatarArt } from './AvatarArt';
import { Button, Card, EmptyState, Field, Row, RowList, SectionTitle, SubScreen, Toggle } from './ui';
import type { ScreenProps } from './types';

/** "Save changes" that turns into a short confirmation. */
function useSaved() {
  const [saved, setSaved] = useState(false);
  return {
    saved,
    flash: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };
}

const SaveButton: React.FC<{ saved: boolean; disabled?: boolean; onClick: () => void }> = ({ saved, disabled, onClick }) => (
  <Button onClick={onClick} disabled={!saved && disabled} variant={saved ? 'green' : 'primary'}>
    {saved ? 'Saved' : 'Save changes'}
  </Button>
);

export const ProfileDetailsScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { customerProfile, updateCustomerProfile } = useApp();
  const [name, setName] = useState(customerProfile.name);
  const [email, setEmail] = useState(customerProfile.email || '');
  const { saved, flash } = useSaved();
  const avatar = customerProfile.avatar || 'burger';

  const emailOk = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const dirty = name.trim() !== customerProfile.name || email.trim() !== (customerProfile.email || '');

  return (
    <SubScreen
      title="Profile Details"
      onBack={onBack}
      footer={
        dirty || saved ? (
          <SaveButton
            saved={saved}
            disabled={name.trim().length < 2 || !emailOk}
            onClick={() => {
              updateCustomerProfile({ name: name.trim(), email: email.trim() });
              flash();
            }}
          />
        ) : undefined
      }
    >
      <section>
        <SectionTitle>Your picture</SectionTitle>
        <div className="grid grid-cols-4 gap-3" role="radiogroup" aria-label="Your picture">
          {AVATARS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={avatar === a.id}
              aria-label={a.name}
              onClick={() => updateCustomerProfile({ avatar: a.id })}
              className={`relative rounded-[20px] apple-press ${avatar === a.id ? 'ring-[3px] ring-forest ring-offset-2' : ''}`}
            >
              <AvatarArt id={a.id} className="w-full rounded-[20px]" />
              {avatar === a.id && (
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-forest text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" aria-hidden />
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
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
        <Field label="Phone" value={customerProfile.phone} readOnly disabled hint="Your phone number is how you sign in. Contact Support to change it." />
      </section>

      <Card className="px-4">
        <Row icon={<UserCog className="w-6 h-6" />} title="Manage account" subtitle="Download your data or delete your account" onClick={() => go('manage')} />
      </Card>
    </SubScreen>
  );
};

export const AddressesScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const { customerProfile, updateCustomerProfile } = useApp();
  const [picker, setPicker] = useState(false);
  const places = customerProfile.savedAddresses;

  const setDefault = (address: string, lat?: number, lng?: number) =>
    updateCustomerProfile({
      defaultAddress: address,
      defaultLocation: lat !== undefined && lng !== undefined ? { lat, lng } : customerProfile.defaultLocation,
      savedAddresses: places.map((a) => ({ ...a, isDefault: a.address === address }))
    });

  return (
    <SubScreen title="Addresses" onBack={onBack} footer={places.length ? <Button onClick={() => setPicker(true)}>Add an address</Button> : undefined}>
      {places.length === 0 ? (
        <EmptyState
          icon={<MapPin className="w-6 h-6" />}
          title="No saved addresses"
          body="Save Home and Work to check out faster. You drop a pin on the map so your rider finds the door."
          action={
            <Button onClick={() => setPicker(true)}>
              <Plus className="w-4 h-4" aria-hidden /> Add an address
            </Button>
          }
        />
      ) : (
        <section>
          <Card className="px-4">
            <RowList>
              {places.map((a) => {
                const isDefault = customerProfile.defaultAddress === a.address;
                const label = a.label.toLowerCase();
                const Icon = label.includes('home') ? Home : label.includes('work') ? Briefcase : MapPin;
                return (
                  <div key={a.id} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <Row
                        icon={<Icon className="w-6 h-6" />}
                        title={
                          <span className="flex items-center gap-2">
                            {a.label}
                            {isDefault && <span className="text-[10px] font-black bg-forest text-white px-2 py-0.5 rounded-full uppercase">Default</span>}
                          </span>
                        }
                        subtitle={
                          <>
                            <span className="block truncate">{a.address}</span>
                            {a.lat === undefined && <span className="block text-amber-700">No map pin. Tap to use, then add a pin at checkout</span>}
                          </>
                        }
                        onClick={() => setDefault(a.address, a.lat, a.lng)}
                        chevron={false}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCustomerProfile({ savedAddresses: places.filter((x) => x.id !== a.id) })}
                      aria-label={`Remove ${a.label}`}
                      className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </RowList>
          </Card>
          <p className="text-[12px] text-[#6E6E73] mt-2">Tap an address to make it your default for delivery.</p>
        </section>
      )}
      {picker && <LocationSelectorModal onClose={() => setPicker(false)} />}
    </SubScreen>
  );
};

const PAY_LABEL = { momo: 'Mobile Money', card: 'Card', cash: 'Cash on delivery' } as const;

export const PreferencesScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { customerProfile, updateCustomerProfile } = useApp();
  const [notes, setNotes] = useState(customerProfile.dietaryNotes || '');
  const { saved, flash } = useSaved();
  const dirty = notes.trim() !== (customerProfile.dietaryNotes || '');

  return (
    <SubScreen
      title="Preferences"
      onBack={onBack}
      footer={
        dirty || saved ? (
          <SaveButton
            saved={saved}
            onClick={() => {
              updateCustomerProfile({ dietaryNotes: notes.trim() });
              flash();
            }}
          />
        ) : undefined
      }
    >
      <section className="space-y-3">
        <SectionTitle>Food & packaging</SectionTitle>
        <Card className="px-4">
          <Row
            icon={<Utensils className="w-6 h-6" />}
            title="Include cutlery & napkins"
            subtitle="Leave off to cut plastic waste"
            trailing={<Toggle label="Include cutlery" checked={!!customerProfile.cutleryPreference} onChange={(v) => updateCustomerProfile({ cutleryPreference: v })} />}
          />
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
        <SectionTitle>Messages</SectionTitle>
        <Card className="px-4">
          <RowList>
            <Row
              icon={<Bell className="w-6 h-6" />}
              title="Order updates in Inbox"
              trailing={<Toggle label="Order updates" checked={customerProfile.orderUpdates !== false} onChange={(v) => updateCustomerProfile({ orderUpdates: v })} />}
            />
            <Row
              icon={<Bell className="w-6 h-6" />}
              title="Offers and new dishes"
              trailing={<Toggle label="Offers" checked={!!customerProfile.marketingOptIn} onChange={(v) => updateCustomerProfile({ marketingOptIn: v })} />}
            />
          </RowList>
        </Card>
      </section>

      <section>
        <SectionTitle>Display</SectionTitle>
        <Card className="px-4">
          <Row
            icon={<Smartphone className="w-6 h-6" />}
            title="Simple mode"
            subtitle="Bigger text and buttons across the app"
            trailing={<Toggle label="Simple mode" checked={!!customerProfile.simpleMode} onChange={(v) => updateCustomerProfile({ simpleMode: v })} />}
          />
        </Card>
      </section>

      <section>
        <SectionTitle>Payment</SectionTitle>
        <Card className="px-4">
          <Row icon={<Wallet className="w-6 h-6" />} title="Preferred payment" subtitle={PAY_LABEL[customerProfile.favoritePayment || 'momo']} onClick={() => go('wallet')} />
        </Card>
      </section>
    </SubScreen>
  );
};
