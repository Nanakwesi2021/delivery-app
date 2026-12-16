/**
 * Account features behind the Account tab: wallet, inbox, people, saved groups,
 * business profile, referrals and help requests.
 *
 * Live mode talks to the API. The investor demo keeps the same data on the
 * device so every screen still works without a server.
 */
import { request, ApiError } from './api';
import { IS_DEMO } from '../config/mode';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Preferences {
  dietaryNotes: string;
  cutleryPreference: boolean;
  favoritePayment: 'momo' | 'card' | 'cash';
  marketingOptIn: boolean;
  orderUpdates: boolean;
  simpleMode: boolean;
  privacyCheckupAt: string | null;
}

export interface SavedPlace {
  id: string;
  label: string;
  address: string;
  lat?: number;
  lng?: number;
}

export interface BusinessProfile {
  companyName: string;
  tin: string;
  workEmail: string;
  billingAddress: string;
  updatedAt?: string;
}

export interface ReferralSummary {
  code: string;
  link: string | null;
  friendGhs: number;
  referrerGhs: number;
  joined: number;
  completed: number;
  earned: number;
  canRedeem: boolean;
  redeemedCode: string | null;
}

export interface AccountOverview {
  preferences: Preferences;
  savedPlaces: SavedPlace[];
  defaultAddress: string;
  defaultLocation: { lat: number; lng: number } | null;
  business: BusinessProfile | null;
  walletBalance: number;
  unreadCount: number;
  referral: ReferralSummary;
  peopleCount: number;
  groupCount: number;
}

export interface WalletTx {
  id: string;
  amount: number;
  type: 'referral_welcome' | 'referral_reward' | 'order_payment' | 'order_refund' | 'adjustment';
  description: string;
  orderId: string | null;
  createdAt: string;
}

export interface InboxItem {
  id: string;
  kind: 'order' | 'wallet' | 'referral' | 'support' | 'account' | 'promo';
  title: string;
  body: string;
  orderId: string | null;
  read: boolean;
  createdAt: string;
}

export interface Person {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  createdAt: string;
}

export interface SavedGroup {
  id: string;
  name: string;
  emoji: string;
  memberIds: string[];
  place: { label?: string; address: string; lat?: number; lng?: number } | null;
  note: string;
  createdAt: string;
}

export type SupportCategory = 'order' | 'payment' | 'safety' | 'account' | 'business' | 'rider' | 'other';

export interface SupportTicket {
  id: string;
  reference: string;
  category: SupportCategory;
  categoryLabel: string;
  subject: string;
  orderId: string | null;
  orderNumber: string | null;
  status: 'open' | 'answered' | 'closed';
  messages: { from: 'customer' | 'support'; name?: string; body: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export const SUPPORT_CATEGORY_LABEL: Record<SupportCategory, string> = {
  order: 'Order problem',
  payment: 'Payment',
  safety: 'Safety',
  account: 'Account',
  business: 'FreshBite for Business',
  rider: 'Rider',
  other: 'Other'
};

/** Friendly text for an error from either backend. */
export function errorText(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    const details: string[] | undefined = (err as any).data?.details;
    if (details?.length) {
      const first = details[0];
      const msg = first.includes(': ') ? first.slice(first.indexOf(': ') + 2) : first;
      return msg.charAt(0).toUpperCase() + msg.slice(1);
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** Ghana mobile numbers to +233XXXXXXXXX, or null. Mirrors the server. */
export function normalizeGhanaPhone(input: string): string | null {
  const digits = String(input || '').replace(/[^0-9]/g, '');
  let national = '';
  if (digits.length === 12 && digits.startsWith('233')) national = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith('0')) national = digits.slice(1);
  else if (digits.length === 9) national = digits;
  else return null;
  if (!/^[2-5][0-9]{8}$/.test(national)) return null;
  return `+233${national}`;
}

/** +233244111222 -> 024 411 1222 */
export function formatGhanaPhone(e164: string): string {
  const m = /^\+233(\d{2})(\d{3})(\d{4})$/.exec(e164 || '');
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}

// ---------------------------------------------------------------------------
// Live implementation
// ---------------------------------------------------------------------------

const live = {
  overview: () => request<AccountOverview>('/me/account'),
  updatePreferences: (p: Partial<Preferences>) => request<Preferences>('/me/preferences', { method: 'PATCH', body: p }),
  savePlaces: (places: SavedPlace[], defaultAddress?: string, defaultLocation?: { lat: number; lng: number } | null) =>
    request<{ places: SavedPlace[] }>('/me/places', { method: 'PUT', body: { places, defaultAddress, defaultLocation } }),

  wallet: () => request<{ balance: number; transactions: WalletTx[] }>('/me/wallet'),

  inbox: () => request<{ notifications: InboxItem[]; unread: number }>('/me/notifications'),
  markRead: (ids?: string[]) => request<{ unread: number }>('/me/notifications/read', { method: 'POST', body: { ids } }),
  deleteInboxItem: (id: string) => request<{ unread: number }>(`/me/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  people: () => request<Person[]>('/me/contacts'),
  addPerson: (p: { name: string; phone: string; relationship?: string }) => request<Person>('/me/contacts', { method: 'POST', body: p }),
  updatePerson: (id: string, p: Partial<{ name: string; phone: string; relationship: string }>) =>
    request<Person>(`/me/contacts/${encodeURIComponent(id)}`, { method: 'PATCH', body: p }),
  removePerson: (id: string) => request<{ success: boolean }>(`/me/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  groups: () => request<SavedGroup[]>('/me/groups'),
  createGroup: (g: Omit<SavedGroup, 'id' | 'createdAt'>) => request<SavedGroup>('/me/groups', { method: 'POST', body: g }),
  updateGroup: (id: string, g: Partial<Omit<SavedGroup, 'id' | 'createdAt'>>) =>
    request<SavedGroup>(`/me/groups/${encodeURIComponent(id)}`, { method: 'PATCH', body: g }),
  removeGroup: (id: string) => request<{ success: boolean }>(`/me/groups/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  business: async () => (await request<{ business: BusinessProfile | null }>('/me/business')).business,
  saveBusiness: async (b: Omit<BusinessProfile, 'updatedAt'>) =>
    (await request<{ business: BusinessProfile }>('/me/business', { method: 'PUT', body: b })).business,
  removeBusiness: async () => {
    await request('/me/business', { method: 'DELETE' });
  },

  referral: async (): Promise<ReferralSummary> => {
    const r = await request<ReferralSummary>('/me/referral');
    return { ...r, link: r.link || `${location.origin}/?ref=${encodeURIComponent(r.code)}` };
  },
  redeemReferral: (code: string) => request<{ friendGhs: number; walletBalance: number }>('/me/referral/redeem', { method: 'POST', body: { code } }),

  tickets: () => request<SupportTicket[]>('/support/tickets'),
  createTicket: (t: { category: SupportCategory; subject: string; message: string; orderId?: string }) =>
    request<SupportTicket>('/support/tickets', { method: 'POST', body: t }),
  replyTicket: (id: string, body: string) =>
    request<SupportTicket>(`/support/tickets/${encodeURIComponent(id)}/messages`, { method: 'POST', body: { body } }),
  closeTicket: (id: string) => request<SupportTicket>(`/support/tickets/${encodeURIComponent(id)}/close`, { method: 'POST' })
};

export type AccountApi = typeof live;

// ---------------------------------------------------------------------------
// Demo implementation (on-device)
// ---------------------------------------------------------------------------

const DEMO_KEY = 'freshbite_demo_account_v1';

interface DemoStore {
  prefs: Preferences;
  places: SavedPlace[];
  defaultAddress: string;
  defaultLocation: { lat: number; lng: number } | null;
  business: BusinessProfile | null;
  wallet: WalletTx[];
  inbox: InboxItem[];
  people: Person[];
  groups: SavedGroup[];
  tickets: SupportTicket[];
  referral: { code: string; redeemed: string | null; joined: number; completed: number };
}

const iso = (minutesAgo = 0) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;

function seedDemo(): DemoStore {
  const mum: Person = { id: 'ppl_demo_mum', name: 'Auntie Akos', phone: '+233244111222', relationship: 'Family', createdAt: iso(5000) };
  const kojo: Person = { id: 'ppl_demo_kojo', name: 'Kojo Mensah', phone: '+233201234567', relationship: 'Work', createdAt: iso(4000) };
  const efua: Person = { id: 'ppl_demo_efua', name: 'Efua Boateng', phone: '+233551239876', relationship: 'Work', createdAt: iso(3000) };
  return {
    prefs: {
      dietaryNotes: '',
      cutleryPreference: true,
      favoritePayment: 'momo',
      marketingOptIn: true,
      orderUpdates: true,
      simpleMode: false,
      privacyCheckupAt: null
    },
    places: [],
    defaultAddress: '',
    defaultLocation: null,
    business: null,
    wallet: [
      { id: 'wtx_demo_1', amount: 25, type: 'referral_reward', description: 'Invite reward: Kojo got his first order', orderId: null, createdAt: iso(2880) },
      { id: 'wtx_demo_2', amount: 20, type: 'referral_welcome', description: 'Welcome credit', orderId: null, createdAt: iso(10000) }
    ],
    inbox: [
      { id: 'ntf_demo_1', kind: 'referral', title: 'You earned GHS 25.00', body: 'Kojo got his first FreshBite order. The reward is in your wallet.', orderId: null, read: false, createdAt: iso(2880) },
      { id: 'ntf_demo_2', kind: 'promo', title: 'GHS 15 off with OSUFIRST', body: 'Use code OSUFIRST on your next order from the Osu kitchen.', orderId: null, read: true, createdAt: iso(4320) }
    ],
    people: [mum, kojo, efua],
    groups: [
      {
        id: 'grp_demo_office',
        name: 'Office lunch',
        emoji: '🏢',
        memberIds: [kojo.id, efua.id],
        place: { label: 'Work', address: 'Stanbic Heights, Airport City, Accra', lat: 5.6052, lng: -0.1718 },
        note: 'Lunch at 12:30',
        createdAt: iso(2000)
      }
    ],
    tickets: [],
    referral: { code: 'BARNABAS25', redeemed: null, joined: 3, completed: 1 }
  };
}

function loadDemo(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return { ...seedDemo(), ...JSON.parse(raw) };
  } catch {
    /* fall through */
  }
  return seedDemo();
}

function saveDemo(s: DemoStore) {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked */
  }
}

/** Run a change against the demo store and persist it. */
async function withDemo<T>(fn: (s: DemoStore) => T): Promise<T> {
  const s = loadDemo();
  const out = fn(s);
  saveDemo(s);
  // Feels like a network round trip, so loading states are exercised too.
  await new Promise((r) => setTimeout(r, 120));
  return structuredClone(out);
}

const demoBalance = (s: DemoStore) => Math.round(s.wallet.reduce((a, t) => a + t.amount, 0) * 100) / 100;

function demoReferral(s: DemoStore): ReferralSummary {
  return {
    code: s.referral.code,
    link: `${location.origin}/?ref=${s.referral.code}`,
    friendGhs: 15,
    referrerGhs: 25,
    joined: s.referral.joined,
    completed: s.referral.completed,
    earned: s.wallet.filter((t) => t.type === 'referral_reward').reduce((a, t) => a + t.amount, 0),
    canRedeem: !s.referral.redeemed,
    redeemedCode: s.referral.redeemed
  };
}

function fail(message: string): never {
  throw new Error(message);
}

const demo: AccountApi = {
  overview: () =>
    withDemo((s) => ({
      preferences: s.prefs,
      savedPlaces: s.places,
      defaultAddress: s.defaultAddress,
      defaultLocation: s.defaultLocation,
      business: s.business,
      walletBalance: demoBalance(s),
      unreadCount: s.inbox.filter((n) => !n.read).length,
      referral: demoReferral(s),
      peopleCount: s.people.length,
      groupCount: s.groups.length
    })),
  updatePreferences: (p) => withDemo((s) => (s.prefs = { ...s.prefs, ...p })),
  savePlaces: (places, defaultAddress, defaultLocation) =>
    withDemo((s) => {
      s.places = places.map((p) => ({ ...p, id: p.id || uid('place') }));
      if (defaultAddress !== undefined) {
        s.defaultAddress = defaultAddress;
        s.defaultLocation = defaultLocation ?? null;
      }
      return { places: s.places };
    }),

  wallet: () => withDemo((s) => ({ balance: demoBalance(s), transactions: [...s.wallet].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })),

  inbox: () => withDemo((s) => ({ notifications: [...s.inbox].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), unread: s.inbox.filter((n) => !n.read).length })),
  markRead: (ids) =>
    withDemo((s) => {
      s.inbox.forEach((n) => {
        if (!ids || ids.includes(n.id)) n.read = true;
      });
      return { unread: s.inbox.filter((n) => !n.read).length };
    }),
  deleteInboxItem: (id) =>
    withDemo((s) => {
      s.inbox = s.inbox.filter((n) => n.id !== id);
      return { unread: s.inbox.filter((n) => !n.read).length };
    }),

  people: () => withDemo((s) => [...s.people].sort((a, b) => a.name.localeCompare(b.name))),
  addPerson: (p) =>
    withDemo((s) => {
      const phone = normalizeGhanaPhone(p.phone) || fail('Enter a valid Ghana mobile number.');
      if (s.people.some((x) => x.phone === phone)) fail('That number is already in your People.');
      const person: Person = { id: uid('ppl'), name: p.name.trim(), phone, relationship: p.relationship || '', createdAt: iso() };
      s.people.push(person);
      return person;
    }),
  updatePerson: (id, p) =>
    withDemo((s) => {
      const person = s.people.find((x) => x.id === id) || fail('Person not found.');
      if (p.phone !== undefined) {
        const phone = normalizeGhanaPhone(p.phone) || fail('Enter a valid Ghana mobile number.');
        if (s.people.some((x) => x.phone === phone && x.id !== id)) fail('That number is already in your People.');
        person.phone = phone;
      }
      if (p.name !== undefined) person.name = p.name.trim();
      if (p.relationship !== undefined) person.relationship = p.relationship;
      return person;
    }),
  removePerson: (id) =>
    withDemo((s) => {
      s.people = s.people.filter((x) => x.id !== id);
      s.groups.forEach((g) => (g.memberIds = g.memberIds.filter((m) => m !== id)));
      return { success: true };
    }),

  groups: () => withDemo((s) => s.groups),
  createGroup: (g) =>
    withDemo((s) => {
      const group: SavedGroup = { ...g, id: uid('grp'), createdAt: iso() };
      s.groups.unshift(group);
      return group;
    }),
  updateGroup: (id, g) =>
    withDemo((s) => {
      const group = s.groups.find((x) => x.id === id) || fail('Group not found.');
      Object.assign(group, g);
      return group;
    }),
  removeGroup: (id) =>
    withDemo((s) => {
      s.groups = s.groups.filter((x) => x.id !== id);
      return { success: true };
    }),

  business: () => withDemo((s) => s.business),
  saveBusiness: (b) =>
    withDemo((s) => {
      if (b.tin && !/^([A-Za-z][0-9A-Za-z]{10}|GHA-?[0-9]{9}-?[0-9])$/.test(b.tin)) fail('Enter an 11-character GRA TIN or a Ghana Card PIN');
      s.business = { ...b, tin: b.tin.toUpperCase(), updatedAt: iso() };
      return s.business;
    }),
  removeBusiness: () =>
    withDemo((s) => {
      s.business = null;
    }),

  referral: () => withDemo(demoReferral),
  redeemReferral: (code) =>
    withDemo((s) => {
      if (s.referral.redeemed) fail('You have already used an invite code.');
      if (code.trim().toUpperCase() === s.referral.code) fail('You cannot use your own invite code.');
      s.referral.redeemed = code.trim().toUpperCase();
      s.wallet.push({ id: uid('wtx'), amount: 15, type: 'referral_welcome', description: `Welcome credit from invite code ${s.referral.redeemed}`, orderId: null, createdAt: iso() });
      return { friendGhs: 15, walletBalance: demoBalance(s) };
    }),

  tickets: () => withDemo((s) => s.tickets),
  createTicket: (t) =>
    withDemo((s) => {
      const at = iso();
      const ticket: SupportTicket = {
        id: uid('tkt'),
        reference: `HELP-${Math.floor(10000 + Math.random() * 90000)}`,
        category: t.category,
        categoryLabel: SUPPORT_CATEGORY_LABEL[t.category],
        subject: t.subject,
        orderId: t.orderId || null,
        orderNumber: null,
        status: 'open',
        messages: [{ from: 'customer', body: t.message, at }],
        createdAt: at,
        updatedAt: at
      };
      s.tickets.unshift(ticket);
      return ticket;
    }),
  replyTicket: (id, body) =>
    withDemo((s) => {
      const t = s.tickets.find((x) => x.id === id) || fail('Request not found.');
      t.messages.push({ from: 'customer', body, at: iso() });
      t.status = 'open';
      t.updatedAt = iso();
      return t;
    }),
  closeTicket: (id) =>
    withDemo((s) => {
      const t = s.tickets.find((x) => x.id === id) || fail('Request not found.');
      t.status = 'closed';
      return t;
    })
};

export const accountApi: AccountApi = IS_DEMO ? demo : live;

// ---------------------------------------------------------------------------
// Invite codes arriving by link (?ref=CODE)
// ---------------------------------------------------------------------------

const REF_KEY = 'freshbite_invite_code';

/** Remember an invite code from the URL so sign-up can use it later. */
export function captureInviteCode() {
  try {
    const code = new URLSearchParams(location.search).get('ref');
    if (code && /^[A-Za-z0-9]{4,20}$/.test(code)) {
      localStorage.setItem(REF_KEY, code.toUpperCase());
      const url = new URL(location.href);
      url.searchParams.delete('ref');
      history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    /* ignore */
  }
}

export function pendingInviteCode(): string | null {
  try {
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

export function clearInviteCode() {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    /* ignore */
  }
}

/** Demo only: take FreshBite Cash for an order placed on this device. */
export async function spendDemoWallet(amount: number, orderNumber: string) {
  if (!IS_DEMO || amount <= 0) return;
  await withDemo((s) => {
    s.wallet.push({ id: uid('wtx'), amount: -amount, type: 'order_payment', description: `Used on order ${orderNumber}`, orderId: null, createdAt: iso() });
  });
}
