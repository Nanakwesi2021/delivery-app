import { describe, it, expect, beforeAll, vi } from 'vitest';
import { driverEarnings, driverProfileRow, initDatabase, orderRow, patchDriverProfile, patchOrder, patchUser, setSetting, userRow } from '../database/db';
import { AuthService, getJwtSecret } from '../services/AuthService';
import { OrderService } from '../services/OrderService';
import { OtpService } from '../services/OtpService';
import { DispatchService } from '../services/DispatchService';
import { PaystackService } from '../services/PaystackService';
import * as Account from '../services/AccountService';
import { requireAuth } from '../middleware/auth';
import { globalErrorHandler } from '../middleware/errorHandler';
import { setupSocketHandlers } from '../sockets/socketHandler';
import { apiRouter } from '../routes/apiRoutes';
import { PaymentController } from '../controllers/PaymentController';
import { PrivacyController } from '../controllers/PrivacyController';

const kitchen = { id: 'usr_chef_01', role: 'kitchen' };
const admin = { id: 'usr_admin_01', role: 'admin' };
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };
let seq = 0;
const phone = () => `+23324${String(1000000 + ++seq)}`;
const customer = (name = 'Ama Test', p = phone()) => AuthService.registerCustomerWithPhone({ phone: p, name });
const order = (user: any, extra: any = {}) =>
  OrderService.createOrder(user, { items: [{ productId: 'prod-1', quantity: 1 }], paymentMethod: 'cash', deliveryAddress: address, ...extra });

/** Minimal express res stand-in: no network port needed. */
function res() {
  const r: any = { statusCode: 200, headersSent: false };
  r.status = (s: number) => ((r.statusCode = s), r);
  r.json = (b: any) => ((r.body = b), (r.headersSent = true), r);
  return r;
}
const authed = async (token: string) => {
  const req: any = { headers: { authorization: `Bearer ${token}` } };
  const r = res();
  let passed = false;
  await requireAuth(req, r, () => (passed = true));
  return { passed, status: r.statusCode, user: req.user };
};

beforeAll(async () => {
  await initDatabase();
  await setSetting('kitchen_open', true);
  await setSetting('delivery_fee_ghs', undefined);
});

describe('sessions can be revoked', () => {
  it('accepts an active user', async () => {
    expect((await authed((await customer()).token)).passed).toBe(true);
  });
  it('rejects a suspended user immediately', async () => {
    const { user, token } = await customer();
    await patchUser(user.id, { status: 'suspended' });
    expect(await authed(token)).toMatchObject({ passed: false, status: 401 });
  });
  it('rejects a deleted user immediately', async () => {
    const { user, token } = await customer();
    await PrivacyController.deleteMyAccount({ user, body: { confirmation: 'DELETE MY ACCOUNT' } } as any, res());
    expect((await authed(token)).passed).toBe(false);
  });
  it('signs other devices out when the password changes', async () => {
    const row = await userRow('usr_admin_01');
    const token = AuthService.generateToken(row, row.token_version);
    expect((await authed(token)).passed).toBe(true);
    await AuthService.setPassword(row.id, 'a-new-long-password');
    expect((await authed(token)).passed).toBe(false);
  });
});

describe('sign-up cannot hijack or lock out a phone number', () => {
  it('has no password sign-up for customers', async () => {
    const paths = (apiRouter as any).stack.map((l: any) => l.route?.path);
    expect(paths).not.toContain('/auth/signup/customer');
  });
  it('a rider application does not block the same number from customer sign-in, and gives no session', async () => {
    const p = phone();
    const result: any = await AuthService.registerDriver({
      name: 'Yaw Rider', email: 'Yaw@Example.com', phone: p.replace('+233', '0'), password: 'long-password-1',
      vehicleType: 'Motorbike', vehiclePlate: 'GW-1-24', licenseNumber: 'LIC1', ghanaCardNumber: 'GHA-1', momoNumber: '0241234567'
    });
    expect(result.token).toBeUndefined();
    expect(await AuthService.loginWithVerifiedPhone(p)).toMatchObject({ needsProfile: true });
    const { user } = await customer('Yaw Customer', p);
    expect(await AuthService.loginWithVerifiedPhone(p)).toMatchObject({ user: { id: user.id } });
    // Once approved, the rider can sign in however they typed their number or email.
    await patchUser(result.user.id, { status: 'active' });
    expect((await AuthService.login('yaw@example.com', 'long-password-1')).user.id).toBe(result.user.id);
    expect((await AuthService.login(p, 'long-password-1')).user.id).toBe(result.user.id);
  });
});

describe('secrets and OTP', () => {
  it('refuses the example JWT secret', async () => {
    const real = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'your-secret-key-here-min-32-chars';
    expect(() => getJwtSecret()).toThrow();
    process.env.JWT_SECRET = real;
  });
  it('never falls back to logging codes unless NODE_ENV says development or test', async () => {
    const env = process.env.NODE_ENV;
    delete process.env.NODE_ENV;
    expect((await OtpService.sendOtp(phone())).success).toBe(false);
    process.env.NODE_ENV = env;
  });
  it('limits codes per number per hour and keeps counting wrong guesses across resends', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const p = phone();
      const spy = vi.spyOn(OtpService, 'generateCode').mockReturnValue('482913');
      let sent = 0;
      for (let i = 0; i < 20; i++) {
        if ((await OtpService.sendOtp(p)).success) sent++;
        for (let g = 0; g < 4; g++) await OtpService.verifyOtp(p, '000000');
        vi.setSystemTime(Date.now() + 31_000);
      }
      spy.mockRestore();
      expect(sent).toBeLessThanOrEqual(5);
      expect((await OtpService.verifyOtp(p, '482913')).valid).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it('locks password guessing for an account', async () => {
    const compare = vi.spyOn(AuthService, 'comparePassword').mockResolvedValue(false); // hashing is slow on purpose
    for (let i = 0; i < 10; i++) await AuthService.login('kwame@freshbite.com', 'wrong').catch(() => 0);
    await expect(AuthService.login('kwame@freshbite.com', 'wrong')).rejects.toThrow(/too many/i);
    compare.mockRestore();
  });
});

describe('a bad message cannot crash the server', () => {
  it('survives junk socket payloads', async () => {
    let connect: any;
    setupSocketHandlers({ use: () => 0, on: (_: string, fn: any) => (connect = fn) } as any);
    const handlers: Record<string, any> = {};
    connect({ data: { user: { id: 'u', role: 'customer' } }, join: () => 0, emit: () => 0, on: (e: string, fn: any) => (handlers[e] = fn) });
    for (const event of ['PING_DRIVER_GPS', 'DISPATCH_STATUS_UPDATE'])
      for (const junk of [null, undefined, 5, 'x', [], {}]) await expect(handlers[event](junk)).resolves.not.toThrow();
  });
  it('answers malformed JSON with 400, not 500', async () => {
    const r = res();
    globalErrorHandler(Object.assign(new Error('bad json'), { status: 400 }), { method: 'POST', path: '/' } as any, r, () => 0);
    expect(r.statusCode).toBe(400);
  });
  it('webhook handles string metadata without throwing', async () => {
    const o = await order((await customer()).user, { paymentMethod: 'momo' });
    vi.spyOn(PaystackService, 'verifyWebhookSignature').mockReturnValueOnce(true);
    const r = res();
    await PaymentController.handleWebhook(
      { headers: {}, rawBody: Buffer.from('x'), body: { event: 'charge.success', data: { reference: 'w1', amount: o.total * 100, currency: 'GHS', metadata: JSON.stringify({ orderId: o.id }) } } } as any, r
    );
    expect(r.statusCode).toBe(200);
    expect((await OrderService.getOrderById(o.id))!.paymentStatus).toBe('paid');
  });
});

describe('money is never silently kept', () => {
  it('flags a refund when a paid order is cancelled', async () => {
    const o = await order((await customer()).user, { paymentMethod: 'momo' });
    await OrderService.markPaid(o.id, 'ref_a', o.total);
    const c: any = await OrderService.updateOrderStatus(o.id, 'cancelled', kitchen);
    expect(c.refund).toMatchObject({ status: 'due', amount: o.total });
  });
  it('flags a payment that lands after cancellation, and a second payment', async () => {
    const { user } = await customer();
    const late = await order(user, { paymentMethod: 'momo' });
    await OrderService.updateOrderStatus(late.id, 'cancelled', { id: user.id, role: 'customer' });
    await OrderService.markPaid(late.id, 'ref_late', late.total);
    expect(((await OrderService.getOrderById(late.id)) as any).refund).toMatchObject({ status: 'due', amount: late.total });

    const twice = await order(user, { paymentMethod: 'momo' });
    await OrderService.markPaid(twice.id, 'ref_1', twice.total);
    await OrderService.markPaid(twice.id, 'ref_1', twice.total);
    expect(((await OrderService.getOrderById(twice.id)) as any).refund).toBeNull();
    await OrderService.markPaid(twice.id, 'ref_2', twice.total);
    expect(((await OrderService.getOrderById(twice.id)) as any).refund).toMatchObject({ status: 'due', amount: twice.total });
  });
  it('expires unpaid online orders and returns wallet credit', async () => {
    const { user } = await customer();
    await Account.addWalletEntry(user.id, 20, 'adjustment', 'test');
    const o = await order(user, { paymentMethod: 'momo', useWalletCredit: true });
    expect(await Account.walletBalance(user.id)).toBe(0);
    await patchOrder(o.id, { created_at: new Date(Date.now() - 2 * 3600_000).toISOString() });
    await OrderService.expireUnpaid();
    expect((await OrderService.getOrderById(o.id))!.status).toBe('cancelled');
    expect(await Account.walletBalance(user.id)).toBe(20);
  });
  it('welcome credit cannot be farmed by deleting and re-joining', async () => {
    const ref = await customer('Referrer');
    const code = await Account.getReferralCode(ref.user.id, 'Referrer');
    const p = phone();
    const first = await customer('Farm', p);
    await Account.redeemReferral(first.user.id, code);
    await PrivacyController.deleteMyAccount({ user: first.user, body: { confirmation: 'DELETE MY ACCOUNT' } } as any, res());
    const second = await customer('Farm', p);
    await expect(Account.redeemReferral(second.user.id, code)).rejects.toThrow();
    expect(await Account.walletBalance(second.user.id)).toBe(0);
  });
  it('each promo code works once per customer, and comes back if the order is cancelled', async () => {
    const { user } = await customer();
    const o = await order(user, { promoCode: 'OSUFIRST' });
    await expect(order(user, { promoCode: 'osufirst' })).rejects.toThrow(/already used/);
    await OrderService.updateOrderStatus(o.id, 'cancelled', { id: user.id, role: 'customer' });
    expect((await order(user, { promoCode: 'OSUFIRST' })).discount).toBe(15);
  });
  it('a retried checkout does not create a second order', async () => {
    const { user } = await customer();
    const a = await order(user, { clientRequestId: 'req-12345678' });
    expect((await order(user, { clientRequestId: 'req-12345678' })).id).toBe(a.id);
  });
});

describe('orders and riders', () => {
  it('refuses a pin outside the delivery area', async () => {
    await expect(order((await customer()).user, { deliveryAddress: { street: 'Tamale', lat: 9.4, lng: -0.85 } })).rejects.toThrow(/deliver/i);
  });
  it('gives every order its own number', async () => {
    const { user } = await customer();
    const numbers = new Set<string>();
    for (let i = 0; i < 400; i++) numbers.add((await order(user)).orderNumber);
    expect(numbers.size).toBe(400);
  }, 20_000);
  it('counts rider earnings per day, and a delivered cash order is paid', async () => {
    await patchDriverProfile('usr_driver_01', { is_online: true });
    const o = await order((await customer()).user);
    for (const s of ['accepted', 'preparing']) await OrderService.updateOrderStatus(o.id, s, kitchen);
    const offer: any = (await DispatchService.getLiveOffersForDriver('usr_driver_01')).find((x: any) => x.orderId === o.id);
    await DispatchService.acceptOffer(offer.id, 'usr_driver_01');
    await OrderService.updateOrderStatus(o.id, 'ready', kitchen);
    for (const s of ['picked_up', 'delivered']) await OrderService.updateOrderStatus(o.id, s, { id: 'usr_driver_01', role: 'driver' });
    expect((await OrderService.getOrderById(o.id))!.paymentStatus).toBe('paid');
    expect(await driverEarnings('usr_driver_01')).toMatchObject({ today: 8, deliveriesToday: 1, owed: 8, cashHeld: o.total });
    expect((await driverEarnings('usr_driver_01', Date.now() + 86400_000)).today).toBe(0);
  });
  it('lets ops free an order from a rider who disappeared', async () => {
    const o = await order((await customer()).user);
    for (const s of ['accepted', 'preparing']) await OrderService.updateOrderStatus(o.id, s, kitchen);
    await patchOrder(o.id, { driver_id: 'usr_driver_01' });
    await OrderService.updateOrderStatus(o.id, 'ready', kitchen);
    const freed: any = await OrderService.unassignRider(o.id, admin);
    expect(freed.driver).toBeNull();
    expect(freed.status).toBe('ready');
    expect((await OrderService.updateOrderStatus(o.id, 'cancelled', admin)).status).toBe('cancelled');
  });
});

describe('privacy', () => {
  it('removes the customer from past orders on deletion and refuses while an order is active', async () => {
    const { user } = await customer('Private Person');
    const o = await order(user, { recipient: { name: 'Friend', phone: '0241234567' }, specialInstructions: 'gate code 4411' });
    const body = { confirmation: 'DELETE MY ACCOUNT' };
    let r = res();
    await PrivacyController.deleteMyAccount({ user, body } as any, r);
    expect(r.statusCode).toBe(409);
    await OrderService.updateOrderStatus(o.id, 'cancelled', { id: user.id, role: 'customer' });
    r = res();
    await PrivacyController.deleteMyAccount({ user, body } as any, r);
    expect(r.statusCode).toBe(200);
    const raw = JSON.stringify(await orderRow(o.id));
    for (const secret of ['Private Person', user.phone, 'Oxford Street', '4411', 'Friend']) expect(raw).not.toContain(secret);
  });
});

describe('starter data', () => {
  it('seeds no fake rider history', async () => {
    expect((await driverProfileRow('usr_driver_01')).ghana_card_number).toBe('');
  });
});
