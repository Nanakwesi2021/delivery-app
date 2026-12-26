import { describe, it, expect, beforeAll } from 'vitest';
import { initDatabase, patchDriverProfile, setSetting } from '../database/db';
import { priceOrder } from '../services/PricingService';
import { OrderService } from '../services/OrderService';
import { DispatchService } from '../services/DispatchService';
import { AuthService, normalizeGhanaPhone } from '../services/AuthService';

const customer = { id: 'usr_test_customer', name: 'Ama Test', phone: '+233241234567' };
const otherCustomer = { id: 'usr_other', role: 'customer' };
const kitchen = { id: 'usr_chef_01', role: 'kitchen' };
const driver = { id: 'usr_driver_01', role: 'driver' };
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };

beforeAll(async () => {
  await initDatabase();
  await setSetting('kitchen_open', true);
  await patchDriverProfile('usr_driver_01', { is_online: true });
});

describe('normalizeGhanaPhone', () => {
  it('accepts the common ways people type a number', async () => {
    expect(normalizeGhanaPhone('0241234567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('24 123 4567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('+233 24 123 4567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('233241234567')).toBe('+233241234567');
  });
  it('rejects numbers that are not Ghana mobiles', async () => {
    expect(normalizeGhanaPhone('12345')).toBeNull();
    expect(normalizeGhanaPhone('0141234567')).toBeNull();
  });
});

describe('priceOrder', () => {
  it('prices from the menu, not from the client', async () => {
    // prod-1 is GHS 45; Large is +15; add-1 is +5
    const priced = await priceOrder([{ productId: 'prod-1', sizeId: 's2', addonIds: ['add-1'], quantity: 2 }]);
    expect(priced.lineItems[0].unitPrice).toBe(65);
    expect(priced.subtotal).toBe(130);
    expect(priced.deliveryFee).toBe(10);
    expect(priced.total).toBe(140);
  });

  it('applies promo codes on the server', async () => {
    expect((await priceOrder([{ productId: 'prod-1', quantity: 1 }], 'freshbite10')).total).toBe(45);
    expect((await priceOrder([{ productId: 'prod-1', quantity: 1 }], 'FREEDELIVERY')).deliveryFee).toBe(0);
    await expect(priceOrder([{ productId: 'prod-1', quantity: 1 }], 'NOPE')).rejects.toThrow(/promo/);
  });

  it('rejects unknown items and options', async () => {
    await expect(priceOrder([{ productId: 'missing', quantity: 1 }])).rejects.toThrow();
    await expect(priceOrder([{ productId: 'prod-1', addonIds: ['fake'], quantity: 1 }])).rejects.toThrow();
  });
});

describe('order lifecycle and permissions', () => {
  it('holds card orders from the kitchen until paid', async () => {
    const order = await OrderService.createOrder(customer, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'card',
      deliveryAddress: address
    });
    expect(order.paymentStatus).toBe('pending');
    expect((await OrderService.getOrdersFor(kitchen)).find((o: any) => o.id === order.id)).toBeUndefined();
    await expect(OrderService.updateOrderStatus(order.id, 'accepted', kitchen)).rejects.toThrow(/not been paid/);

    expect(await OrderService.markPaid(order.id, 'ref_1')).toBe(true);
    expect(await OrderService.markPaid(order.id, 'ref_1')).toBe(false); // idempotent
    expect((await OrderService.getOrdersFor(kitchen)).find((o: any) => o.id === order.id)).toBeDefined();
  });

  it('only shows customers their own orders', async () => {
    const order = await OrderService.createOrder(customer, {
      items: [{ productId: 'prod-2', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address
    });
    const mine = await OrderService.getOrdersFor({ id: customer.id, role: 'customer' });
    expect(mine.some((o: any) => o.id === order.id)).toBe(true);
    expect((await OrderService.getOrdersFor(otherCustomer)).some((o: any) => o.id === order.id)).toBe(false);
    expect(OrderService.canView(otherCustomer, order)).toBe(false);
  });

  it('runs a cash order end to end with a driver', async () => {
    const order = await OrderService.createOrder(customer, {
      items: [{ productId: 'prod-3', quantity: 2 }],
      paymentMethod: 'cash',
      deliveryAddress: address
    });
    await expect(OrderService.updateOrderStatus(order.id, 'accepted', driver)).rejects.toThrow();
    await OrderService.updateOrderStatus(order.id, 'accepted', kitchen);
    await OrderService.updateOrderStatus(order.id, 'preparing', kitchen);

    const offers = (await DispatchService.getLiveOffersForDriver(driver.id)) as any[];
    const offer = offers.find((o) => o.orderId === order.id);
    expect(offer).toBeDefined();
    // Not ready yet, so the driver cannot pick it up even after accepting.
    await DispatchService.acceptOffer(offer.id, driver.id);
    expect((await OrderService.getOrderById(order.id))!.status).toBe('preparing');
    await expect(OrderService.updateOrderStatus(order.id, 'picked_up', driver)).rejects.toThrow();

    await OrderService.updateOrderStatus(order.id, 'ready', kitchen);
    await OrderService.updateOrderStatus(order.id, 'picked_up', driver);
    const done = await OrderService.updateOrderStatus(order.id, 'delivered', driver);
    expect(done.status).toBe('delivered');
    expect(done.deliveredAt).toBeTypeOf('number');
  });

  it('lets a customer cancel only while pending', async () => {
    const order = await OrderService.createOrder(customer, {
      items: [{ productId: 'prod-4', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address
    });
    const me = { id: customer.id, role: 'customer' };
    await expect(OrderService.updateOrderStatus(order.id, 'cancelled', otherCustomer)).rejects.toThrow();
    await OrderService.updateOrderStatus(order.id, 'accepted', kitchen);
    await expect(OrderService.updateOrderStatus(order.id, 'cancelled', me)).rejects.toThrow();
  });

  it('refuses orders while the kitchen is closed', async () => {
    await setSetting('kitchen_open', false);
    await expect(OrderService.createOrder(customer, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address })).rejects.toThrow(/not taking orders/);
    await setSetting('kitchen_open', true);
  });
});

describe('phone sign-up', () => {
  it('creates a customer once and signs them in afterwards', async () => {
    const phone = '+233201112223';
    const first = (await AuthService.loginWithVerifiedPhone(phone)) as any;
    expect(first.needsProfile).toBe(true);
    expect(AuthService.verifyPhoneVerificationToken(first.verificationToken)).toBe(phone);
    // A verification token is not a session.
    expect(AuthService.verifyToken(first.verificationToken)).toBeNull();

    const created = await AuthService.registerCustomerWithPhone({ phone, name: 'Kofi Test' });
    expect(created.user.role).toBe('customer');
    const again = (await AuthService.loginWithVerifiedPhone(phone)) as any;
    expect(again.user.id).toBe(created.user.id);
    expect(await AuthService.getUserProfile(created.user.id)).not.toHaveProperty('password_hash');
  });

  it('does not let staff sign in by SMS', async () => {
    // The chef's number gets an ordinary customer sign-up, never the staff account.
    const result = (await AuthService.loginWithVerifiedPhone('+233502345678')) as any;
    expect(result.token).toBeUndefined();
    expect(result.needsProfile).toBe(true);
  });
});
