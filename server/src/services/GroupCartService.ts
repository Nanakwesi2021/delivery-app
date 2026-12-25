import crypto from 'crypto';
import { insert, many, one, patch, run, tx } from '../database/db';
import { emit } from '../realtime';
import { AccountError, notify } from './AccountService';
import { randomCode } from './GiftCardService';
import { OrderItemRequest, priceOrder, PricingError } from './PricingService';

/**
 * Group checkout: a host shares a code, everyone adds their own picks from their own
 * phone, and the host pays for all of it as one normal order.
 */
const MAX_MEMBERS = 20;
/** One order holds at most this many lines (see createOrderSchema). */
const MAX_LINES = 50;
const LIFETIME_MS = 24 * 3600_000;

const isOver = (c: any) => ['ordered', 'cancelled'].includes(c.status) || Date.now() - new Date(c.created_at).getTime() > LIFETIME_MS;

async function view(cart: any, viewerId: string) {
  const members = await many('SELECT * FROM group_cart_members WHERE cart_id = $1 ORDER BY created_at, id', [cart.id]);
  return {
    id: cart.id as string,
    code: cart.code as string,
    name: cart.name as string,
    status: (isOver(cart) && cart.status !== 'ordered' ? 'cancelled' : cart.status) as 'open' | 'locked' | 'ordered' | 'cancelled',
    isHost: cart.host_id === viewerId,
    orderNumber: (cart.order_number as string) || null,
    createdAt: cart.created_at,
    // No user ids: people in a group see each other's names and picks, nothing else.
    members: members.map((m) => ({
      id: m.id as string,
      name: m.user_name as string,
      isHost: m.user_id === cart.host_id,
      isMe: m.user_id === viewerId,
      items: m.items_json as OrderItemRequest[]
    }))
  };
}
export type GroupCart = Awaited<ReturnType<typeof view>>;

/** Everyone in the group sees the change straight away. */
async function broadcast(cartId: string) {
  const cart = await one('SELECT * FROM group_carts WHERE id = $1', [cartId]);
  if (!cart) return;
  for (const m of await many('SELECT user_id FROM group_cart_members WHERE cart_id = $1', [cartId])) {
    emit(`room:customer_${m.user_id}`, 'GROUP_CART', await view(cart, m.user_id));
  }
}

async function cartFor(userId: string, id: string) {
  const cart = await one('SELECT c.* FROM group_carts c JOIN group_cart_members m ON m.cart_id = c.id WHERE c.id = $1 AND m.user_id = $2', [id, userId]);
  if (!cart) throw new AccountError('Group not found.', 404);
  return cart;
}

async function changed(id: string, viewerId: string): Promise<GroupCart> {
  await broadcast(id);
  return view(await one('SELECT * FROM group_carts WHERE id = $1', [id]), viewerId);
}

const addMember = (cartId: string, user: { id: string; name: string }) =>
  insert('group_cart_members', { id: `gcm_${crypto.randomUUID()}`, cart_id: cartId, user_id: user.id, user_name: user.name, items_json: [], created_at: new Date().toISOString() });

export async function listGroupCarts(userId: string): Promise<GroupCart[]> {
  const carts = await many(
    `SELECT c.* FROM group_carts c JOIN group_cart_members m ON m.cart_id = c.id WHERE m.user_id = $1 AND c.status <> 'cancelled' ORDER BY c.created_at DESC LIMIT 20`,
    [userId]
  );
  return (await Promise.all(carts.map((c) => view(c, userId)))).filter((c) => c.status !== 'cancelled');
}

export function createGroupCart(user: { id: string; name: string }, name: string): Promise<GroupCart> {
  return tx(async () => {
    const mine = await many(`SELECT * FROM group_carts WHERE host_id = $1 AND status IN ('open', 'locked')`, [user.id]);
    if (mine.filter((c) => !isOver(c)).length >= 5) throw new AccountError('You already have 5 open groups. Close one first.');
    let code = randomCode(8);
    while (await one('SELECT id FROM group_carts WHERE code = $1', [code])) code = randomCode(8);
    const cart = await insert('group_carts', { id: `gct_${crypto.randomUUID()}`, code, host_id: user.id, name, created_at: new Date().toISOString() });
    await addMember(cart.id, user);
    return view(cart, user.id);
  });
}

export function joinGroupCart(user: { id: string; name: string }, rawCode: string): Promise<GroupCart> {
  return tx(async () => {
    const cart = await one('SELECT * FROM group_carts WHERE code = $1', [rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '')]);
    if (!cart) throw new AccountError('That group code is not valid.', 404);
    if (await one('SELECT id FROM group_cart_members WHERE cart_id = $1 AND user_id = $2', [cart.id, user.id])) return view(cart, user.id);
    if (isOver(cart)) throw new AccountError('This group order has already closed.', 409);
    if (cart.status === 'locked') throw new AccountError('The host is checking out, so this group is closed for now.', 409);
    const { n } = await one('SELECT count(*) AS n FROM group_cart_members WHERE cart_id = $1', [cart.id]);
    if (n >= MAX_MEMBERS) throw new AccountError(`A group can have up to ${MAX_MEMBERS} people.`, 409);
    await addMember(cart.id, user);
    return changed(cart.id, user.id);
  });
}

/** Replaces one person's picks. */
export function setPicks(userId: string, id: string, items: OrderItemRequest[]): Promise<GroupCart> {
  return tx(async () => {
    const cart = await cartFor(userId, id);
    if (isOver(cart)) throw new AccountError('This group order has already closed.', 409);
    if (cart.status === 'locked') throw new AccountError('The host is checking out, so picks can no longer change.', 409);
    try {
      if (items.length) await priceOrder(items);
    } catch (err) {
      if (err instanceof PricingError) throw new AccountError(err.message);
      throw err;
    }
    const { n } = await one('SELECT coalesce(sum(jsonb_array_length(items_json)), 0) AS n FROM group_cart_members WHERE cart_id = $1 AND user_id <> $2', [id, userId]);
    if (Number(n) + items.length > MAX_LINES) throw new AccountError(`One group order can hold up to ${MAX_LINES} dishes.`, 409);
    await run('UPDATE group_cart_members SET items_json = $3::jsonb WHERE cart_id = $1 AND user_id = $2', [id, userId, JSON.stringify(items)]);
    return changed(id, userId);
  });
}

/** Host only: stop changes while paying, open it again, or call it off. */
export function setGroupStatus(userId: string, id: string, status: 'open' | 'locked' | 'cancelled'): Promise<GroupCart> {
  return tx(async () => {
    const cart = await cartFor(userId, id);
    if (cart.host_id !== userId) throw new AccountError('Only the host can do that.', 403);
    if (isOver(cart)) throw new AccountError('This group order has already closed.', 409);
    await patch('group_carts', id, { status });
    return changed(id, userId);
  });
}

export function leaveGroupCart(userId: string, id: string) {
  return tx(async () => {
    const cart = await cartFor(userId, id);
    if (cart.host_id === userId) throw new AccountError('You are the host. Close the group instead.');
    if (cart.status === 'locked' && !isOver(cart)) throw new AccountError('The host is checking out. Ask them to reopen the group first.', 409);
    await run('DELETE FROM group_cart_members WHERE cart_id = $1 AND user_id = $2', [id, userId]);
    await broadcast(id);
  });
}

/** Called while the host's order is being saved, in the same transaction. */
export async function markGroupOrdered(id: string, hostId: string, orderNumber: string) {
  const cart = await cartFor(hostId, id);
  if (cart.host_id !== hostId) throw new AccountError('Only the host can order for the group.', 403);
  if (isOver(cart)) throw new AccountError('This group order has already closed.', 409);
  await patch('group_carts', id, { status: 'ordered', order_number: orderNumber });
  await broadcast(id);
}

async function tellGuests(cart: any, title: string, body: string) {
  for (const m of await many('SELECT user_id FROM group_cart_members WHERE cart_id = $1 AND user_id <> $2', [cart.id, cart.host_id])) {
    await notify(m.user_id, { kind: 'order', title: `${cart.name}: ${title}`, body });
  }
}

/** The order is with the kitchen: cash, or the payment has arrived. */
export async function groupOrderConfirmed(orderNumber: string) {
  const cart = await one('SELECT * FROM group_carts WHERE order_number = $1', [orderNumber]);
  if (cart) await tellGuests(cart, 'order placed', `The host has ordered for the group (${orderNumber}).`);
}

/** The order was cancelled or never paid: the picks are still there, so the host can try again. */
export async function groupOrderCancelled(orderNumber: string) {
  const cart = await one('SELECT * FROM group_carts WHERE order_number = $1', [orderNumber]);
  if (!cart) return;
  await patch('group_carts', cart.id, { status: 'open', order_number: null });
  await tellGuests(cart, 'order cancelled', `Order ${orderNumber} was cancelled. The host can order again while the group is open.`);
  await broadcast(cart.id);
}

/** For the my-data download: this person's part only, not what others chose. */
export async function myGroupCarts(userId: string) {
  return (await listGroupCarts(userId)).map(({ members, ...g }) => ({ ...g, myPicks: members.find((m) => m.isMe)?.items || [] }));
}
