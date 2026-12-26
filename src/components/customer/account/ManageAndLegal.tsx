import React, { useState } from 'react';
import { Phone, ShieldCheck, Download, Trash2, FileText, Lock, RotateCcw, Scale, ExternalLink } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { api } from '../../../services/api';
import { errorText } from '../../../services/account';
import { SubScreen, SectionTitle, Card, Row, RowList, Button, Sheet, Field, downloadFile } from './ui';
import type { ScreenProps } from './types';

export const ManageAccountScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const { customerProfile, isDemo, signOut } = useApp();
  const [exporting, setExporting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const exportData = async () => {
    setExporting(true);
    setMsg(null);
    try {
      const data = isDemo ? { profile: customerProfile, note: 'Demo mode: data stored on this device only.' } : await api.getMyData();
      downloadFile(`freshbite-my-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
      setMsg('Your data was downloaded.');
    } catch (e) {
      setMsg(errorText(e, 'Could not download your data.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <SubScreen title="Manage account" onBack={onBack}>
      <section>
        <SectionTitle>Sign-in & security</SectionTitle>
        <Card className="px-4">
          <RowList>
            <Row icon={<Phone className="w-6 h-6" />} title="Phone number" subtitle={customerProfile.phone || '—'} />
            <Row icon={<ShieldCheck className="w-6 h-6" />} title="One-time SMS codes" subtitle="You sign in with a code sent to your phone. There is no password to lose." />
          </RowList>
        </Card>
      </section>

      <section>
        <SectionTitle>Your data</SectionTitle>
        <Card className="px-4">
          <RowList>
            <Row icon={<Download className="w-6 h-6" />} title="Download my data" subtitle="Profile, orders, people, groups, wallet and messages" onClick={exportData} />
          </RowList>
        </Card>
        {exporting && <p className="text-[13px] text-[#6E6E73] mt-2">Preparing your file…</p>}
        {msg && <p className="text-[13px] text-[#3A3A3C] mt-2" role="status">{msg}</p>}
      </section>

      <div className="space-y-3">
        {!isDemo && (
          <Button variant="secondary" onClick={signOut}>
            Sign out
          </Button>
        )}
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <Trash2 className="w-4 h-4" aria-hidden /> Delete my account
        </Button>
      </div>

      {confirm && <DeleteSheet onClose={() => setConfirm(false)} />}
    </SubScreen>
  );
};

const DeleteSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { isDemo, signOut, showNotice, account } = useApp();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const del = async () => {
    setBusy(true);
    setError(null);
    try {
      if (isDemo) {
        localStorage.clear();
        location.reload();
        return;
      }
      await api.deleteMyAccount();
      signOut();
      showNotice('Your account and personal data have been deleted.', 'info');
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Delete your account?"
      onClose={onClose}
      footer={
        <div className="space-y-2">
          {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
          <Button variant="danger" onClick={del} busy={busy} disabled={typed.trim().toUpperCase() !== 'DELETE'}>
            Permanently delete
          </Button>
        </div>
      }
    >
      <p className="text-[14px] text-[#3A3A3C] leading-relaxed">
        This removes your profile, saved places, people, groups, messages and help requests, and signs you out everywhere. It can't be undone.
        {account && account.walletBalance > 0 ? ` Your ${account.walletBalance.toFixed(2)} GHS of FreshBite Cash will be lost.` : ''} We keep past order amounts
        for tax and accounting, without your name, phone or address.
      </p>
      <Field label='Type DELETE to confirm' value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" />
    </Sheet>
  );
};

const TERMS_URL = import.meta.env.VITE_TERMS_URL as string | undefined;
const PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL as string | undefined;

type Doc = 'privacy' | 'terms' | 'refunds' | 'licences' | null;

export const LegalScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const { storeConfig } = useApp();
  const [doc, setDoc] = useState<Doc>(null);
  const contact = storeConfig?.support?.email || storeConfig?.support?.phone || 'the Support tab';

  if (doc) {
    const title = { privacy: 'Privacy notice', terms: 'Terms of use', refunds: 'Cancellations & refunds', licences: 'Open-source licences' }[doc];
    return (
      <SubScreen title={title} onBack={() => setDoc(null)}>
        <div className="space-y-4 text-[14px] text-[#3A3A3C] leading-relaxed">
          {doc === 'privacy' && (
            <>
              <p>FreshBite collects only what it needs to cook and deliver your food, under Ghana's Data Protection Act, 2012 (Act 843).</p>
              <Block title="What we keep">
                Your name, phone number, optional email, delivery addresses and map pins, orders, allergy and food notes, people and groups you save, business details you
                add, FreshBite Cash activity, Inbox messages and help requests.
              </Block>
              <Block title="Who sees it">
                The kitchen sees your name, order and notes. Your rider sees your name, drop-off address, pin and phone (or the recipient's) during your delivery.
                Payments are handled by Paystack; we never see your card number or MoMo PIN. SMS codes are sent through our SMS provider.
              </Block>
              <Block title="Location">
                We use the pin you set for each address. Your phone's GPS is used only when you tap “Use my location”. Riders' locations are shared with you only during
                your delivery.
              </Block>
              <Block title="How long we keep it">
                Inbox messages for 12 months. Orders and payments for as long as tax and accounting rules ask. SMS codes and sign-in checks for up to 48 hours. When you delete
                your account your details go straight away, and encrypted backups that still hold them are gone within about a month.
              </Block>
              <Block title="Your rights">
                Download a copy of your data or delete your account any time in Profile › Manage account. To correct something or ask a question, contact{' '}
                {contact}.
              </Block>
              <Block title="Ratings, gifts and groups">
                Riders can rate a delivery and you see the average on your profile. People in a group checkout see each other's names and dishes. Whoever opens your
                gift card sees your name and message.
              </Block>
            </>
          )}
          {doc === 'terms' && (
            <>
              <Block title="Ordering">Prices, fees and promo discounts are confirmed by our server when you place an order. The total you see at checkout is what you pay.</Block>
              <Block title="Payment">Card and Mobile Money orders go to the kitchen once payment is confirmed. Cash orders are paid to the rider on delivery.</Block>
              <Block title="FreshBite Cash">Credit from invites, refunds and gift cards. It has no cash value, can't be transferred and is used only on FreshBite orders.</Block>
              <Block title="Gift cards">
                A gift card is added in full to the wallet of the first person who enters its code. Keep the code private: we can't tell who should have had it.
              </Block>
              <Block title="Invites">Invite rewards are for real new customers. We may withhold rewards that look like abuse, such as self-invites.</Block>
              <Block title="Food & allergies">Tell us about allergies in Preferences. Our kitchen handles common allergens, so we can't guarantee any dish is allergen-free.</Block>
            </>
          )}
          {doc === 'refunds' && (
            <>
              <Block title="Before the kitchen accepts">You can cancel from the tracking screen. Any FreshBite Cash used comes straight back to your wallet.</Block>
              <Block title="After that">Send a request under Help with your order. If something was missing or wrong, we'll put it right.</Block>
              <Block title="If we cancel">If the kitchen or our team cancels your order, FreshBite Cash is returned automatically and we'll arrange a refund of anything you paid.</Block>
            </>
          )}
          {doc === 'licences' && (
            <>
              <Block title="Maps">Map data © OpenStreetMap contributors, available under the Open Database License (ODbL). Routing by OSRM.</Block>
              <Block title="Software">Built with React, Leaflet (BSD-2-Clause), Lucide icons (ISC), Tailwind CSS (MIT) and Socket.IO (MIT).</Block>
            </>
          )}
        </div>
      </SubScreen>
    );
  }

  return (
    <SubScreen title="Legal" onBack={onBack}>
      <Card className="px-4">
        <RowList>
          <Row
            icon={<Lock className="w-6 h-6" />}
            title="Privacy notice"
            href={PRIVACY_URL}
            onClick={PRIVACY_URL ? undefined : () => setDoc('privacy')}
            trailing={PRIVACY_URL ? <ExternalLink className="w-4 h-4 text-[#AEAEB2]" aria-hidden /> : undefined}
          />
          <Row
            icon={<FileText className="w-6 h-6" />}
            title="Terms of use"
            href={TERMS_URL}
            onClick={TERMS_URL ? undefined : () => setDoc('terms')}
            trailing={TERMS_URL ? <ExternalLink className="w-4 h-4 text-[#AEAEB2]" aria-hidden /> : undefined}
          />
          <Row icon={<RotateCcw className="w-6 h-6" />} title="Cancellations & refunds" onClick={() => setDoc('refunds')} />
          <Row icon={<Scale className="w-6 h-6" />} title="Open-source licences" onClick={() => setDoc('licences')} />
        </RowList>
      </Card>
    </SubScreen>
  );
};

const Block: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h4 className="text-[15px] font-bold text-black mb-1">{title}</h4>
    <p>{children}</p>
  </section>
);
