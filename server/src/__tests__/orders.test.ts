import { describe, it, expect, beforeAll } from 'vitest';
import { initDatabase, setSetting } from '../database/db';
import { priceOrder } from '../services/PricingService';
import { OrderService } from '../services/OrderService';
import { DispatchService } from '../services/DispatchService';
import { AuthService, normalizeGhanaPhone } from '../services/AuthService';

const customer = { id: 'usr_test_customer', name: 'Ama Test', phone: '+233241234567' };
const otherCustomer = { id: 'usr_other', role: 'customer' };
const kitchen = { id: 'usr_chef_01', role: 'kitchen' };
const driver = { id: 'usr_driver_01', role: 'driver' };
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };

beforeAll(() => {
  initDatabase();
  setSetting('kitchen_open', true);
});

describe('normalizeGhanaPhone', () => {
  it('accepts the common ways people type a number', () => {
    expect(normalizeGhanaPhone('0241234567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('24 123 4567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('+233 24 123 4567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('233241234567')).toBe('+233241234567');
  });
  it('rejects numbers that are not Ghana mobiles', () => {
    expect(normalizeGhanaPhone('12345')).toBeNull();
    expect(normalizeGhanaPhone('0141234567')).toBeNull();
  });
});

describe('priceOrder', () => {
  it('prices from the menu, not from the client', () => {
    // prod-1 is GHS 45; Large is +15; add-1 is +5
    const priced = priceOrder([{ productId: 'prod-1', sizeId: 's2', addonIds: ['add-1'], quantity: 2 }]);
    expect(priced.lineItems[0].unitPrice).toBe(65);
    expect(priced.subtotal).toBe(130);
    expect(priced.deliveryFee).toBe(10);
    expect(priced.total).toBe(140);
  });

  it('applies promo codes on the server', () => {
    expect(priceOrder([{ productId: 'prod-1', quantity: 1 }], 'freshbite10').total).toBe(45);
    expect(priceOrder([{ productId: 'prod-1', quantity: 1 }], 'FREEDELIVERY').deliveryFee).toBe(0);
    expect(() => priceOrder([{ productId: 'prod-1', quantity: 1 }], 'NOPE')).toThrow(/promo/);
  });

  it('rejects unknown items and options', () => {
    expect(() => priceOrder([{ productId: 'missing', quantity: 1 }])).toThrow();
    expect(() => priceOrder([{ productId: 'prod-1', addonIds: ['fake'], quantity: 1 }])).toThrow();
  });
});

describe('order lifecycle and permissions', () => {
  it('holds card orders from the kitchen until paid', () => {
    const order = OrderService.createOrder(customer, {
      items: [{ productId: 'prod-1', quantity: 1 }],
      paymentMethod: 'card',
      deliveryAddress: address
    });
    expect(order.paymentStatus).toBe('pending');
    expect(OrderService.getOrdersFor(kitchen).find((o: any) => o.id === order.id)).toBeUndefined();
    expect(() => OrderService.updateOrderStatus(order.id, 'accepted', kitchen)).toThrow(/not been paid/);

    expect(OrderService.markPaid(order.id, 'ref_1')).toBe(true);
    expect(OrderService.markPaid(order.id, 'ref_1')).toBe(false); // idempotent
    expect(OrderService.getOrdersFor(kitchen).find((o: any) => o.id === order.id)).toBeDefined();
  });

  it('only shows customers their own orders', () => {
    const order = OrderService.createOrder(customer, {
      items: [{ productId: 'prod-2', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address
    });
    const mine = OrderService.getOrdersFor({ id: customer.id, role: 'customer' });
    expect(mine.some((o: any) => o.id === order.id)).toBe(true);
    expect(OrderService.getOrdersFor(otherCustomer).some((o: any) => o.id === order.id)).toBe(false);
    expect(OrderService.canView(otherCustomer, order)).toBe(false);
  });

  it('runs a cash order end to end with a driver', () => {
    const order = OrderService.createOrder(customer, {
      items: [{ productId: 'prod-3', quantity: 2 }],
      paymentMethod: 'cash',
      deliveryAddress: address
    });
    expect(() => OrderService.updateOrderStatus(order.id, 'accepted', driver)).toThrow();
    OrderService.updateOrderStatus(order.id, 'accepted', kitchen);
    OrderService.updateOrderStatus(order.id, 'preparing', kitchen);

    const offers = DispatchService.getLiveOffersForDriver(driver.id) as any[];
    const offer = offers.find((o) => o.orderId === order.id);
    expect(offer).toBeDefined();
    // Not ready yet, so the driver cannot pick it up even after accepting.
    DispatchService.acceptOffer(offer.id, driver.id);
    expect(OrderService.getOrderById(order.id)!.status).toBe('preparing');
    expect(() => OrderService.updateOrderStatus(order.id, 'picked_up', driver)).toThrow();

    OrderService.updateOrderStatus(order.id, 'ready', kitchen);
    OrderService.updateOrderStatus(order.id, 'picked_up', driver);
    const done = OrderService.updateOrderStatus(order.id, 'delivered', driver);
    expect(done.status).toBe('delivered');
    expect(done.deliveredAt).toBeTypeOf('number');
  });

  it('lets a customer cancel only while pending', () => {
    const order = OrderService.createOrder(customer, {
      items: [{ productId: 'prod-4', quantity: 1 }],
      paymentMethod: 'cash',
      deliveryAddress: address
    });
    const me = { id: customer.id, role: 'customer' };
    expect(() => OrderService.updateOrderStatus(order.id, 'cancelled', otherCustomer)).toThrow();
    OrderService.updateOrderStatus(order.id, 'accepted', kitchen);
    expect(() => OrderService.updateOrderStatus(order.id, 'cancelled', me)).toThrow();
  });

  it('refuses orders while the kitchen is closed', () => {
    setSetting('kitchen_open', false);
    expect(() =>
      OrderService.createOrder(customer, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address })
    ).toThrow(/not taking orders/);
    setSetting('kitchen_open', true);
  });
});

describe('phone sign-up', () => {
  it('creates a customer once and signs them in afterwards', () => {
    const phone = '+233201112223';
    const first = AuthService.loginWithVerifiedPhone(phone) as any;
    expect(first.needsProfile).toBe(true);
    expect(AuthService.verifyPhoneVerificationToken(first.verificationToken)).toBe(phone);
    // A verification token is not a session.
    expect(AuthService.verifyToken(first.verificationToken)).toBeNull();

    const created = AuthService.registerCustomerWithPhone({ phone, name: 'Kofi Test' });
    expect(created.user.role).toBe('customer');
    const again = AuthService.loginWithVerifiedPhone(phone) as any;
    expect(again.user.id).toBe(created.user.id);
    expect(AuthService.getUserProfile(created.user.id)).not.toHaveProperty('password_hash');
  });

  it('does not let staff sign in by SMS', () => {
    expect(() => AuthService.loginWithVerifiedPhone('+233502345678')).toThrow('STAFF_ACCOUNT');
  });
});
