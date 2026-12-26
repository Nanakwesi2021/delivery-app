import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DriverOnboardingModal } from '../auth/DriverOnboardingModal';
import { AccountHome } from './account/AccountHome';
import { HelpScreen } from './account/HelpScreen';
import { WalletScreen } from './account/WalletScreen';
import { SafetyScreen } from './account/SafetyScreen';
import { InboxScreen } from './account/InboxScreen';
import { PrivacyCheckupScreen } from './account/PrivacyCheckupScreen';
import { ReferScreen } from './account/ReferScreen';
import { AddressesScreen, PreferencesScreen, ProfileDetailsScreen } from './account/PersonalScreens';
import { VouchersScreen } from './account/VouchersScreen';
import { GiftCardsScreen } from './account/GiftCardsScreen';
import { GroupCheckoutScreen } from './account/GroupCheckoutScreen';
import { ShoppingListsScreen } from './account/ShoppingListsScreen';
import { AppIconsScreen, FaqsScreen, HowTosScreen, LanguageScreen } from './account/MoreScreens';
import { PeopleScreen } from './account/PeopleScreen';
import { GroupsScreen } from './account/GroupsScreen';
import { BusinessProfileScreen, ForBusinessScreen } from './account/BusinessScreens';
import { ManageAccountScreen, LegalScreen } from './account/ManageAndLegal';
import { AccountNavParams, AccountView, PUBLIC_VIEWS } from './account/types';
import type { Order } from '../../types';

interface Props {
  /** Open on this page instead of the profile home, e.g. from a group link. */
  start?: { view: AccountView; params?: AccountNavParams } | null;
  /** Open an order's tracking screen (from an Inbox message). */
  onOpenOrder?: (order: Order) => void;
  onOpenOrders: () => void;
  onOpenCart: () => void;
  /** Go to the menu (after choosing who an order is for). */
  onBrowseMenu: () => void;
}

/** The Profile tab: a home screen plus one page per feature, with a back stack. */
export const ProfileScreen: React.FC<Props> = ({ start, onOpenOrder, onOpenOrders, onOpenCart, onBrowseMenu }) => {
  const { isDemo, authStatus, requestSignIn } = useApp();
  const [stack, setStack] = useState<{ view: AccountView; params?: AccountNavParams }[]>([{ view: 'home' }, ...(start ? [start] : [])]);
  const [riderForm, setRiderForm] = useState(false);
  const signedIn = isDemo || authStatus === 'signedIn';

  const go = useCallback((view: AccountView, params?: AccountNavParams) => {
    setStack((s) => (s[s.length - 1].view === view ? s : [...s, { view, params }]));
  }, []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  // Signed out (or account deleted): back to the start. Not while still signing in, so a
  // link to a page is still there afterwards.
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    if (wasSignedIn.current && !signedIn) setStack([{ view: 'home' }]);
    wasSignedIn.current = signedIn;
  }, [signedIn]);

  const { view, params } = stack[stack.length - 1];
  const canOpen = (v: AccountView) => signedIn || PUBLIC_VIEWS.includes(v) || v === 'help';
  const current = canOpen(view) ? view : 'home';
  const screen = { onBack: back, go };

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden relative min-h-0">
      {current === 'home' && <AccountHome go={go} onOpenOrders={onOpenOrders} onBecomeRider={() => (signedIn ? setRiderForm(true) : requestSignIn())} />}
      {current === 'details' && <ProfileDetailsScreen {...screen} />}
      {current === 'addresses' && <AddressesScreen {...screen} />}
      {current === 'help' && <HelpScreen onBack={back} params={params} />}
      {current === 'wallet' && <WalletScreen {...screen} />}
      {current === 'safety' && <SafetyScreen {...screen} />}
      {current === 'inbox' && <InboxScreen {...screen} onOpenOrder={onOpenOrder} />}
      {current === 'privacy' && <PrivacyCheckupScreen {...screen} />}
      {current === 'refer' && <ReferScreen {...screen} />}
      {current === 'vouchers' && <VouchersScreen {...screen} onBrowseMenu={onBrowseMenu} />}
      {current === 'gift_cards' && <GiftCardsScreen {...screen} />}
      {current === 'group_checkout' && <GroupCheckoutScreen {...screen} groupId={params?.groupId} onBrowseMenu={onBrowseMenu} onOpenCart={onOpenCart} />}
      {current === 'lists' && <ShoppingListsScreen {...screen} onBrowseMenu={onBrowseMenu} />}
      {current === 'app_icons' && <AppIconsScreen {...screen} />}
      {current === 'howtos' && <HowTosScreen {...screen} canOpen={canOpen} onSignIn={requestSignIn} />}
      {current === 'language' && <LanguageScreen {...screen} />}
      {current === 'preferences' && <PreferencesScreen {...screen} />}
      {current === 'faqs' && <FaqsScreen {...screen} />}
      {current === 'people' && <PeopleScreen {...screen} onBrowseMenu={onBrowseMenu} />}
      {current === 'groups' && <GroupsScreen {...screen} onBrowseMenu={onBrowseMenu} />}
      {current === 'business_profile' && <BusinessProfileScreen {...screen} />}
      {current === 'business' && <ForBusinessScreen {...screen} />}
      {current === 'manage' && <ManageAccountScreen {...screen} />}
      {current === 'legal' && <LegalScreen {...screen} />}

      {riderForm && <DriverOnboardingModal onClose={() => setRiderForm(false)} />}
    </div>
  );
};
