import React from 'react';
import {
  LifeBuoy,
  Wallet,
  Shield,
  Inbox,
  Lock,
  Gift,
  Settings as SettingsIcon,
  Smartphone,
  Users,
  Bike,
  Layers,
  Briefcase,
  Building2,
  User,
  Info,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { PAGE, Badge, Row, RowList, Toggle, ghs } from './ui';
import type { AccountView } from './types';

interface Props {
  go: (view: AccountView) => void;
  onBecomeRider: () => void;
}

/** One quick-action tile. All four share a height so the grid stays even. */
const Tile: React.FC<{ icon: React.ReactNode; label: string; sub?: string; dot?: boolean; onClick: () => void }> = ({
  icon,
  label,
  sub,
  dot,
  onClick
}) => (
  <button
    type="button"
    onClick={onClick}
    className="h-[76px] px-4 rounded-[18px] bg-[#F6F6F8] hover:bg-[#EFEFF2] border border-black/[0.03] flex items-center gap-3 text-left apple-press min-w-0"
  >
    <span className="relative w-6 shrink-0 flex justify-center text-black">
      {icon}
      {dot && <span className="absolute -top-1 -right-0.5 w-2.5 h-2.5 bg-[#34C759] rounded-full ring-2 ring-[#F6F6F8]" aria-hidden />}
    </span>
    <span className="min-w-0">
      <span className="block text-[16px] font-bold text-black leading-tight truncate">{label}</span>
      {sub && <span className="block text-[12px] font-semibold text-[#6E6E73] leading-tight mt-0.5 truncate">{sub}</span>}
    </span>
  </button>
);

/** A promo card. Both cards use the same size, type and icon box. */
const Promo: React.FC<{ title: string; body: string; icon: React.ReactNode; dark?: boolean; onClick: () => void; done?: boolean }> = ({
  title,
  body,
  icon,
  dark,
  onClick,
  done
}) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[104px] p-4 rounded-[18px] bg-[#F6F6F8] hover:bg-[#EFEFF2] border border-black/[0.03] flex items-center justify-between gap-4 text-left apple-press"
  >
    <span className="min-w-0">
      <span className="flex items-center gap-1.5 text-[16px] font-bold text-black leading-tight">
        {title}
        {done && <CheckCircle2 className="w-4 h-4 text-[#34C759]" aria-label="Done" />}
      </span>
      <span className="block text-[13px] text-[#6E6E73] leading-snug mt-1">{body}</span>
    </span>
    <span
      className={`w-14 h-14 shrink-0 rounded-[16px] flex items-center justify-center ${
        dark ? 'bg-black' : 'bg-white border border-black/[0.06] shadow-xs'
      }`}
      aria-hidden
    >
      {icon}
    </span>
  </button>
);

export const AccountHome: React.FC<Props> = ({ go, onBecomeRider }) => {
  const { customerProfile, updateCustomerProfile, isDemo, authStatus, requestSignIn, signOut, account, inboxUnread } = useApp();
  const signedIn = isDemo || authStatus === 'signedIn';
  const referral = account?.referral;
  const reward = referral?.referrerGhs ?? 25;
  const friend = referral?.friendGhs ?? 15;

  /** Everything except sign-in itself needs an account. */
  const open = (view: AccountView) => (signedIn || view === 'legal' || view === 'safety' ? go(view) : requestSignIn());

  const initials = (customerProfile.name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar min-h-0">
      <div className={`${PAGE} pt-4 pb-8 space-y-5`}>
        {/* Name and avatar */}
        <div className="flex items-center justify-between gap-4 min-h-[64px]">
          <div className="min-w-0">
            <h1 className="text-[30px] leading-tight font-black text-black tracking-tight truncate">
              {signedIn ? customerProfile.name || 'Your account' : 'Your account'}
            </h1>
            {signedIn ? (
              <p className="text-[14px] font-semibold text-[#6E6E73] mt-0.5">{customerProfile.phone}</p>
            ) : (
              <button
                type="button"
                onClick={requestSignIn}
                className="mt-2 px-5 min-h-[44px] rounded-full bg-black text-white text-[14px] font-bold"
              >
                Sign in with your phone
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => open('settings')}
            aria-label="Edit profile"
            className="relative w-16 h-16 shrink-0 rounded-full bg-[#F3F3F5] hover:bg-[#EBEBEF] border border-black/[0.04] flex items-center justify-center apple-press"
          >
            {signedIn && initials ? (
              <span className="text-[20px] font-black text-black">{initials}</span>
            ) : (
              <User className="w-8 h-8 stroke-[1.5] text-[#8E8E93]" aria-hidden />
            )}
            {signedIn && <span className="absolute bottom-0.5 right-0.5 w-4 h-4 bg-[#34C759] rounded-full border-[3px] border-white" aria-hidden />}
          </button>
        </div>

        {/* Quick actions: 2 across on phones, 4 across on wider screens */}
        <div className="acct-tiles grid grid-cols-2 gap-3">
          <Tile icon={<LifeBuoy className="w-6 h-6" />} label="Help" onClick={() => open('help')} />
          <Tile
            icon={<Wallet className="w-6 h-6" />}
            label="Wallet"
            sub={signedIn && account ? ghs(account.walletBalance) : undefined}
            onClick={() => open('wallet')}
          />
          <Tile icon={<Shield className="w-6 h-6" />} label="Safety" onClick={() => open('safety')} />
          <Tile
            icon={<Inbox className="w-6 h-6" />}
            label="Inbox"
            sub={signedIn && inboxUnread > 0 ? `${inboxUnread} new` : undefined}
            dot={signedIn && inboxUnread > 0}
            onClick={() => open('inbox')}
          />
        </div>

        {/* Promo cards: stacked on phones, side by side on wider screens */}
        <div className="acct-promos grid gap-3">
          <Promo
            title="Privacy checkup"
            body={
              customerProfile.privacyCheckupAt
                ? 'Review your food allergy & privacy settings any time'
                : 'Take an interactive tour of your food allergy & privacy settings'
            }
            done={!!customerProfile.privacyCheckupAt}
            icon={<Lock className="w-7 h-7 text-[#007AFF]" />}
            onClick={() => open('privacy')}
          />
          <Promo
            title="Invite friends to FreshBite"
            body={`Friends get GHS ${friend} off their first meal. You get GHS ${reward} when it's delivered.`}
            dark
            icon={<Gift className="w-7 h-7 text-[#34C759]" />}
            onClick={() => open('refer')}
          />
        </div>

        <RowList>
          <Row icon={<SettingsIcon className="w-6 h-6" />} title="Settings" onClick={() => open('settings')} />
          <Row
            icon={<Smartphone className="w-6 h-6" />}
            title={
              <span className="flex items-center gap-2">
                Simple mode <Badge>New</Badge>
              </span>
            }
            subtitle={
              customerProfile.simpleMode
                ? 'On: bigger text and buttons across the app'
                : 'A simplified app for older adults & effortless ordering'
            }
            trailing={
              <Toggle
                label="Simple mode"
                checked={!!customerProfile.simpleMode}
                onChange={(v) => updateCustomerProfile({ simpleMode: v })}
              />
            }
          />
          <Row
            icon={<Users className="w-6 h-6" />}
            title="People"
            subtitle={
              account?.peopleCount
                ? `${account.peopleCount} ${account.peopleCount === 1 ? 'person' : 'people'} you order for`
                : 'Manage all your contacts at FreshBite'
            }
            onClick={() => open('people')}
          />
          <Row
            icon={<Bike className="w-6 h-6" />}
            title="Earn by driving or delivering"
            subtitle={<span className="text-[#1E8E3E] font-semibold">Earn up to GHS 250/day delivering in Accra</span>}
            onClick={onBecomeRider}
          />
          <Row
            icon={<Layers className="w-6 h-6" />}
            title={
              <span className="flex items-center gap-2">
                Saved groups <Badge>New</Badge>
              </span>
            }
            subtitle={account?.groupCount ? `${account.groupCount} saved` : 'Order for your office, family or friends'}
            onClick={() => open('groups')}
          />
          <Row
            icon={<Briefcase className="w-6 h-6" />}
            title={account?.business ? 'Business profile' : 'Set up your business profile'}
            subtitle={account?.business ? account.business.companyName : 'Automate work travel & meal expenses'}
            onClick={() => open('business_profile')}
          />
          <Row icon={<Building2 className="w-6 h-6" />} title="FreshBite for Business" subtitle="Office lunches and team accounts" onClick={() => open('business')} />
          <Row icon={<Gift className="w-6 h-6" />} title="Refer friends, unlock deals" onClick={() => open('refer')} />
          <Row icon={<User className="w-6 h-6" />} title="Manage FreshBite account" onClick={() => open('manage')} />
          <Row icon={<Info className="w-6 h-6" />} title="Legal" onClick={() => go('legal')} />
        </RowList>

        {!isDemo && (
          <button
            type="button"
            onClick={signedIn ? signOut : requestSignIn}
            className={`w-full min-h-[50px] rounded-[14px] text-[15px] font-bold apple-press ${
              signedIn ? 'bg-[#F3F3F5] text-black' : 'bg-black text-white'
            }`}
          >
            {signedIn ? 'Sign out' : 'Sign in'}
          </button>
        )}

        <p className="text-center text-[12px] text-[#8E8E93] font-mono">v{__APP_VERSION__}</p>
      </div>
    </div>
  );
};
