import { describe, it, expect, beforeAll } from 'vitest';
import { initDatabase, setSetting } from '../database/db';
import { AuthService } from '../services/AuthService';
import { OrderService } from '../services/OrderService';
import * as Account from '../services/AccountService';
import { SupportService } from '../services/SupportService';

const kitchen = { id: 'usr_chef_01', role: 'kitchen' };
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };
const rand = () => String(Math.floor(200000000 + Math.random() * 99999999)).slice(0, 8);

function newCustomer(name: string) {
  const { user } = AuthService.registerCustomerWithPhone({ phone: `+2332${rand()}`, name });
  return user;
}

beforeAll(() => {
  initDatabase();
  setSetting('kitchen_open', true);
});

describe('referrals and wallet', () => {
  it('credits the friend on sign-up and the referrer on first delivery', () => {
    const ama = newCustomer('Ama Referrer');
    const kofi = newCustomer('Kofi Friend');
    const code = Account.getReferralCode(ama.id, ama.name);

    expect(() => Account.redeemReferral(ama.id, code)).toThrow(/own/);
    Account.redeemReferral(kofi.id, code.toLowerCase());
    expect(Account.walletBalance(kofi.id)).toBe(15);
    expect(() => Account.redeemReferral(kofi.id, code)).toThrow(/already/);

    const order = OrderService.createOrder(kofi, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address,
      useWalletCredit: true
    });
    // prod-1 GHS 45 + GHS 10 delivery - GHS 15 cash
    expect(order.total).toBe(40);
    expect(order.walletApplied).toBe(15);
    expect(Account.walletBalance(kofi.id)).toBe(0);

    for (const s of ['accepted', 'preparing', 'ready']) OrderService.updateOrderStatus(order.id, s, kitchen);
    OrderService.updateOrderStatus(order.id, 'picked_up', { id: 'admin', role: 'admin' });
    OrderService.updateOrderStatus(order.id, 'delivered', { id: 'admin', role: 'admin' });

    expect(Account.walletBalance(ama.id)).toBe(25);
    expect(Account.getReferralSummary(ama.id, ama.name)).toMatchObject({ joined: 1, completed: 1, earned: 25 });
    // Only once.
    Account.rewardReferrerIfDue(kofi.id);
    expect(Account.walletBalance(ama.id)).toBe(25);
  });

  it('refunds FreshBite Cash when an order is cancelled', () => {
    const c = newCustomer('Refund Test');
    Account.addWalletEntry(c.id, 100, 'adjustment', 'Test credit');
    const order = OrderService.createOrder(c, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'momo',
      deliveryAddress: address,
      useWalletCredit: true
    });
    expect(order.total).toBe(0);
    expect(order.paymentStatus).toBe('paid');
    expect(Account.walletBalance(c.id)).toBe(45);

    OrderService.updateOrderStatus(order.id, 'cancelled', { id: c.id, role: 'customer' });
    expect(Account.walletBalance(c.id)).toBe(100);
    // Idempotent.
    Account.refundWalletForOrder(c.id, order.id, order.orderNumber);
    expect(Account.walletBalance(c.id)).toBe(100);
  });
});

describe('orders use account details', () => {
  it('passes allergies to the kitchen and puts the business on the receipt', () => {
    const c = newCustomer('Business Buyer');
    Account.updatePreferences(c.id, { dietaryNotes: 'No peanuts', cutleryPreference: false });
    expect(() =>
      OrderService.createOrder(c, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address, billToBusiness: true })
    ).toThrow(/business profile/);

    Account.setBusiness(c.id, { companyName: 'Acme Ghana Ltd', tin: 'C0012345678', workEmail: '', billingAddress: '' });
    const order = OrderService.createOrder(c, {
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

  it('sends order updates to the inbox', () => {
    const c = newCustomer('Inbox Test');
    const before = Account.unreadCount(c.id);
    const order = OrderService.createOrder(c, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address });
    OrderService.updateOrderStatus(order.id, 'accepted', kitchen);
    expect(Account.unreadCount(c.id)).toBe(before + 1);
    expect(Account.listNotifications(c.id)[0].title).toBe('Order confirmed');
    expect(Account.markNotificationsRead(c.id)).toBe(0);
  });
});

describe('people, groups and help', () => {
  it('keeps contacts and groups private to their owner', () => {
    const a = newCustomer('Owner A');
    const b = newCustomer('Owner B');
    const mum = Account.addContact(a.id, { name: 'Mum', phone: '0244 111 222' });
    expect(mum.phone).toBe('+233244111222');
    expect(() => Account.addContact(a.id, { name: 'Dup', phone: '+233244111222' })).toThrow(/already/);
    expect(() => Account.addContact(a.id, { name: 'Bad', phone: '123' })).toThrow(/valid/);

    const group = Account.createGroup(a.id, { name: 'Family', memberIds: [mum.id] });
    expect(() => Account.createGroup(b.id, { name: 'Steal', memberIds: [mum.id] })).toThrow(/not in your People/);
    expect(() => Account.updateContact(b.id, mum.id, { name: 'x' })).toThrow(/not found/);

    Account.removeContact(a.id, mum.id);
    expect(Account.listGroups(a.id).find((g) => g.id === group.id)?.memberIds).toEqual([]);
  });

  it('lets support reply and notifies the customer', () => {
    const c = newCustomer('Help Seeker');
    const t = SupportService.create(c, { category: 'order', subject: 'Missing drink', message: 'My drink was not in the bag.' });
    expect(t.status).toBe('open');
    expect(t.reference).toMatch(/^HELP-/);
    const replied = SupportService.reply(t.id, { name: 'Ops' }, 'Sorry! A refund is on the way.');
    expect(replied.status).toBe('answered');
    expect(Account.listNotifications(c.id)[0].kind).toBe('support');
    expect(() => SupportService.addCustomerMessage('someone_else', t.id, 'hi')).toThrow(/not found/);
  });

  it('removes account data on deletion', () => {
    const c = newCustomer('Leaving');
    Account.addContact(c.id, { name: 'Friend', phone: '0201234567' });
    Account.addWalletEntry(c.id, 5, 'adjustment', 'x');
    Account.deleteAccountData(c.id);
    expect(Account.listContacts(c.id)).toEqual([]);
    expect(Account.walletBalance(c.id)).toBe(0);
  });
});
