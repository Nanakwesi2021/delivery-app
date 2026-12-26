/**
 * Integration: the real routes, middleware, services and database, called over HTTP the way
 * the apps do. Only Paystack is a mock.
 */
import crypto from 'crypto';
import inject from 'light-my-request';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { initDatabase, patchDriverProfile, patchUser, setSetting } from '../database/db';
import { createApp } from '../app';
import { setDraining } from '../realtime';
import { AuthService } from '../services/AuthService';
import { PaystackService } from '../services/PaystackService';

const app = createApp(['http://localhost:5180']);

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
async function call(method: Method, url: string, token?: string, payload?: unknown, headers: Record<string, string> = {}) {
  const res = await inject(app as any, { method, url: `/api${url}`, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, payload: payload as any });
  return { status: res.statusCode, body: res.payload ? JSON.parse(res.payload) : null };
}

let n = 40000000;
const customer = async (name: string) => {
  const r = await AuthService.registerCustomerWithPhone({ phone: `+2332${n++}`, name });
  return { ...r.user, token: r.token };
};
const staff: Record<'kitchen' | 'driver' | 'admin', string> = {} as any;
const address = { street: 'House 14, Oxford Street, Osu', lat: 5.5571, lng: -0.1818 };
const pick = [{ productId: 'prod-1', quantity: 1 }];

beforeAll(async () => {
  await initDatabase();
  await setSetting('kitchen_open', true);
  for (const [role, id, login] of [
    ['kitchen', 'usr_chef_01', 'kwaku@freshbite.com'],
    ['driver', 'usr_driver_01', 'kwame@freshbite.com'],
    ['admin', 'usr_admin_01', 'admin@freshbite.com']
  ] as const) {
    await patchUser(id, { password_hash: await AuthService.hashPassword('test-password-1') });
    staff[role] = (await call('POST', '/auth/login', undefined, { identifier: login, password: 'test-password-1' })).body.token;
    expect(staff[role]).toBeTruthy();
  }
});
afterEach(() => vi.restoreAllMocks());

const NEW_ROUTES: [Method, string][] = [
  ['GET', '/me/vouchers'],
  ['GET', '/me/gift-cards'],
  ['POST', '/me/gift-cards'],
  ['POST', '/me/gift-cards/redeem'],
  ['GET', '/group-carts'],
  ['POST', '/group-carts'],
  ['POST', '/group-carts/join'],
  ['PUT', '/group-carts/x/picks'],
  ['POST', '/group-carts/x/status'],
  ['POST', '/group-carts/x/leave'],
  ['GET', '/me/lists'],
  ['POST', '/me/lists'],
  ['PATCH', '/me/lists/x'],
  ['DELETE', '/me/lists/x']
];

describe('who may call the new routes', () => {
  it.each(NEW_ROUTES)('%s %s is for signed-in customers only', async (method, url) => {
    expect((await call(method, url, undefined, {})).status).toBe(401);
    expect((await call(method, url, staff.driver, {})).status).toBe(403);
  });

  it('lets only riders rate customers', async () => {
    const c = await customer('Not A Rider');
    expect((await call('POST', '/orders/x/rate-customer', undefined, { stars: 5 })).status).toBe(401);
    expect((await call('POST', '/orders/x/rate-customer', c.token, { stars: 5 })).status).toBe(403);
    expect((await call('POST', '/orders/x/rate-customer', staff.driver, { stars: 9 })).status).toBe(400);
    expect((await call('POST', '/orders/x/rate-customer', staff.driver, { stars: 5 })).status).toBe(409);
  });
});

describe('one order through all four apps', () => {
  it('goes from basket to delivered, paid to the rider, and rated', async () => {
    const c = await customer('Ama Whole Trip');
    const placed = await call('POST', '/orders', c.token, { items: pick, paymentMethod: 'cash', deliveryAddress: address, promoCode: 'FREEDELIVERY' });
    expect(placed.status).toBe(201);
    expect(placed.body.total).toBe(45);
    const id = placed.body.id;
    expect((await call('GET', '/me/vouchers', c.token)).body.find((v: any) => v.code === 'FREEDELIVERY').used).toBe(true);

    expect((await call('GET', '/orders', staff.kitchen)).body.some((o: any) => o.id === id)).toBe(true);
    await call('POST', '/drivers/online', staff.driver, { isOnline: true });
    await patchDriverProfile('usr_driver_01', { current_lat: 5.557, current_lng: -0.182, location_updated_at: new Date().toISOString() });
    for (const status of ['accepted', 'preparing', 'ready']) expect((await call('PATCH', `/orders/${id}/status`, staff.kitchen, { status })).status).toBe(200);

    const offers = await call('GET', '/drivers/me/offers', staff.driver);
    const offer = offers.body.find((o: any) => o.orderId === id);
    expect(offer).toBeTruthy();
    expect((await call('POST', '/drivers/offers/accept', staff.driver, { offerId: offer.id })).status).toBe(200);
    expect((await call('POST', `/orders/${id}/rate-customer`, staff.driver, { stars: 5 })).status).toBe(409);
    for (const status of ['picked_up', 'delivered']) expect((await call('PATCH', `/orders/${id}/status`, staff.driver, { status })).status).toBe(200);
    expect((await call('POST', `/orders/${id}/rate-customer`, staff.driver, { stars: 5 })).status).toBe(200);

    expect((await call('GET', `/orders/${id}`, c.token)).body).toMatchObject({ status: 'delivered', paymentStatus: 'paid' });
    expect(JSON.stringify((await call('GET', `/orders/${id}`, c.token)).body)).not.toMatch(/customer_?rating/i);
    expect((await call('GET', '/admin/overview', staff.admin)).body.totalRevenue).toBeGreaterThanOrEqual(45);
  });
});

describe('gift cards, with Paystack mocked', () => {
  const buy = async (token: string) => {
    let sent: any;
    vi.spyOn(PaystackService, 'initializeTransaction').mockImplementation(async (p) => {
      sent = p;
      return { status: true, message: '', data: { authorization_url: 'https://checkout.paystack.com/x', access_code: 'x', reference: p.reference } };
    });
    const res = await call('POST', '/me/gift-cards', token, { amount: 50, method: 'momo', recipientName: 'Esi', callbackUrl: 'https://evil.example/steal' });
    return { res, sent };
  };
  const webhook = (data: unknown, secret = 'sk_test_example_key') => {
    const payload = JSON.stringify({ event: 'charge.success', data });
    const signature = crypto.createHmac('sha512', secret).update(payload).digest('hex');
    return call('POST', '/payments/webhook', undefined, payload, { 'x-paystack-signature': signature, 'content-type': 'application/json' });
  };

  it('is paid, confirmed by webhook, and redeemed once by someone else', async () => {
    const buyer = await customer('Card Buyer');
    const friend = await customer('Card Friend');
    const { res, sent } = await buy(buyer.token);
    expect(res.status).toBe(201);
    expect(res.body.authorizationUrl).toContain('paystack');
    expect(sent.amount).toBe(50);
    expect(sent.callbackUrl).toBeUndefined(); // never sends people to another site
    expect((await call('GET', '/me/gift-cards', buyer.token)).body).toEqual([]);

    const charge = { reference: sent.reference, amount: 5000, currency: 'GHS', metadata: sent.metadata };
    expect((await webhook(charge, 'sk_test_wrong')).status).toBe(401);
    expect((await call('GET', '/me/gift-cards', buyer.token)).body).toEqual([]);
    expect((await webhook(charge)).status).toBe(200);
    expect((await webhook(charge)).status).toBe(200); // Paystack repeats itself

    const [card] = (await call('GET', '/me/gift-cards', buyer.token)).body;
    const redeemed = await call('POST', '/me/gift-cards/redeem', friend.token, { code: card.code });
    expect(redeemed).toMatchObject({ status: 200, body: { amount: 50, walletBalance: 50, from: 'Card Buyer' } });
    expect((await call('POST', '/me/gift-cards/redeem', buyer.token, { code: card.code })).status).toBe(400);
  });

  it('shows a payment only to the person who made it', async () => {
    const buyer = await customer('Verify Buyer');
    const other = await customer('Verify Other');
    const { sent } = await buy(buyer.token);
    vi.spyOn(PaystackService, 'verifyTransaction').mockResolvedValue({
      status: true,
      message: '',
      data: { status: 'success', reference: sent.reference, amount: 5000, currency: 'GHS', channel: 'card', paid_at: '', customer: { email: '' }, metadata: sent.metadata }
    });
    expect((await call('GET', `/payments/verify/${sent.reference}`, other.token)).status).toBe(404);
    expect((await call('GET', `/payments/verify/${sent.reference}`, buyer.token)).body).toMatchObject({ verified: true, giftCard: { amount: 50, status: 'active' } });
  });

  it('says so when Paystack is down, and rejects bad amounts', async () => {
    const c = await customer('Unlucky');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(PaystackService, 'initializeTransaction').mockRejectedValue(new Error('down'));
    expect((await call('POST', '/me/gift-cards', c.token, { amount: 50, method: 'card' })).status).toBe(502);
    for (const amount of [0, 19, 1001, 20.5, '50']) expect((await call('POST', '/me/gift-cards', c.token, { amount, method: 'card' })).status).toBe(400);
  });
});

describe('group checkout over HTTP', () => {
  it('collects picks from two phones into one order', async () => {
    const host = await customer('HTTP Host');
    const guest = await customer('HTTP Guest');
    const g = (await call('POST', '/group-carts', host.token, { name: 'Lunch' })).body;
    expect((await call('POST', '/group-carts/join', guest.token, { code: 'WRONGCODE' })).status).toBe(404);
    expect((await call('POST', '/group-carts/join', guest.token, { code: g.code })).status).toBe(200);
    expect((await call('PUT', `/group-carts/${g.id}/picks`, guest.token, { items: pick })).body.members[1].items).toHaveLength(1);
    expect((await call('PUT', `/group-carts/${g.id}/picks`, guest.token, { items: [] })).body.members[1].items).toEqual([]);
    await call('PUT', `/group-carts/${g.id}/picks`, guest.token, { items: pick });
    expect((await call('POST', `/group-carts/${g.id}/status`, guest.token, { status: 'locked' })).status).toBe(403);
    expect((await call('POST', `/group-carts/${g.id}/status`, host.token, { status: 'locked' })).body.status).toBe('locked');
    const order = await call('POST', '/orders', host.token, { items: pick, paymentMethod: 'cash', deliveryAddress: address, groupCartId: g.id });
    expect(order.status).toBe(201);
    expect((await call('GET', '/group-carts', guest.token)).body[0]).toMatchObject({ status: 'ordered', orderNumber: order.body.orderNumber });
    expect((await call('POST', '/orders', host.token, { items: pick, paymentMethod: 'cash', deliveryAddress: address, groupCartId: g.id })).status).toBe(409);
  });
});

describe('lists, favourites and picture', () => {
  it('are saved on the account', async () => {
    const c = await customer('Saver');
    const list = (await call('POST', '/me/lists', c.token, { name: 'Weekly', items: [{ productId: 'prod-1', name: 'Burger', quantity: 1 }] })).body;
    expect((await call('PATCH', `/me/lists/${list.id}`, c.token, { items: [] })).body.items).toEqual([]);
    expect((await call('DELETE', `/me/lists/${list.id}`, c.token)).status).toBe(200);
    expect((await call('DELETE', `/me/lists/${list.id}`, c.token)).status).toBe(404);

    expect((await call('PATCH', '/me/preferences', c.token, { favorites: ['prod-1'], avatar: 'pepper' })).status).toBe(200);
    expect((await call('GET', '/me/account', c.token)).body.preferences).toMatchObject({ favorites: ['prod-1'], avatar: 'pepper' });
    expect((await call('PATCH', '/me/preferences', c.token, { avatar: '<script>' })).status).toBe(400);
  });
});

describe('behind a load balancer and a CDN', () => {
  const raw = (url: string, headers: Record<string, string> = {}) => inject(app as any, { method: 'GET', url: `/api${url}`, headers });

  it('lets a CDN keep public answers for a moment and personal ones never', async () => {
    const c = await customer('Private Person');
    for (const url of ['/menu', '/config']) expect((await raw(url)).headers['cache-control']).toContain('s-maxage=10');
    for (const url of ['/me/account', '/orders', '/auth/me']) expect((await raw(url, { authorization: `Bearer ${c.token}` })).headers['cache-control']).toBe('no-store');
    expect((await raw('/orders')).headers['cache-control']).toBe('no-store');
  });

  it('answers "not changed" in place of the whole menu, and shrinks what it does send', async () => {
    const first = await raw('/menu', { 'accept-encoding': 'gzip' });
    expect(first.headers['content-encoding']).toBe('gzip');
    const again = await raw('/menu', { 'if-none-match': String(first.headers.etag) });
    expect(again.statusCode).toBe(304);
    expect(again.rawPayload).toHaveLength(0);
  });

  it('shows a change straight away', async () => {
    const on = async () => (await call('GET', '/menu')).body.find((p: any) => p.id === 'prod-2').isAvailable;
    const before = await on();
    await call('POST', '/menu/prod-2/toggle', staff.kitchen);
    expect(await on()).toBe(!before);
    await call('POST', '/menu/prod-2/toggle', staff.kitchen);
  });

  it('counts visitors by their own address, not one they make up', async () => {
    const left = async (forwarded: string) => Number((await raw('/config', { 'x-forwarded-for': forwarded })).headers['ratelimit-remaining']);
    const a = await left('10.0.0.1');
    expect(await left('10.0.0.1')).toBe(a - 1);
    expect(await left('6.6.6.6, 10.0.0.1')).toBe(a - 2); // the part a visitor adds is ignored
    expect(await left('10.0.0.2')).toBe(a);
  });

  it('asks for no more visitors while it is stopping', async () => {
    expect((await call('GET', '/health')).status).toBe(200);
    setDraining(true);
    expect(await call('GET', '/health')).toMatchObject({ status: 503, body: { status: 'stopping' } });
    expect((await call('GET', '/menu')).status).toBe(200); // still finishes what arrives
    setDraining(false);
  });
});
