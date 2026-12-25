import React from 'react';
import {
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  ChevronRight,
  CircleHelp,
  CircleUserRound,
  CreditCard,
  Gift,
  Globe,
  Inbox,
  Layers,
  ListChecks,
  Lock,
  MapPin,
  MessagesSquare,
  Palette,
  Pencil,
  ReceiptText,
  Scale,
  Shield,
  SlidersHorizontal,
  Star,
  TicketPercent,
  UserCog,
  UserPlus,
  Users,
  Wallet
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useT } from '../../../i18n';
import { AvatarArt } from './AvatarArt';
import { PAGE, ghs } from './ui';
import { AccountView, PUBLIC_VIEWS } from './types';

interface Props {
  go: (view: AccountView) => void;
  onBecomeRider: () => void;
  onOpenOrders: () => void;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const t = useT();
  return (
    <section>
      <div className="bg-[#F2F2F4]">
        <h2 className={`${PAGE} pt-7 pb-4 text-[16px] font-bold text-black`}>{t(title)}</h2>
      </div>
      <div className={`${PAGE} divide-y divide-black/[0.06]`}>{children}</div>
    </section>
  );
};

const Item: React.FC<{ icon: React.ElementType; label: string; badge?: string | number; onClick: () => void }> = ({ icon: Icon, label, badge, onClick }) => {
  const t = useT();
  return (
    <button type="button" onClick={onClick} className="w-full min-h-[64px] flex items-center gap-4 text-left hover:opacity-70 transition-opacity">
      <Icon className="w-[22px] h-[22px] shrink-0 text-black" strokeWidth={1.8} aria-hidden />
      <span className="flex-1 min-w-0 truncate text-[16px] font-medium text-black">{t(label)}</span>
      {badge !== undefined && (
        <span className="shrink-0 min-w-[36px] px-2.5 py-1 rounded-full border border-black/20 text-[13px] leading-none font-semibold text-black text-center">{badge}</span>
      )}
      <ChevronRight className="w-5 h-5 shrink-0 text-black" aria-hidden />
    </button>
  );
};

export const AccountHome: React.FC<Props> = ({ go, onBecomeRider, onOpenOrders }) => {
  const { customerProfile, isDemo, authStatus, requestSignIn, signOut, account, inboxUnread } = useApp();
  const t = useT();
  const signedIn = isDemo || authStatus === 'signedIn';
  const places = customerProfile.savedAddresses.length;
  const rating = account?.rating;

  const open = (view: AccountView) => (signedIn || view === 'help' || PUBLIC_VIEWS.includes(view) ? go(view) : requestSignIn());

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar min-h-0">
      <header className="bg-[#FAF9F6]">
        <div className={`${PAGE} pt-8 pb-8 flex flex-col items-center text-center`}>
          <button type="button" onClick={() => open('details')} aria-label={signedIn ? 'Edit profile' : 'Sign in'} className="relative apple-press">
            <AvatarArt id={signedIn ? customerProfile.avatar : undefined} className="w-28 h-28 rounded-[24px]" />
            <span className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-full bg-forest text-white border-[3px] border-[#FAF9F6] flex items-center justify-center">
              <Pencil className="w-3.5 h-3.5" aria-hidden />
            </span>
          </button>
          <h1 className="mt-4 max-w-full truncate text-[22px] font-extrabold text-black tracking-tight">
            {(signedIn && customerProfile.name) || t('Your account')}
          </h1>
          {signedIn ? (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => go('wallet')}
                aria-label={`FreshBite Cash, ${ghs(account?.walletBalance || 0)}`}
                className="min-h-[36px] px-3.5 rounded-full bg-white border border-black/10 flex items-center gap-1.5 text-[14px] font-bold text-black apple-press"
              >
                <Wallet className="w-4 h-4 text-[#058F4C]" aria-hidden />
                {account ? ghs(account.walletBalance) : '—'}
              </button>
              {rating && (
                <span
                  role="img"
                  aria-label={`Riders rate you ${rating.average.toFixed(1)} out of 5`}
                  className="min-h-[36px] px-3.5 rounded-full bg-forest flex items-center gap-1.5 text-[14px] font-bold text-white"
                >
                  <Star className="w-4 h-4 fill-current" aria-hidden />
                  {rating.average.toFixed(1)}
                </span>
              )}
            </div>
          ) : (
            <button type="button" onClick={requestSignIn} className="mt-3 px-5 min-h-[44px] rounded-full bg-forest text-white text-[14px] font-bold">
              {t('Sign in with your phone')}
            </button>
          )}
        </div>
      </header>

      <Section title="Personal">
        <Item icon={CircleUserRound} label="Profile Details" onClick={() => open('details')} />
        <Item icon={MapPin} label="Addresses" badge={signedIn && places ? places : undefined} onClick={() => open('addresses')} />
        <Item icon={Wallet} label="Wallet" onClick={() => open('wallet')} />
        <Item icon={ReceiptText} label="Order history" onClick={onOpenOrders} />
        <Item icon={Inbox} label="Inbox" badge={signedIn && inboxUnread > 0 ? inboxUnread : undefined} onClick={() => open('inbox')} />
        <Item icon={Users} label="People" onClick={() => open('people')} />
      </Section>

      <Section title="Services">
        <Item icon={TicketPercent} label="Vouchers" onClick={() => open('vouchers')} />
        <Item icon={CreditCard} label="Gift Cards" onClick={() => open('gift_cards')} />
        <Item icon={UserPlus} label="Group checkout" onClick={() => open('group_checkout')} />
        <Item icon={ListChecks} label="Shopping lists" onClick={() => open('lists')} />
        <Item icon={Layers} label="Saved groups" onClick={() => open('groups')} />
        <Item icon={Gift} label="Invite friends" onClick={() => open('refer')} />
        <Item icon={Briefcase} label="Business profile" onClick={() => open('business_profile')} />
        <Item icon={Building2} label="FreshBite for Business" onClick={() => open('business')} />
      </Section>

      <Section title="More">
        <Item icon={Palette} label="App Icons" onClick={() => open('app_icons')} />
        <Item icon={BookOpen} label="How-Tos" onClick={() => open('howtos')} />
        <Item icon={Globe} label="Language" onClick={() => open('language')} />
        <Item icon={SlidersHorizontal} label="Preferences" onClick={() => open('preferences')} />
        <Item icon={CircleHelp} label="FAQs" onClick={() => open('faqs')} />
        <Item icon={MessagesSquare} label="Get Help" onClick={() => open('help')} />
        <Item icon={Shield} label="Safety" onClick={() => open('safety')} />
        <Item icon={Lock} label="Privacy checkup" onClick={() => open('privacy')} />
        <Item icon={Bike} label="Deliver with us" onClick={onBecomeRider} />
        <Item icon={UserCog} label="Manage account" onClick={() => open('manage')} />
        <Item icon={Scale} label="Legal" onClick={() => open('legal')} />
      </Section>

      <footer className="bg-[#F2F2F4]">
        <div className={`${PAGE} pt-6 pb-8 space-y-4`}>
          {!isDemo && signedIn && (
            <button type="button" onClick={signOut} className="w-full min-h-[50px] rounded-[14px] bg-white text-[15px] font-bold text-black apple-press">
              {t('Sign out')}
            </button>
          )}
          <p className="text-[13px] text-[#6E6E73] leading-relaxed">
            FreshBite
            <br />v{__APP_VERSION__}
          </p>
        </div>
      </footer>
    </div>
  );
};
