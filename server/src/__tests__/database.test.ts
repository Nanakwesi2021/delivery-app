import { beforeAll, describe, expect, it, vi } from 'vitest';
import { afterCommit, initDatabase, many, one, patchDriverProfile, savePassword, setSetting, storageStatus, tx, userRow } from '../database/db';
import * as Account from '../services/AccountService';
import { AuthService } from '../services/AuthService';
import { DispatchService } from '../services/DispatchService';
import { OrderService } from '../services/OrderService';
import { PaystackService } from '../services/PaystackService';

const kitchen = { id: 'usr_chef_01', role: 'kitchen' };
const admin = { id: 'usr_admin_01', role: 'admin' };
let seq = 0;
const customer = async () => (await AuthService.registerCustomerWithPhone({ phone: `+23320${1000000 + ++seq}`, name: 'Race Test' })).user;
const order = (user: any, extra: any = {}) =>
  OrderService.createOrder(user, {
    items: [{ productId: 'prod-1', quantity: 1 }],
    paymentMethod: 'cash',
    deliveryAddress: { street: 'House 14, Osu' },
    ...extra
  });
const worked = (results: PromiseSettledResult<any>[]) => results.filter((r) => r.status === 'fulfilled').length;

beforeAll(async () => {
  await initDatabase();
  await patchDriverProfile('usr_driver_01', { is_online: true });
});

describe('all or nothing', () => {
  it('undoes every step when a later one fails, and sends no live update', async () => {
    const told = vi.fn();
    await expect(
      tx(async () => {
        await setSetting('half_done', true);
        afterCommit(told);
        throw new Error('power cut');
      })
    ).rejects.toThrow('power cut');
    expect(await one(`SELECT * FROM settings WHERE key = 'half_done'`)).toBeUndefined();
    expect(told).not.toHaveBeenCalled();
  });
  it('a failed inner step can be handled without losing the outer work', async () => {
    const told: string[] = [];
    await tx(async () => {
      await setSetting('outer', 1);
      afterCommit(() => told.push('outer'));
      await tx(async () => {
        await setSetting('inner', 1);
        afterCommit(() => told.push('inner'));
        await one('SELECT * FROM no_such_table');
      }).catch(() => undefined);
      await setSetting('outer_after', 1);
    });
    expect((await many(`SELECT key FROM settings WHERE key IN ('outer', 'inner', 'outer_after') ORDER BY key`)).map((r) => r.key)).toEqual(['outer', 'outer_after']);
    expect(told).toEqual(['outer']);
  });
  it('an order that cannot be finished leaves nothing behind', async () => {
    const user = await customer();
    await Account.addWalletEntry(user.id, 20, 'adjustment', 'test');
    const broken = vi.spyOn(OrderService as any, 'logEvent').mockRejectedValueOnce(new Error('disk full'));
    await expect(order(user, { useWalletCredit: true, promoCode: 'OSUFIRST' })).rejects.toThrow('disk full');
    broken.mockRestore();
    expect(await OrderService.getOrdersFor({ id: user.id, role: 'customer' })).toEqual([]);
    expect(await Account.walletBalance(user.id)).toBe(20);
    expect(await Account.hasRedeemed(user.id, 'promo:OSUFIRST')).toBe(false);
  });
});

describe('requests arriving at the same moment', () => {
  it('spends wallet credit once', async () => {
    const user = await customer();
    await Account.addWalletEntry(user.id, 30, 'adjustment', 'test');
    const orders = await Promise.all(Array.from({ length: 5 }, () => order(user, { useWalletCredit: true })));
    expect(orders.reduce((s, o) => s + o.walletApplied, 0)).toBe(30);
    expect(await Account.walletBalance(user.id)).toBe(0);
  });
  it('makes one order from a double tap, and accepts a promo code once', async () => {
    const user = await customer();
    const same = await Promise.all(Array.from({ length: 5 }, () => order(user, { clientRequestId: 'double-tap-1' })));
    expect(new Set(same.map((o) => o.id)).size).toBe(1);
    expect(worked(await Promise.allSettled(Array.from({ length: 5 }, () => order(user, { promoCode: 'FRESHBITE10' }))))).toBe(1);
  });
  it('gives an order to one rider once, and pays for the delivery once', async () => {
    const o = await order(await customer());
    for (const s of ['accepted', 'preparing']) await OrderService.updateOrderStatus(o.id, s, kitchen);
    const offer = (await DispatchService.getLiveOffersForDriver('usr_driver_01')).find((x) => x.orderId === o.id)!;
    expect(worked(await Promise.allSettled(Array.from({ length: 4 }, () => DispatchService.acceptOffer(offer.id, 'usr_driver_01'))))).toBe(1);
    // Declining late must not send the order to a second rider.
    await DispatchService.declineOffer(offer.id, 'usr_driver_01');
    expect((await one('SELECT status FROM driver_offers WHERE id = $1', [offer.id])).status).toBe('accepted');
    for (const s of ['ready', 'picked_up']) await OrderService.updateOrderStatus(o.id, s, admin);
    expect(worked(await Promise.allSettled(Array.from({ length: 4 }, () => OrderService.updateOrderStatus(o.id, 'delivered', admin))))).toBe(1);
    expect(await many('SELECT amount_ghs, cash_collected FROM driver_payouts WHERE order_id = $1', [o.id])).toEqual([{ amount_ghs: 8, cash_collected: 55 }]);
  });
  it('records a repeated payment webhook once, and refunds once', async () => {
    const o = await order(await customer(), { paymentMethod: 'momo' });
    const marked = await Promise.all(Array.from({ length: 4 }, () => OrderService.markPaid(o.id, 'ref_same', o.total)));
    expect(marked.filter(Boolean)).toHaveLength(1);
    await OrderService.updateOrderStatus(o.id, 'cancelled', kitchen);
    const paystack = vi.spyOn(PaystackService, 'refund').mockResolvedValue(undefined as any);
    expect(worked(await Promise.allSettled(Array.from({ length: 4 }, () => OrderService.refund(o.id, false, admin))))).toBe(1);
    expect(paystack).toHaveBeenCalledTimes(1);
    paystack.mockRestore();
  });
  it('a refund Paystack refuses can be tried again', async () => {
    const o = await order(await customer(), { paymentMethod: 'momo' });
    await OrderService.markPaid(o.id, 'ref_refused', o.total);
    await OrderService.updateOrderStatus(o.id, 'cancelled', kitchen);
    const paystack = vi.spyOn(PaystackService, 'refund').mockRejectedValueOnce(new Error('down'));
    await expect(OrderService.refund(o.id, false, admin)).rejects.toThrow(/Refund failed/);
    paystack.mockRestore();
    expect((await OrderService.getOrderById(o.id))!.refund!.status).toBe('due');
  });
});

describe('sessions and health', () => {
  it('finds the open connections whose session has ended', async () => {
    const [a, b] = [await customer(), await customer()];
    const sessions = [{ id: a.id, role: 'customer', tv: 0 }, { id: b.id, role: 'customer', tv: 0 }, { id: 'gone', role: 'customer', tv: 0 }];
    await savePassword(b.id, 'hash');
    expect((await AuthService.endedSessions(sessions)).map((s) => s.id)).toEqual([b.id, 'gone']);
  });
  it('setting a password activates the account and ends old sessions', async () => {
    const before = await userRow('usr_driver_01');
    await savePassword('usr_driver_01', 'hash', 'active');
    expect(await userRow('usr_driver_01')).toMatchObject({ status: 'active', token_version: (before.token_version || 0) + 1 });
  });
  it('reports that it is working', async () => {
    expect(await storageStatus()).toMatchObject({ ok: true });
  });
});
