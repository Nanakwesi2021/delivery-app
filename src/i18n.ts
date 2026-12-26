import { useSyncExternalStore } from 'react';

/**
 * App language, kept on this device. Text is looked up by its English wording, so anything
 * without a translation simply stays in English.
 */
export type Language = 'en' | 'fr' | 'tw';

export const LANGUAGES: { id: Language; name: string; english: string }[] = [
  { id: 'en', name: 'English', english: 'English' },
  { id: 'tw', name: 'Twi', english: 'Twi (beta)' },
  { id: 'fr', name: 'Français', english: 'French' }
];

const FR: Record<string, string> = {
  Home: 'Accueil',
  Search: 'Recherche',
  Orders: 'Commandes',
  Support: 'Assistance',
  Filter: 'Filtrer',
  Featured: 'À la une',
  'Full menu': 'Menu complet',
  'Group order': 'Commande groupée',
  Profile: 'Profil',
  'Your account': 'Votre compte',
  'Sign in with your phone': 'Se connecter par téléphone',
  'Sign in': 'Se connecter',
  'Sign out': 'Se déconnecter',
  Personal: 'Personnel',
  Services: 'Services',
  More: 'Plus',
  'Profile Details': 'Informations du profil',
  Addresses: 'Adresses',
  Wallet: 'Portefeuille',
  'Order history': 'Historique des commandes',
  Inbox: 'Messages',
  People: 'Contacts',
  Vouchers: 'Bons de réduction',
  'Gift Cards': 'Cartes cadeaux',
  'Group checkout': 'Commande groupée',
  'Shopping lists': "Listes d'achats",
  'Saved groups': 'Groupes enregistrés',
  'Invite friends': 'Inviter des amis',
  'Business profile': 'Profil professionnel',
  'FreshBite for Business': 'FreshBite pour les entreprises',
  'App Icons': "Icônes de l'appli",
  'How-Tos': "Guides d'utilisation",
  Language: 'Langue',
  Preferences: 'Préférences',
  FAQs: 'Questions fréquentes',
  'Get Help': "Obtenir de l'aide",
  Help: 'Aide',
  Safety: 'Sécurité',
  'Privacy checkup': 'Contrôle de confidentialité',
  'Deliver with us': 'Livrer avec nous',
  'Manage account': 'Gérer le compte',
  Legal: 'Mentions légales',
  'Save changes': 'Enregistrer',
  Saved: 'Enregistré',
  'Full name': 'Nom complet',
  'Email for receipts': 'E-mail pour les reçus',
  Phone: 'Téléphone',
  'Your picture': 'Votre image',
  'Saved places': 'Lieux enregistrés',
  'Food & packaging': 'Repas et emballage',
  'Include cutlery & napkins': 'Inclure couverts et serviettes',
  'Allergies & diet': 'Allergies et régime',
  Messages: 'Messages',
  Display: 'Affichage',
  Payment: 'Paiement',
  'Simple mode': 'Mode simple',
  'Preferred payment': 'Paiement préféré',
  'Common questions': 'Questions fréquentes',
  'Your requests': 'Vos demandes',
  'Talk to us': 'Contactez-nous',
  Activity: 'Activité',
  'Preferred way to pay': 'Moyen de paiement préféré'
};

// Needs a check by a fluent speaker before launch. Untranslated rows show in English.
const TW: Record<string, string> = {
  Home: 'Fie',
  Search: 'Hwehwɛ',
  Support: 'Mmoa',
  'Get Help': 'Pɛ mmoa',
  Help: 'Mmoa',
  Language: 'Kasa',
  Personal: 'Wo ho nsɛm',
  'Profile Details': 'Wo ho nsɛm',
  Wallet: 'Sika kotokuo',
  People: 'Nnipa',
  Messages: 'Nkra',
  Inbox: 'Nkra',
  'Full name': 'Wo din',
  Phone: 'Ahomatrofo',
  'Common questions': 'Nsɛmmisa',
  FAQs: 'Nsɛmmisa',
  'Invite friends': 'Frɛ wo nnamfo',
  'Gift Cards': 'Akyɛdeɛ kaad'
};

const WORDS: Record<Language, Record<string, string>> = { en: {}, fr: FR, tw: TW };
const KEY = 'freshbite_language';

let current: Language = 'en';
try {
  const saved = localStorage.getItem(KEY);
  if (saved && saved in WORDS) current = saved as Language;
} catch {
  /* storage blocked: stay in English */
}
const listeners = new Set<() => void>();

export function setLanguage(l: Language) {
  current = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* lasts until the app closes */
  }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const useLanguage = () => useSyncExternalStore(subscribe, () => current);

/** Translates plain text; anything else (icons, formatted titles) passes through. */
export function useT() {
  const words = WORDS[useLanguage()];
  return <T,>(text: T): T | string => (typeof text === 'string' ? (words[text] ?? text) : text);
}
