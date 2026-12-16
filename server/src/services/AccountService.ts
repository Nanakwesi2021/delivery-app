import crypto from 'crypto';
import {
  collections,
  customerProfileRow,
  patchCustomerProfile,
  allCustomerProfiles,
  db
} from '../database/db';
import { normalizeGhanaPhone } from './AuthService';
import { io } from '../realtime';

export class AccountError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const now = () => new Date().toISOString();
const newId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;

function envAmount(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= 0 ? v : fallback;
}

/** Referral rewards in GHS. Set either to 0 to switch that side off. */
export function referralAmounts() {
  return {
    friendGhs: envAmount('REFERRAL_FRIEND_GHS', 15),
    referrerGhs: envAmount('REFERRAL_REWARD_GHS', 25)
  };
}

/** Where invite links point. Unset: the app builds the link from its own address. */
function inviteBaseUrl(): string | null {
  const url = process.env.PUBLIC_APP_URL || '';
  return url ? url.replace(/\/$/, '') : null;
}

// ---------------------------------------------------------------------------
// Preferences & saved places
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

const DEFAULT_PREFS: Preferences = {
  dietaryNotes: '',
  cutleryPreference: false,
  favoritePayment: 'momo',
  marketingOptIn: false,
  orderUpdates: true,
  simpleMode: false,
  privacyCheckupAt: null
};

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
  updatedAt: string;
}

function profileOrThrow(userId: string) {
  const row = customerProfileRow(userId);
  if (!row) throw new AccountError('Customer profile not found.', 404);
  return row;
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getPreferences(userId: string): Preferences {
  const row = profileOrThrow(userId);
  const prefs = parseJson<Partial<Preferences>>(row.prefs_json, {});
  return {
    ...DEFAULT_PREFS,
    // Older rows kept cutlery on the profile itself.
    cutleryPreference: row.opt_in_cutlery === undefined ? DEFAULT_PREFS.cutleryPreference : Boolean(row.opt_in_cutlery),
    favoritePayment: row.preferred_payment || DEFAULT_PREFS.favoritePayment,
    ...prefs
  };
}

export function updatePreferences(userId: string, patch: Partial<Preferences>): Preferences {
  const current = getPreferences(userId);
  const next: Preferences = { ...current, ...patch };
  patchCustomerProfile(userId, {
    prefs_json: JSON.stringify(next),
    opt_in_cutlery: next.cutleryPreference ? 1 : 0,
    preferred_payment: next.favoritePayment
  });
  return next;
}

export function getSavedPlaces(userId: string): SavedPlace[] {
  return parseJson<SavedPlace[]>(profileOrThrow(userId).saved_addresses_json, []);
}

export function setSavedPlaces(userId: string, places: SavedPlace[]): SavedPlace[] {
  const clean = places.slice(0, 20).map((p) => ({
    id: p.id || newId('place'),
    label: p.label.trim() || 'Place',
    address: p.address.trim(),
    ...(Number.isFinite(p.lat) && Number.isFinite(p.lng) ? { lat: p.lat, lng: p.lng } : {})
  }));
  patchCustomerProfile(userId, { saved_addresses_json: JSON.stringify(clean) });
  return clean;
}

export function getDefaultLocation(userId: string): { lat: number; lng: number } | null {
  return parseJson<{ lat: number; lng: number } | null>(profileOrThrow(userId).default_location_json, null);
}

export function setDefaultPlace(userId: string, address: string, location: { lat: number; lng: number } | null) {
  patchCustomerProfile(userId, {
    default_address: address,
    default_location_json: location ? JSON.stringify(location) : null
  });
}

// ---------------------------------------------------------------------------
// Wallet (FreshBite Cash)
// ---------------------------------------------------------------------------

export type WalletTxType = 'referral_welcome' | 'referral_reward' | 'order_payment' | 'order_refund' | 'adjustment';

export function walletBalance(userId: string): number {
  return round2(
    collections
      .list<any>('wallet_transactions', (t) => t.user_id === userId)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );
}

export function walletTransactions(userId: string) {
  return collections
    .list<any>('wallet_transactions', (t) => t.user_id === userId)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((t) => ({
      id: t.id,
      amount: t.amount,
      type: t.type,
      description: t.description,
      orderId: t.order_id || null,
      createdAt: t.created_at
    }));
}

export function addWalletEntry(userId: string, amount: number, type: WalletTxType, description: string, orderId?: string) {
  if (!amount) return null;
  return collections.insert('wallet_transactions', {
    id: newId('wtx'),
    user_id: userId,
    amount: round2(amount),
    type,
    description,
    order_id: orderId || null,
    created_at: now()
  });
}

/** Puts back any FreshBite Cash an order used. Safe to call more than once. */
export function refundWalletForOrder(userId: string, orderId: string, orderNumber: string) {
  const entries = collections.list<any>('wallet_transactions', (t) => t.user_id === userId && t.order_id === orderId);
  const net = round2(entries.reduce((s, t) => s + Number(t.amount || 0), 0));
  if (net < 0) {
    addWalletEntry(userId, -net, 'order_refund', `Refund for cancelled order ${orderNumber}`, orderId);
    return -net;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Inbox notifications
// ---------------------------------------------------------------------------

export type NotificationKind = 'order' | 'wallet' | 'referral' | 'support' | 'account' | 'promo';

export function notify(
  userId: string,
  n: { kind: NotificationKind; title: string; body: string; orderId?: string }
) {
  const row = collections.insert('notifications', {
    id: newId('ntf'),
    user_id: userId,
    kind: n.kind,
    title: n.title,
    body: n.body,
    order_id: n.orderId || null,
    read_at: null,
    created_at: now()
  });
  const payload = toNotification(row);
  if (io) io.to(`room:customer_${userId}`).emit('NOTIFICATION', payload);
  return payload;
}

function toNotification(row: any) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    orderId: row.order_id || null,
    read: Boolean(row.read_at),
    createdAt: row.created_at
  };
}

export function listNotifications(userId: string) {
  return collections
    .list<any>('notifications', (n) => n.user_id === userId)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 100)
    .map(toNotification);
}

export function unreadCount(userId: string): number {
  return collections.list<any>('notifications', (n) => n.user_id === userId && !n.read_at).length;
}

export function markNotificationsRead(userId: string, ids?: string[]) {
  const stamp = now();
  for (const n of collections.list<any>('notifications', (x) => x.user_id === userId && !x.read_at)) {
    if (!ids || ids.includes(n.id)) collections.update('notifications', n.id, { read_at: stamp });
  }
  return unreadCount(userId);
}

export function deleteNotification(userId: string, id: string) {
  collections.remove<any>('notifications', (n) => n.user_id === userId && n.id === id);
}

const ORDER_MESSAGES: Record<string, { title: string; body: (n: string) => string }> = {
  accepted: { title: 'Order confirmed', body: (n) => `The kitchen has accepted ${n} and will start cooking shortly.` },
  ready: { title: 'Food is ready', body: (n) => `${n} is packed and waiting for your rider.` },
  picked_up: { title: 'Rider on the way', body: (n) => `Your rider has collected ${n}. Track them live in the app.` },
  delivered: { title: 'Delivered', body: (n) => `${n} has been delivered. Enjoy your meal!` },
  cancelled: { title: 'Order cancelled', body: (n) => `${n} was cancelled.` }
};

/** Inbox entry for an order status change, if the customer wants order updates. */
export function notifyOrderStatus(order: { id: string; orderNumber: string; customerId: string }, status: string, extra = '') {
  const msg = ORDER_MESSAGES[status];
  if (!msg || !customerProfileRow(order.customerId)) return;
  if (status !== 'cancelled' && !getPreferences(order.customerId).orderUpdates) return;
  notify(order.customerId, {
    kind: 'order',
    title: msg.title,
    body: `${msg.body(order.orderNumber)}${extra ? ` ${extra}` : ''}`,
    orderId: order.id
  });
}

// ---------------------------------------------------------------------------
// People (contacts) and saved groups
// ---------------------------------------------------------------------------

function cleanPhone(phone: string): string {
  const p = normalizeGhanaPhone(phone);
  if (!p) throw new AccountError('Enter a valid Ghana mobile number.');
  return p;
}

const toContact = (c: any) => ({ id: c.id, name: c.name, phone: c.phone, relationship: c.relationship || '', createdAt: c.created_at });

export function listContacts(userId: string) {
  return collections
    .list<any>('contacts', (c) => c.user_id === userId)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toContact);
}

export function addContact(userId: string, data: { name: string; phone: string; relationship?: string }) {
  const phone = cleanPhone(data.phone);
  const existing = collections.list<any>('contacts', (c) => c.user_id === userId);
  if (existing.length >= 200) throw new AccountError('You can save up to 200 people.');
  if (existing.some((c) => c.phone === phone)) throw new AccountError('That number is already in your People.');
  return toContact(
    collections.insert('contacts', {
      id: newId('ppl'),
      user_id: userId,
      name: data.name.trim(),
      phone,
      relationship: data.relationship?.trim() || '',
      created_at: now()
    })
  );
}

function ownContact(userId: string, id: string) {
  const c = collections.find<any>('contacts', (x) => x.id === id && x.user_id === userId);
  if (!c) throw new AccountError('Person not found.', 404);
  return c;
}

export function updateContact(userId: string, id: string, data: { name?: string; phone?: string; relationship?: string }) {
  ownContact(userId, id);
  const patch: any = {};
  if (data.name !== undefined) patch.name = data.name.trim();
  if (data.relationship !== undefined) patch.relationship = data.relationship.trim();
  if (data.phone !== undefined) {
    const phone = cleanPhone(data.phone);
    if (collections.find<any>('contacts', (c) => c.user_id === userId && c.phone === phone && c.id !== id)) {
      throw new AccountError('That number is already in your People.');
    }
    patch.phone = phone;
  }
  return toContact(collections.update('contacts', id, patch));
}

export function removeContact(userId: string, id: string) {
  ownContact(userId, id);
  collections.remove<any>('contacts', (c) => c.id === id);
  // Drop them from any group they were in.
  for (const g of collections.list<any>('saved_groups', (x) => x.user_id === userId)) {
    if ((g.member_ids || []).includes(id)) {
      collections.update('saved_groups', g.id, { member_ids: g.member_ids.filter((m: string) => m !== id) });
    }
  }
}

export interface GroupInput {
  name: string;
  emoji?: string;
  memberIds: string[];
  place?: { label?: string; address: string; lat?: number; lng?: number } | null;
  note?: string;
}

function toGroup(g: any) {
  return {
    id: g.id,
    name: g.name,
    emoji: g.emoji || '👥',
    memberIds: g.member_ids || [],
    place: g.place || null,
    note: g.note || '',
    createdAt: g.created_at
  };
}

function validateMembers(userId: string, ids: string[]) {
  const own = new Set(collections.list<any>('contacts', (c) => c.user_id === userId).map((c) => c.id));
  const unique = [...new Set(ids)];
  if (unique.some((id) => !own.has(id))) throw new AccountError('A group member is not in your People.');
  return unique;
}

export function listGroups(userId: string) {
  return collections
    .list<any>('saved_groups', (g) => g.user_id === userId)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map(toGroup);
}

export function createGroup(userId: string, data: GroupInput) {
  if (collections.list<any>('saved_groups', (g) => g.user_id === userId).length >= 50) {
    throw new AccountError('You can save up to 50 groups.');
  }
  return toGroup(
    collections.insert('saved_groups', {
      id: newId('grp'),
      user_id: userId,
      name: data.name.trim(),
      emoji: data.emoji || '👥',
      member_ids: validateMembers(userId, data.memberIds),
      place: data.place || null,
      note: data.note?.trim() || '',
      created_at: now()
    })
  );
}

export function updateGroup(userId: string, id: string, data: Partial<GroupInput>) {
  const g = collections.find<any>('saved_groups', (x) => x.id === id && x.user_id === userId);
  if (!g) throw new AccountError('Group not found.', 404);
  const patch: any = {};
  if (data.name !== undefined) patch.name = data.name.trim();
  if (data.emoji !== undefined) patch.emoji = data.emoji;
  if (data.memberIds !== undefined) patch.member_ids = validateMembers(userId, data.memberIds);
  if (data.place !== undefined) patch.place = data.place;
  if (data.note !== undefined) patch.note = data.note.trim();
  return toGroup(collections.update('saved_groups', id, patch));
}

export function removeGroup(userId: string, id: string) {
  const removed = collections.remove<any>('saved_groups', (g) => g.id === id && g.user_id === userId);
  if (!removed) throw new AccountError('Group not found.', 404);
}

// ---------------------------------------------------------------------------
// Business profile
// ---------------------------------------------------------------------------

export function getBusiness(userId: string): BusinessProfile | null {
  return parseJson<BusinessProfile | null>(profileOrThrow(userId).business_json, null);
}

export function setBusiness(userId: string, data: Omit<BusinessProfile, 'updatedAt'>): BusinessProfile {
  const business: BusinessProfile = {
    companyName: data.companyName.trim(),
    tin: data.tin.trim().toUpperCase(),
    workEmail: data.workEmail.trim().toLowerCase(),
    billingAddress: data.billingAddress.trim(),
    updatedAt: now()
  };
  patchCustomerProfile(userId, { business_json: JSON.stringify(business) });
  return business;
}

export function removeBusiness(userId: string) {
  patchCustomerProfile(userId, { business_json: null });
}

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

function makeCode(name: string): string {
  const stem = (name || 'FRIEND').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'FRIEND';
  const tail = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
  return `${stem}${tail}`;
}

export function getReferralCode(userId: string, name: string): string {
  const row = profileOrThrow(userId);
  if (row.referral_code) return row.referral_code;
  let code = makeCode(name);
  while (allCustomerProfiles().some((p) => p.referral_code === code)) code = makeCode(name);
  patchCustomerProfile(userId, { referral_code: code });
  return code;
}

export function getReferralSummary(userId: string, name: string) {
  const code = getReferralCode(userId, name);
  const invited = allCustomerProfiles().filter((p) => p.referred_by === userId);
  const earned = round2(
    collections
      .list<any>('wallet_transactions', (t) => t.user_id === userId && t.type === 'referral_reward')
      .reduce((s, t) => s + Number(t.amount || 0), 0)
  );
  const row = profileOrThrow(userId);
  return {
    code,
    link: inviteBaseUrl() ? `${inviteBaseUrl()}/?ref=${encodeURIComponent(code)}` : null,
    ...referralAmounts(),
    joined: invited.length,
    completed: invited.filter((p) => p.referral_rewarded).length,
    earned,
    canRedeem: !row.referred_by && !hasOrders(userId),
    redeemedCode: row.referred_by ? row.referred_with_code || null : null
  };
}

function hasOrders(userId: string): boolean {
  return (db.prepare('SELECT * FROM orders WHERE customer_id = ?').all(userId) as any[]).some((o) => o.status !== 'cancelled');
}

/** A new customer enters a friend's code. Gives them a welcome credit and links the friend's reward. */
export function redeemReferral(userId: string, rawCode: string) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw new AccountError('Enter an invite code.');
  const row = profileOrThrow(userId);
  if (row.referred_by) throw new AccountError('You have already used an invite code.');
  if (hasOrders(userId)) throw new AccountError('Invite codes are for new customers before their first order.');
  const referrer = allCustomerProfiles().find((p) => p.referral_code === code);
  if (!referrer) throw new AccountError('That invite code is not valid.');
  if (referrer.user_id === userId) throw new AccountError('You cannot use your own invite code.');

  patchCustomerProfile(userId, { referred_by: referrer.user_id, referred_with_code: code, referral_rewarded: false });
  const { friendGhs, referrerGhs } = referralAmounts();
  if (friendGhs > 0) {
    addWalletEntry(userId, friendGhs, 'referral_welcome', `Welcome credit from invite code ${code}`);
    notify(userId, {
      kind: 'wallet',
      title: `GHS ${friendGhs.toFixed(2)} added to your wallet`,
      body: 'Your invite credit is ready. Switch on FreshBite Cash at checkout to use it.'
    });
  }
  notify(referrer.user_id, {
    kind: 'referral',
    title: 'A friend joined with your code',
    body: referrerGhs > 0
      ? `You'll get GHS ${referrerGhs.toFixed(2)} FreshBite Cash when their first order is delivered.`
      : 'Thanks for spreading the word!'
  });
  return { friendGhs };
}

/** Called when an order is delivered: pays the referrer once, on the friend's first delivery. */
export function rewardReferrerIfDue(customerId: string) {
  const row = customerProfileRow(customerId);
  if (!row?.referred_by || row.referral_rewarded) return;
  patchCustomerProfile(customerId, { referral_rewarded: true });
  const { referrerGhs } = referralAmounts();
  if (referrerGhs <= 0 || !customerProfileRow(row.referred_by)) return;
  addWalletEntry(row.referred_by, referrerGhs, 'referral_reward', 'Invite reward: your friend received their first order');
  notify(row.referred_by, {
    kind: 'referral',
    title: `You earned GHS ${referrerGhs.toFixed(2)}`,
    body: 'Your friend got their first FreshBite order. The reward is in your wallet.'
  });
}

// ---------------------------------------------------------------------------
// Account overview and clean-up
// ---------------------------------------------------------------------------

export function getAccountOverview(userId: string, name: string) {
  const row = profileOrThrow(userId);
  return {
    preferences: getPreferences(userId),
    savedPlaces: getSavedPlaces(userId),
    defaultAddress: row.default_address || '',
    defaultLocation: getDefaultLocation(userId),
    business: getBusiness(userId),
    walletBalance: walletBalance(userId),
    unreadCount: unreadCount(userId),
    referral: getReferralSummary(userId, name),
    peopleCount: collections.list<any>('contacts', (c) => c.user_id === userId).length,
    groupCount: collections.list<any>('saved_groups', (g) => g.user_id === userId).length
  };
}

/** Removes everything personal kept in the account collections. */
export function deleteAccountData(userId: string) {
  collections.remove<any>('contacts', (c) => c.user_id === userId);
  collections.remove<any>('saved_groups', (g) => g.user_id === userId);
  collections.remove<any>('notifications', (n) => n.user_id === userId);
  collections.remove<any>('wallet_transactions', (t) => t.user_id === userId);
  collections.remove<any>('support_tickets', (t) => t.user_id === userId);
}
