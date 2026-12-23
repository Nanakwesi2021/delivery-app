import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DriverOnboardingModal } from '../auth/DriverOnboardingModal';
import { AccountHome } from './account/AccountHome';
import { HelpScreen } from './account/HelpScreen';
import { WalletScreen } from './account/WalletScreen';
import { SafetyScreen } from './account/SafetyScreen';
import { InboxScreen } from './account/InboxScreen';
import { PrivacyCheckupScreen } from './account/PrivacyCheckupScreen';
import { ReferScreen } from './account/ReferScreen';
import { SettingsScreen } from './account/SettingsScreen';
import { PeopleScreen } from './account/PeopleScreen';
import { GroupsScreen } from './account/GroupsScreen';
import { BusinessProfileScreen, ForBusinessScreen } from './account/BusinessScreens';
import { ManageAccountScreen, LegalScreen } from './account/ManageAndLegal';
import type { AccountNavParams, AccountView } from './account/types';
import type { Order } from '../../types';

interface Props {
  /** Open an order's tracking screen (from an Inbox message). */
  onOpenOrder?: (order: Order) => void;
  /** Go to the menu (after choosing who an order is for). */
  onBrowseMenu?: () => void;
}

/** The Account tab: a home screen plus one page per feature, with a back stack. */
export const ProfileScreen: React.FC<Props> = ({ onOpenOrder, onBrowseMenu = () => undefined }) => {
  const { isDemo, authStatus, requestSignIn } = useApp();
  const [stack, setStack] = useState<{ view: AccountView; params?: AccountNavParams }[]>([{ view: 'home' }]);
  const [riderForm, setRiderForm] = useState(false);
  const signedIn = isDemo || authStatus === 'signedIn';

  const go = useCallback((view: AccountView, params?: AccountNavParams) => {
    setStack((s) => (s[s.length - 1].view === view ? s : [...s, { view, params }]));
  }, []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  // Signed out (or account deleted): back to the start.
  useEffect(() => {
    if (!signedIn) setStack([{ view: 'home' }]);
  }, [signedIn]);

  const { view, params } = stack[stack.length - 1];
  // Signed out mid-way (e.g. account deleted): only public pages stay open.
  const needsAccount = !['home', 'legal', 'safety'].includes(view);
  const current = needsAccount && !signedIn ? 'home' : view;
  const screen = { onBack: back, go };

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden relative min-h-0">
      {current === 'home' && <AccountHome go={go} onBecomeRider={() => (signedIn ? setRiderForm(true) : requestSignIn())} />}
      {current === 'help' && <HelpScreen {...screen} params={params} />}
      {current === 'wallet' && <WalletScreen {...screen} />}
      {current === 'safety' && <SafetyScreen {...screen} />}
      {current === 'inbox' && <InboxScreen {...screen} onOpenOrder={onOpenOrder} />}
      {current === 'privacy' && <PrivacyCheckupScreen {...screen} />}
      {current === 'refer' && <ReferScreen {...screen} />}
      {current === 'settings' && <SettingsScreen {...screen} />}
      {current === 'people' && <PeopleScreen {...screen} onBrowseMenu={onBrowseMenu} />}
      {current === 'groups' && <GroupsScreen {...screen} onBrowseMenu={onBrowseMenu} />}
      {current === 'business_profile' && <BusinessProfileScreen {...screen} />}
      {current === 'business' && <ForBusinessScreen {...screen} />}
      {current === 'manage' && <ManageAccountScreen {...screen} />}
      {current === 'legal' && <LegalScreen {...screen} />}

      {riderForm && (
        <DriverOnboardingModal
          onClose={() => setRiderForm(false)}
        />
      )}
    </div>
  );
};
