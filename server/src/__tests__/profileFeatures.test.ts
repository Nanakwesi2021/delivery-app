import { beforeAll, describe, expect, it } from 'vitest';
import { initDatabase, one, orderRow, patchOrder, setSetting } from '../database/db';
import { createOrderSchema } from '../middleware/validate';
import { AuthService } from '../services/AuthService';
import { OrderService } from '../services/OrderService';
import * as Account from '../services/AccountService';
import * as Gifts from '../services/GiftCardService';
import * as Groups from '../services/GroupCartService';
import * as Lists from '../services/ShoppingListService';

const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };
let n = 10000000;
const newCustomer = async (name: string) => (await AuthService.registerCustomerWithPhone({ phone: `+2332${n++}`, name })).user;
const pick = [{ productId: 'prod-1', quantity: 1 }];

beforeAll(async () => {
  await initDatabase();
  await setSetting('kitchen_open', true);
});

describe('gift cards', () => {
  const buy = async (buyer: any, reference: string) => {
    await Gifts.createGiftCard(buyer, { amount: 50, recipientName: 'Esi', message: 'Enjoy', design: 'classic' }, reference);
    return (await one('SELECT code FROM gift_cards WHERE payment_reference = $1', [reference])).code as string;
  };

  it('works only once paid in full, and only once', async () => {
    const buyer = await newCustomer('Gift Buyer');
    const friend = await newCustomer('Gift Friend');
    const code = await buy(buyer, 'ref_gift_1');

    await expect(Gifts.redeemGiftCard(friend, code)).rejects.toThrow(/not valid/);
    expect((await Gifts.giftCardByReference(buyer.id, 'ref_gift_1'))!.code).toBe('');
    expect(await Gifts.activateGiftCard({ reference: 'ref_gift_1', amount: 100, currency: 'GHS' })).toBe(false);
    expect(await Gifts.activateGiftCard({ reference: 'ref_gift_1', amount: 5000, currency: 'NGN' })).toBe(false);
    expect(await Gifts.listGiftCards(buyer.id)).toEqual([]);

    expect(await Gifts.activateGiftCard({ reference: 'ref_gift_1', amount: 5000, currency: 'GHS' })).toBe(true);
    const [card] = await Gifts.listGiftCards(buyer.id);
    expect(await Gifts.redeemGiftCard(friend, card.code.toLowerCase())).toMatchObject({ amount: 50, from: 'Gift Buyer', walletBalance: 50 });
    // A repeated webhook must not bring a used card back to life.
    expect(await Gifts.activateGiftCard({ reference: 'ref_gift_1', amount: 5000, currency: 'GHS' })).toBe(true);
    await expect(Gifts.redeemGiftCard(buyer, card.code)).rejects.toThrow(/already been used/);
    expect(await Account.walletBalance(friend.id)).toBe(50);
  });

  it('still works after the buyer deletes their account', async () => {
    const buyer = await newCustomer('Leaving Buyer');
    const friend = await newCustomer('Left Friend');
    const code = await buy(buyer, 'ref_gift_2');
    await Gifts.activateGiftCard({ reference: 'ref_gift_2', amount: 5000, currency: 'GHS' });
    await Account.deleteAccountData(buyer.id);
    expect(await Gifts.redeemGiftCard(friend, code)).toMatchObject({ amount: 50, from: '', message: '' });
  });
});

describe('group checkout', () => {
  it('collects picks and closes when the host orders', async () => {
    const host = await newCustomer('Host');
    const guest = await newCustomer('Guest');
    const stranger = await newCustomer('Stranger');
    const g = await Groups.createGroupCart(host, 'Friday lunch');

    await Groups.joinGroupCart(guest, g.code.toLowerCase());
    await Groups.joinGroupCart(guest, g.code); // opening the link twice is fine
    const withPicks = await Groups.setPicks(guest.id, g.id, pick);
    expect(withPicks.members.map((m) => m.items.length)).toEqual([0, 1]);
    expect(JSON.stringify(withPicks)).not.toContain(host.id);

    await expect(Groups.setPicks(guest.id, g.id, [{ productId: 'nope', quantity: 1 }])).rejects.toThrow(/no longer on the menu/);
    await expect(Groups.setPicks(stranger.id, g.id, pick)).rejects.toThrow(/not found/);
    await expect(Groups.setGroupStatus(guest.id, g.id, 'locked')).rejects.toThrow(/host/);

    await Groups.setGroupStatus(host.id, g.id, 'locked');
    await expect(Groups.setPicks(guest.id, g.id, [])).rejects.toThrow(/checking out/);
    await expect(Groups.joinGroupCart(stranger, g.code)).rejects.toThrow(/checking out/);
    await expect(Groups.leaveGroupCart(guest.id, g.id)).rejects.toThrow(/checking out/);

    const input = { items: pick, paymentMethod: 'cash' as const, deliveryAddress: address, groupCartId: g.id };
    await expect(OrderService.createOrder(guest, input)).rejects.toThrow(/host/);
    // The request check must let the group through, or the group would stay open after paying.
    expect(createOrderSchema.parse(input).groupCartId).toBe(g.id);
    const order = await OrderService.createOrder(host, input);
    expect((await Groups.listGroupCarts(guest.id))[0]).toMatchObject({ status: 'ordered', orderNumber: order.orderNumber });
    expect((await Account.listNotifications(guest.id))[0].title).toBe('Friday lunch: order placed');
    // The group is paid for once; the failed second order leaves nothing behind.
    await expect(OrderService.createOrder(host, input)).rejects.toThrow(/already closed/);
    expect(await OrderService.getOrdersFor({ id: host.id, role: 'customer' })).toHaveLength(1);
  });

  it('refuses more dishes than one order can hold', async () => {
    const host = await newCustomer('Big Host');
    const guest = await newCustomer('Big Guest');
    const g = await Groups.createGroupCart(host, 'Party');
    await Groups.joinGroupCart(guest, g.code);
    await Groups.setPicks(host.id, g.id, Array(30).fill(pick[0]));
    await expect(Groups.setPicks(guest.id, g.id, Array(21).fill(pick[0]))).rejects.toThrow(/up to 50/);
    await Groups.setPicks(guest.id, g.id, Array(20).fill(pick[0]));
  });
});

describe('shopping lists', () => {
  it('are private and editable', async () => {
    const a = await newCustomer('List A');
    const b = await newCustomer('List B');
    const items = [{ productId: 'prod-1', name: 'Burger', addonIds: [], quantity: 2 }];
    const list = await Lists.createShoppingList(a.id, { name: 'Weekly', items });
    expect(await Lists.listShoppingLists(b.id)).toEqual([]);
    await expect(Lists.updateShoppingList(b.id, list.id, { name: 'x' })).rejects.toThrow(/not found/);
    await expect(Lists.removeShoppingList(b.id, list.id)).rejects.toThrow(/not found/);
    expect(await Lists.updateShoppingList(a.id, list.id, { name: 'Weekend' })).toMatchObject({ name: 'Weekend', items });
    await Lists.removeShoppingList(a.id, list.id);
    expect(await Lists.listShoppingLists(a.id)).toEqual([]);
  });
});

describe('customer rating', () => {
  it('comes from the rider who delivered, once', async () => {
    const c = await newCustomer('Rated');
    expect(await Account.customerRating(c.id)).toBeNull();
    const order = await OrderService.createOrder(c, { items: pick, paymentMethod: 'cash', deliveryAddress: address });
    await patchOrder(order.id, { driver_id: 'drv_x' });
    await expect(OrderService.rateCustomer(order.id, 'drv_x', 5)).rejects.toThrow(/after delivering/);
    await patchOrder(order.id, { status: 'delivered' });
    await expect(OrderService.rateCustomer(order.id, 'drv_y', 1)).rejects.toThrow(/after delivering/);
    await OrderService.rateCustomer(order.id, 'drv_x', 4);
    await expect(OrderService.rateCustomer(order.id, 'drv_x', 1)).rejects.toThrow(/once/);
    expect((await orderRow(order.id)).customer_rating).toBe(4);
  });
});
