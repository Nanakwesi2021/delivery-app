import type { SupportCategory } from '../../../services/account';

export type AccountView =
  | 'home'
  | 'details'
  | 'addresses'
  | 'help'
  | 'wallet'
  | 'safety'
  | 'inbox'
  | 'privacy'
  | 'refer'
  | 'vouchers'
  | 'gift_cards'
  | 'group_checkout'
  | 'lists'
  | 'app_icons'
  | 'howtos'
  | 'language'
  | 'preferences'
  | 'faqs'
  | 'people'
  | 'groups'
  | 'business_profile'
  | 'business'
  | 'manage'
  | 'legal';

/** Pages that work without an account. */
export const PUBLIC_VIEWS: AccountView[] = ['home', 'legal', 'safety', 'faqs', 'howtos', 'language', 'app_icons'];

/** Extra context when opening a screen, e.g. Help pre-set to a safety report. */
export interface AccountNavParams {
  helpCategory?: SupportCategory;
  helpOrderId?: string;
  helpSubject?: string;
  /** Group checkout to open. */
  groupId?: string;
}

export interface ScreenProps {
  onBack: () => void;
  go: (view: AccountView, params?: AccountNavParams) => void;
}
