import type { SupportCategory } from '../../../services/account';

export type AccountView =
  | 'home'
  | 'help'
  | 'wallet'
  | 'safety'
  | 'inbox'
  | 'privacy'
  | 'refer'
  | 'settings'
  | 'people'
  | 'groups'
  | 'business_profile'
  | 'business'
  | 'manage'
  | 'legal';

/** Extra context when opening a screen, e.g. Help pre-set to a safety report. */
export interface AccountNavParams {
  helpCategory?: SupportCategory;
  helpOrderId?: string;
  helpSubject?: string;
}

export interface ScreenProps {
  onBack: () => void;
  go: (view: AccountView, params?: AccountNavParams) => void;
}
