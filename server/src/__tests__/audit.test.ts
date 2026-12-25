/** Regressions found in the December 2026 redesign audit. Each failed before its fix. */
import { beforeAll, describe, expect, it } from 'vitest';
import { initDatabase, patchOrder, setSetting } from '../database/db';
import { createOrderSchema } from '../middleware/validate';
import * as Account from '../services/AccountService';
import { AuthService } from '../services/AuthService';
import * as Groups from '../services/GroupCartService';
import { OrderService } from '../services/OrderService';

const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };
const pick = [{ productId: 'prod-1', quantity: 1 }];
let n = 30000000;
const newCustomer = async (name: string) => (await AuthService.registerCustomerWithPhone({ phone: `+2332${n++}`, name })).user;

beforeAll(async () => {
  await initDatabase();
  await setSetting('kitchen_open', true);
});

describe('a group whose order falls through', () => {
  it('opens again so the host can retry, and tells the guests', async () => {
    const host = await newCustomer('Retry Host');
    const guest = await newCustomer('Retry Guest');
    const g = await Groups.createGroupCart(host, 'Lunch');
    await Groups.joinGroupCart(guest, g.code);
    await Groups.setPicks(guest.id, g.id, pick);
    const input = { items: pick, paymentMethod: 'momo' as const, deliveryAddress: address, groupCartId: g.id };
    const order = await OrderService.createOrder(host, input);
    await OrderService.updateOrderStatus(order.id, 'cancelled', { id: host.id, role: 'customer' });

    expect((await Groups.listGroupCarts(host.id))[0]).toMatchObject({ status: 'open', orderNumber: null });
    expect((await Account.listNotifications(guest.id))[0].title).toMatch(/cancelled/i);
    await OrderService.createOrder(host, input);
  });

  it('does not tell guests an unpaid order was placed', async () => {
    const host = await newCustomer('Unpaid Host');
    const guest = await newCustomer('Unpaid Guest');
    const g = await Groups.createGroupCart(host, 'Dinner');
    await Groups.joinGroupCart(guest, g.code);
    const order = await OrderService.createOrder(host, { items: pick, paymentMethod: 'momo', deliveryAddress: address, groupCartId: g.id });
    const titles = async () => (await Account.listNotifications(guest.id)).map((x) => x.title);
    expect(await titles()).not.toContain('Dinner: order placed');
    await OrderService.markPaid(order.id, 'ref_group_paid', order.total);
    expect(await titles()).toContain('Dinner: order placed');
  });
});

describe('customer rating', () => {
  it('stays hidden until three riders have rated, so nobody can tell who gave it', async () => {
    const c = await newCustomer('Private Rating');
    for (const [i, stars] of [5, 4, 3].entries()) {
      const order = await OrderService.createOrder(c, { items: pick, paymentMethod: 'cash', deliveryAddress: address });
      await patchOrder(order.id, { driver_id: `drv_${i}`, status: 'delivered' });
      expect(await Account.customerRating(c.id)).toBeNull();
      await OrderService.rateCustomer(order.id, `drv_${i}`, stars);
    }
    expect(await Account.customerRating(c.id)).toEqual({ average: 4, count: 3 });
  });
});

describe('group picks', () => {
  it('refuses a note too long for the host to order with "For <name>" in front', async () => {
    const host = await newCustomer('Note Host');
    const g = await Groups.createGroupCart(host, 'Notes');
    const long = [{ productId: 'prod-1', quantity: 1, specialInstructions: 'x'.repeat(480) }];
    const { groupCartPicksSchema } = await import('../middleware/validate');
    expect(groupCartPicksSchema.safeParse({ items: long }).success).toBe(false);
    const longest = { productId: 'prod-1', quantity: 1, specialInstructions: `For ${'n'.repeat(100)}. ${'x'.repeat(300)}` };
    expect(createOrderSchema.safeParse({ items: [longest], paymentMethod: 'cash', deliveryAddress: address }).success).toBe(true);
    expect(g.status).toBe('open');
  });
});

describe('my-data download', () => {
  it('leaves out what other people in a group chose', async () => {
    const host = await newCustomer('Export Host');
    const guest = await newCustomer('Secret Guest');
    const g = await Groups.createGroupCart(host, 'Export');
    await Groups.joinGroupCart(guest, g.code);
    await Groups.setPicks(guest.id, g.id, pick);
    const { PrivacyController } = await import('../controllers/PrivacyController');
    let body: any;
    await PrivacyController.getMyData({ user: { ...host, role: 'customer' } } as any, { status: () => ({ json: () => undefined }), json: (b: any) => (body = b) } as any);
    expect(body.groupCheckouts).toHaveLength(1);
    expect(JSON.stringify(body)).not.toContain('Secret Guest');
  });
});
