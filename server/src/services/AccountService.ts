import crypto from 'crypto';
import { customerProfileRow, insert, many, one, patch as patchRow, patchCustomerProfile, run, tx, userRow } from '../database/db';
import { getJwtSecret, normalizeGhanaPhone } from './AuthService';
import { emit } from '../realtime';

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
  /** Which drawn picture they chose. */
  avatar: string;
  /** Dishes they hearted. */
  favorites: string[];
}

const DEFAULT_PREFS: Preferences = {
  dietaryNotes: '',
  cutleryPreference: false,
  favoritePayment: 'momo',
  marketingOptIn: false,
  orderUpdates: true,
  simpleMode: false,
  privacyCheckupAt: null,
  avatar: 'burger',
  favorites: []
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

async function profileOrThrow(userId: string) {
  const row = await customerProfileRow(userId);
  if (!row) throw new AccountError('Customer profile not found.', 404);
  return row;
}

export async function getPreferences(userId: string): Promise<Preferences> {
  const row = await profileOrThrow(userId);
  return {
    ...DEFAULT_PREFS,
    // Older rows kept cutlery on the profile itself.
    cutleryPreference: row.opt_in_cutlery ?? DEFAULT_PREFS.cutleryPreference,
    favoritePayment: row.preferred_payment || DEFAULT_PREFS.favoritePayment,
    ...(row.prefs_json || {})
  };
}

export function updatePreferences(userId: string, patch: Partial<Preferences>): Promise<Preferences> {
  return tx(async () => {
    const next: Preferences = { ...(await getPreferences(userId)), ...patch };
    await patchCustomerProfile(userId, {
      prefs_json: next,
      opt_in_cutlery: next.cutleryPreference,
      preferred_payment: next.favoritePayment
    });
    return next;
  });
}

export async function getSavedPlaces(userId: string): Promise<SavedPlace[]> {
  return (await profileOrThrow(userId)).saved_addresses_json || [];
}

export async function setSavedPlaces(userId: string, places: SavedPlace[]): Promise<SavedPlace[]> {
  const clean = places.slice(0, 20).map((p) => ({
    id: p.id || newId('place'),
    label: p.label.trim() || 'Place',
    address: p.address.trim(),
    ...(Number.isFinite(p.lat) && Number.isFinite(p.lng) ? { lat: p.lat, lng: p.lng } : {})
  }));
  await patchCustomerProfile(userId, { saved_addresses_json: clean });
  return clean;
}

export async function getDefaultLocation(userId: string): Promise<{ lat: number; lng: number } | null> {
  return (await profileOrThrow(userId)).default_location_json || null;
}

export async function setDefaultPlace(userId: string, address: string, location: { lat: number; lng: number } | null) {
  await patchCustomerProfile(userId, { default_address: address, default_location_json: location });
}

// ---------------------------------------------------------------------------
// Wallet (FreshBite Cash)
// ---------------------------------------------------------------------------

export type WalletTxType = 'referral_welcome' | 'referral_reward' | 'order_payment' | 'order_refund' | 'gift_card' | 'adjustment';

export async function walletBalance(userId: string): Promise<number> {
  return (await one('SELECT coalesce(sum(amount), 0) AS balance FROM wallet_transactions WHERE user_id = $1', [userId])).balance;
}

/** Newest first. The app shows the last 200; the my-data download has them all. */
export async function walletTransactions(userId: string, limit: number | null = null) {
  return (await many('SELECT * FROM wallet_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2::int', [userId, limit])).map((t) => ({
    id: t.id,
    amount: t.amount,
    type: t.type,
    description: t.description,
    orderId: t.order_id || null,
    createdAt: t.created_at
  }));
}

export async function addWalletEntry(userId: string, amount: number, type: WalletTxType, description: string, orderId?: string) {
  if (!amount) return null;
  return insert('wallet_transactions', {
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
export function refundWalletForOrder(userId: string, orderId: string, orderNumber: string): Promise<number> {
  return tx(async () => {
    const { net } = await one('SELECT coalesce(sum(amount), 0) AS net FROM wallet_transactions WHERE user_id = $1 AND order_id = $2', [userId, orderId]);
    if (net >= 0) return 0;
    await addWalletEntry(userId, -net, 'order_refund', `Refund for cancelled order ${orderNumber}`, orderId);
    return -net;
  });
}

// ---------------------------------------------------------------------------
// Inbox notifications
// ---------------------------------------------------------------------------

export type NotificationKind = 'order' | 'wallet' | 'referral' | 'support' | 'account' | 'promo';

export async function notify(
  userId: string,
  n: { kind: NotificationKind; title: string; body: string; orderId?: string }
) {
  const row = await insert('notifications', {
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
  emit(`room:customer_${userId}`, 'NOTIFICATION', payload);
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

export async function listNotifications(userId: string) {
  return (await many('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [userId])).map(toNotification);
}

export async function unreadCount(userId: string): Promise<number> {
  return (await one('SELECT count(*) AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [userId])).n;
}

export async function markNotificationsRead(userId: string, ids?: string[]) {
  await run('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::text[] IS NULL OR id = ANY($2::text[]))', [userId, ids ?? null]);
  return unreadCount(userId);
}

export async function deleteNotification(userId: string, id: string) {
  await run('DELETE FROM notifications WHERE user_id = $1 AND id = $2', [userId, id]);
}

const ORDER_MESSAGES: Record<string, { title: string; body: (n: string) => string }> = {
  accepted: { title: 'Order confirmed', body: (n) => `The kitchen has accepted ${n} and will start cooking shortly.` },
  ready: { title: 'Food is ready', body: (n) => `${n} is packed and waiting for your rider.` },
  picked_up: { title: 'Rider on the way', body: (n) => `Your rider has collected ${n}. Track them live in the app.` },
  delivered: { title: 'Delivered', body: (n) => `${n} has been delivered. Enjoy your meal!` },
  cancelled: { title: 'Order cancelled', body: (n) => `${n} was cancelled.` }
};

/** Inbox entry for an order status change, if the customer wants order updates. */
export async function notifyOrderStatus(order: { id: string; orderNumber: string; customerId: string }, status: string, extra = '') {
  const msg = ORDER_MESSAGES[status];
  if (!msg || !(await customerProfileRow(order.customerId))) return;
  if (status !== 'cancelled' && !(await getPreferences(order.customerId)).orderUpdates) return;
  await notify(order.customerId, {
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

const contactRows = (userId: string) => many('SELECT * FROM contacts WHERE user_id = $1', [userId]);

export async function listContacts(userId: string) {
  return (await contactRows(userId)).sort((a, b) => a.name.localeCompare(b.name)).map(toContact);
}

export function addContact(userId: string, data: { name: string; phone: string; relationship?: string }) {
  return tx(async () => {
    const phone = cleanPhone(data.phone);
    const existing = await contactRows(userId);
    if (existing.length >= 200) throw new AccountError('You can save up to 200 people.');
    if (existing.some((c) => c.phone === phone)) throw new AccountError('That number is already in your People.');
    return toContact(
      await insert('contacts', {
        id: newId('ppl'),
        user_id: userId,
        name: data.name.trim(),
        phone,
        relationship: data.relationship?.trim() || '',
        created_at: now()
      })
    );
  });
}

async function ownContact(userId: string, id: string) {
  const c = await one('SELECT * FROM contacts WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!c) throw new AccountError('Person not found.', 404);
  return c;
}

export function updateContact(userId: string, id: string, data: { name?: string; phone?: string; relationship?: string }) {
  return tx(async () => {
    await ownContact(userId, id);
    const change: any = {};
    if (data.name !== undefined) change.name = data.name.trim();
    if (data.relationship !== undefined) change.relationship = data.relationship.trim();
    if (data.phone !== undefined) {
      const phone = cleanPhone(data.phone);
      if ((await contactRows(userId)).some((c) => c.phone === phone && c.id !== id)) {
        throw new AccountError('That number is already in your People.');
      }
      change.phone = phone;
    }
    return toContact(await patchRow('contacts', id, change));
  });
}

export function removeContact(userId: string, id: string) {
  return tx(async () => {
    await ownContact(userId, id);
    await run('DELETE FROM contacts WHERE id = $1', [id]);
    // Drop them from any group they were in.
    await run('UPDATE saved_groups SET member_ids = member_ids - $2::text WHERE user_id = $1 AND member_ids ? $2::text', [userId, id]);
  });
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

async function validateMembers(userId: string, ids: string[]) {
  const own = new Set((await contactRows(userId)).map((c) => c.id));
  const unique = [...new Set(ids)];
  if (unique.some((id) => !own.has(id))) throw new AccountError('A group member is not in your People.');
  return unique;
}

export async function listGroups(userId: string) {
  return (await many('SELECT * FROM saved_groups WHERE user_id = $1 ORDER BY created_at DESC', [userId])).map(toGroup);
}

export function createGroup(userId: string, data: GroupInput) {
  return tx(async () => {
    const { n } = await one('SELECT count(*) AS n FROM saved_groups WHERE user_id = $1', [userId]);
    if (n >= 50) throw new AccountError('You can save up to 50 groups.');
    return toGroup(
      await insert('saved_groups', {
        id: newId('grp'),
        user_id: userId,
        name: data.name.trim(),
        emoji: data.emoji || '👥',
        member_ids: await validateMembers(userId, data.memberIds),
        place: data.place || null,
        note: data.note?.trim() || '',
        created_at: now()
      })
    );
  });
}

export function updateGroup(userId: string, id: string, data: Partial<GroupInput>) {
  return tx(async () => {
    const g = await one('SELECT id FROM saved_groups WHERE id = $1 AND user_id = $2', [id, userId]);
    if (!g) throw new AccountError('Group not found.', 404);
    const change: any = {};
    if (data.name !== undefined) change.name = data.name.trim();
    if (data.emoji !== undefined) change.emoji = data.emoji;
    if (data.memberIds !== undefined) change.member_ids = await validateMembers(userId, data.memberIds);
    if (data.place !== undefined) change.place = data.place;
    if (data.note !== undefined) change.note = data.note.trim();
    return toGroup(await patchRow('saved_groups', id, change));
  });
}

export async function removeGroup(userId: string, id: string) {
  const removed = await run('DELETE FROM saved_groups WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!removed) throw new AccountError('Group not found.', 404);
}

// ---------------------------------------------------------------------------
// Business profile
// ---------------------------------------------------------------------------

export async function getBusiness(userId: string): Promise<BusinessProfile | null> {
  return (await profileOrThrow(userId)).business_json || null;
}

export async function setBusiness(userId: string, data: Omit<BusinessProfile, 'updatedAt'>): Promise<BusinessProfile> {
  const business: BusinessProfile = {
    companyName: data.companyName.trim(),
    tin: data.tin.trim().toUpperCase(),
    workEmail: data.workEmail.trim().toLowerCase(),
    billingAddress: data.billingAddress.trim(),
    updatedAt: now()
  };
  await patchCustomerProfile(userId, { business_json: business });
  return business;
}

export async function removeBusiness(userId: string) {
  await patchCustomerProfile(userId, { business_json: null });
}

// ---------------------------------------------------------------------------
// One-time offers. Remembered by a keyed hash of the phone number, so deleting an
// account and joining again does not earn them twice.
// ---------------------------------------------------------------------------

async function phoneHash(userId: string): Promise<string | null> {
  const phone = (await userRow(userId))?.phone;
  return phone ? crypto.createHmac('sha256', getJwtSecret()).update(`redeem:${phone}`).digest('hex') : null;
}

export async function hasRedeemed(userId: string, offer: string): Promise<boolean> {
  const hash = await phoneHash(userId);
  return !!hash && !!(await one('SELECT id FROM redemptions WHERE phone_hash = $1 AND offer = $2', [hash, offer]));
}

export async function recordRedemption(userId: string, offer: string, orderId?: string) {
  const hash = await phoneHash(userId);
  if (hash) await insert('redemptions', { id: newId('red'), phone_hash: hash, offer, order_id: orderId || null, created_at: now() });
}

/** A cancelled order gives its promo code back. */
export async function releaseRedemption(orderId: string) {
  await run('DELETE FROM redemptions WHERE order_id = $1', [orderId]);
}

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

function makeCode(name: string): string {
  const stem = (name || 'FRIEND').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'FRIEND';
  const tail = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
  return `${stem}${tail}`;
}

export function getReferralCode(userId: string, name: string): Promise<string> {
  return tx(async () => {
    const row = await profileOrThrow(userId);
    if (row.referral_code) return row.referral_code;
    let code = makeCode(name);
    while (await one('SELECT user_id FROM customer_profiles WHERE referral_code = $1', [code])) code = makeCode(name);
    await patchCustomerProfile(userId, { referral_code: code });
    return code;
  });
}

export async function getReferralSummary(userId: string, name: string) {
  const row = await profileOrThrow(userId);
  const code = row.referral_code || (await getReferralCode(userId, name));
  const invited = await one('SELECT count(*) AS joined, count(*) FILTER (WHERE referral_rewarded) AS completed FROM customer_profiles WHERE referred_by = $1', [userId]);
  const { earned } = await one(`SELECT coalesce(sum(amount), 0) AS earned FROM wallet_transactions WHERE user_id = $1 AND type = 'referral_reward'`, [userId]);
  return {
    code,
    link: inviteBaseUrl() ? `${inviteBaseUrl()}/?ref=${encodeURIComponent(code)}` : null,
    ...referralAmounts(),
    joined: invited.joined,
    completed: invited.completed,
    earned,
    canRedeem: !row.referred_by && !(await hasOrders(userId)) && !(await hasRedeemed(userId, 'referral')),
    redeemedCode: row.referred_by ? row.referred_with_code || null : null
  };
}

async function hasOrders(userId: string): Promise<boolean> {
  return !!(await one(`SELECT id FROM orders WHERE customer_id = $1 AND status <> 'cancelled' LIMIT 1`, [userId]));
}

/** A new customer enters a friend's code. Gives them a welcome credit and links the friend's reward. */
export function redeemReferral(userId: string, rawCode: string) {
  return tx(async () => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) throw new AccountError('Enter an invite code.');
    const row = await profileOrThrow(userId);
    if (row.referred_by || (await hasRedeemed(userId, 'referral'))) throw new AccountError('You have already used an invite code.');
    if (await hasOrders(userId)) throw new AccountError('Invite codes are for new customers before their first order.');
    const referrer = await one('SELECT user_id FROM customer_profiles WHERE referral_code = $1', [code]);
    if (!referrer) throw new AccountError('That invite code is not valid.');
    if (referrer.user_id === userId) throw new AccountError('You cannot use your own invite code.');

    await recordRedemption(userId, 'referral');
    await patchCustomerProfile(userId, { referred_by: referrer.user_id, referred_with_code: code, referral_rewarded: false });
    const { friendGhs, referrerGhs } = referralAmounts();
    if (friendGhs > 0) {
      await addWalletEntry(userId, friendGhs, 'referral_welcome', `Welcome credit from invite code ${code}`);
      await notify(userId, {
        kind: 'wallet',
        title: `GHS ${friendGhs.toFixed(2)} added to your wallet`,
        body: 'Your invite credit is ready. Switch on FreshBite Cash at checkout to use it.'
      });
    }
    await notify(referrer.user_id, {
      kind: 'referral',
      title: 'A friend joined with your code',
      body: referrerGhs > 0
        ? `You'll get GHS ${referrerGhs.toFixed(2)} FreshBite Cash when their first order is delivered.`
        : 'Thanks for spreading the word!'
    });
    return { friendGhs };
  });
}

/** Called when an order is delivered: pays the referrer once, on the friend's first delivery. */
export function rewardReferrerIfDue(customerId: string) {
  return tx(async () => {
    const row = await customerProfileRow(customerId);
    if (!row?.referred_by || row.referral_rewarded) return;
    await patchCustomerProfile(customerId, { referral_rewarded: true });
    const { referrerGhs } = referralAmounts();
    if (referrerGhs <= 0 || !(await customerProfileRow(row.referred_by))) return;
    await addWalletEntry(row.referred_by, referrerGhs, 'referral_reward', 'Invite reward: your friend received their first order');
    await notify(row.referred_by, {
      kind: 'referral',
      title: `You earned GHS ${referrerGhs.toFixed(2)}`,
      body: 'Your friend got their first FreshBite order. The reward is in your wallet.'
    });
  });
}

// ---------------------------------------------------------------------------
// Account overview and clean-up
// ---------------------------------------------------------------------------

export async function getAccountOverview(userId: string, name: string) {
  const row = await profileOrThrow(userId);
  const counts = await one(
    'SELECT (SELECT count(*) FROM contacts WHERE user_id = $1) AS people, (SELECT count(*) FROM saved_groups WHERE user_id = $1) AS groups',
    [userId]
  );
  return {
    preferences: await getPreferences(userId),
    savedPlaces: row.saved_addresses_json || [],
    defaultAddress: row.default_address || '',
    defaultLocation: row.default_location_json || null,
    business: row.business_json || null,
    walletBalance: await walletBalance(userId),
    unreadCount: await unreadCount(userId),
    referral: await getReferralSummary(userId, name),
    peopleCount: counts.people,
    groupCount: counts.groups,
    rating: await customerRating(userId)
  };
}

/** With fewer ratings than this, the customer could work out which rider gave which. */
const MIN_RATINGS = 3;

/** What riders gave this customer: the average only, never who gave what. */
export async function customerRating(userId: string): Promise<{ average: number; count: number } | null> {
  const r = await one('SELECT count(customer_rating) AS n, round(avg(customer_rating), 1) AS average FROM orders WHERE customer_id = $1', [userId]);
  return r.n >= MIN_RATINGS ? { average: Number(r.average), count: r.n } : null;
}

/** Removes everything personal kept in the account tables. */
export function deleteAccountData(userId: string) {
  return tx(async () => {
    for (const table of ['contacts', 'saved_groups', 'notifications', 'wallet_transactions', 'support_tickets', 'shopping_lists', 'group_cart_members']) {
      await run(`DELETE FROM ${table} WHERE user_id = $1`, [userId]);
    }
    await run('DELETE FROM group_carts WHERE host_id = $1', [userId]);
    // A paid gift card belongs to whoever holds the code, so it stays usable without the buyer's details.
    await run(`UPDATE gift_cards SET buyer_id = 'deleted', buyer_name = NULL, recipient_name = NULL, message = NULL WHERE buyer_id = $1`, [userId]);
    await run(`UPDATE gift_cards SET redeemed_by = 'deleted' WHERE redeemed_by = $1`, [userId]);
  });
}
