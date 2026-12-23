import { describe, it, expect, beforeAll } from 'vitest';
import { initDatabase, setSetting } from '../database/db';
import { AuthService } from '../services/AuthService';
import { OrderService } from '../services/OrderService';
import * as Account from '../services/AccountService';
import { SupportService } from '../services/SupportService';

const kitchen = { id: 'usr_chef_01', role: 'kitchen' };
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };
const rand = () => String(Math.floor(200000000 + Math.random() * 99999999)).slice(0, 8);

async function newCustomer(name: string) {
  const { user } = await AuthService.registerCustomerWithPhone({ phone: `+2332${rand()}`, name });
  return user;
}

beforeAll(async () => {
  await initDatabase();
  await setSetting('kitchen_open', true);
});

describe('referrals and wallet', () => {
  it('credits the friend on sign-up and the referrer on first delivery', async () => {
    const ama = await newCustomer('Ama Referrer');
    const kofi = await newCustomer('Kofi Friend');
    const code = await Account.getReferralCode(ama.id, ama.name);

    await expect(Account.redeemReferral(ama.id, code)).rejects.toThrow(/own/);
    await Account.redeemReferral(kofi.id, code.toLowerCase());
    expect(await Account.walletBalance(kofi.id)).toBe(15);
    await expect(Account.redeemReferral(kofi.id, code)).rejects.toThrow(/already/);

    const order = await OrderService.createOrder(kofi, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address,
      useWalletCredit: true
    });
    // prod-1 GHS 45 + GHS 10 delivery - GHS 15 cash
    expect(order.total).toBe(40);
    expect(order.walletApplied).toBe(15);
    expect(await Account.walletBalance(kofi.id)).toBe(0);

    for (const s of ['accepted', 'preparing', 'ready']) await OrderService.updateOrderStatus(order.id, s, kitchen);
    await OrderService.updateOrderStatus(order.id, 'picked_up', { id: 'admin', role: 'admin' });
    await OrderService.updateOrderStatus(order.id, 'delivered', { id: 'admin', role: 'admin' });

    expect(await Account.walletBalance(ama.id)).toBe(25);
    expect(await Account.getReferralSummary(ama.id, ama.name)).toMatchObject({ joined: 1, completed: 1, earned: 25 });
    // Only once.
    await Account.rewardReferrerIfDue(kofi.id);
    expect(await Account.walletBalance(ama.id)).toBe(25);
  });

  it('refunds FreshBite Cash when an order is cancelled', async () => {
    const c = await newCustomer('Refund Test');
    await Account.addWalletEntry(c.id, 100, 'adjustment', 'Test credit');
    const order = await OrderService.createOrder(c, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'momo',
      deliveryAddress: address,
      useWalletCredit: true
    });
    expect(order.total).toBe(0);
    expect(order.paymentStatus).toBe('paid');
    expect(await Account.walletBalance(c.id)).toBe(45);

    await OrderService.updateOrderStatus(order.id, 'cancelled', { id: c.id, role: 'customer' });
    expect(await Account.walletBalance(c.id)).toBe(100);
    // Idempotent.
    await Account.refundWalletForOrder(c.id, order.id, order.orderNumber);
    expect(await Account.walletBalance(c.id)).toBe(100);
  });
});

describe('orders use account details', () => {
  it('passes allergies to the kitchen and puts the business on the receipt', async () => {
    const c = await newCustomer('Business Buyer');
    await Account.updatePreferences(c.id, { dietaryNotes: 'No peanuts', cutleryPreference: false });
    await expect(OrderService.createOrder(c, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address, billToBusiness: true })).rejects.toThrow(/business profile/);

    await Account.setBusiness(c.id, { companyName: 'Acme Ghana Ltd', tin: 'C0012345678', workEmail: '', billingAddress: '' });
    const order = await OrderService.createOrder(c, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address,
      billToBusiness: true,
      recipient: { name: 'Mum', phone: '0244111222' },
      specialInstructions: 'Gate code 12'
    });
    expect(order.specialInstructions).toContain('ALLERGIES/DIET: No peanuts');
    expect(order.specialInstructions).toContain('No cutlery');
    expect(order.specialInstructions).toContain('Gate code 12');
    expect(order.business).toEqual({ companyName: 'Acme Ghana Ltd', tin: 'C0012345678' });
    expect(order.recipient).toEqual({ name: 'Mum', phone: '+233244111222' });
  });

  it('sends order updates to the inbox', async () => {
    const c = await newCustomer('Inbox Test');
    const before = await Account.unreadCount(c.id);
    const order = await OrderService.createOrder(c, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address });
    await OrderService.updateOrderStatus(order.id, 'accepted', kitchen);
    expect(await Account.unreadCount(c.id)).toBe(before + 1);
    expect((await Account.listNotifications(c.id))[0].title).toBe('Order confirmed');
    expect(await Account.markNotificationsRead(c.id)).toBe(0);
  });
});

describe('people, groups and help', () => {
  it('keeps contacts and groups private to their owner', async () => {
    const a = await newCustomer('Owner A');
    const b = await newCustomer('Owner B');
    const mum = await Account.addContact(a.id, { name: 'Mum', phone: '0244 111 222' });
    expect(mum.phone).toBe('+233244111222');
    await expect(Account.addContact(a.id, { name: 'Dup', phone: '+233244111222' })).rejects.toThrow(/already/);
    await expect(Account.addContact(a.id, { name: 'Bad', phone: '123' })).rejects.toThrow(/valid/);

    const group = await Account.createGroup(a.id, { name: 'Family', memberIds: [mum.id] });
    await expect(Account.createGroup(b.id, { name: 'Steal', memberIds: [mum.id] })).rejects.toThrow(/not in your People/);
    await expect(Account.updateContact(b.id, mum.id, { name: 'x' })).rejects.toThrow(/not found/);

    await Account.removeContact(a.id, mum.id);
    expect((await Account.listGroups(a.id)).find((g) => g.id === group.id)?.memberIds).toEqual([]);
  });

  it('lets support reply and notifies the customer', async () => {
    const c = await newCustomer('Help Seeker');
    const t = await SupportService.create(c, { category: 'order', subject: 'Missing drink', message: 'My drink was not in the bag.' });
    expect(t.status).toBe('open');
    expect(t.reference).toMatch(/^HELP-/);
    const replied = await SupportService.reply(t.id, { name: 'Ops' }, 'Sorry! A refund is on the way.');
    expect(replied.status).toBe('answered');
    expect((await Account.listNotifications(c.id))[0].kind).toBe('support');
    await expect(SupportService.addCustomerMessage('someone_else', t.id, 'hi')).rejects.toThrow(/not found/);
  });

  it('removes account data on deletion', async () => {
    const c = await newCustomer('Leaving');
    await Account.addContact(c.id, { name: 'Friend', phone: '0201234567' });
    await Account.addWalletEntry(c.id, 5, 'adjustment', 'x');
    await Account.deleteAccountData(c.id);
    expect(await Account.listContacts(c.id)).toEqual([]);
    expect(await Account.walletBalance(c.id)).toBe(0);
  });
});
