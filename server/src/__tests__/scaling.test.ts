/**
 * What has to hold when several copies of the API run behind a load balancer. "Another
 * server" here is a second copy of the code with its own empty memory on the same database,
 * which is also what a restart looks like.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as db from '../database/db';
import * as engine from '../database/engine';
import { createAdapter } from '@socket.io/redis-adapter';
import { Server } from 'socket.io';
import { claim, cleanUp, releaseLeases, round } from '../jobs';
import { emit, markRiderGone, markRidersSeen, setIo } from '../realtime';
import { AuthService } from '../services/AuthService';
import { DispatchService } from '../services/DispatchService';
import { cached, forget, setRedis } from '../shared';
import { OrderService } from '../services/OrderService';
import { OtpService } from '../services/OtpService';

let n = 50000000;
const phone = () => `+2335${n++}`;
const pick = [{ productId: 'prod-1', quantity: 1 }];
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };

async function anotherServer<T>(path: string): Promise<T> {
  vi.resetModules();
  vi.doMock('../database/engine', () => engine);
  vi.doMock('../database/db', () => db);
  return (await import(path)) as T;
}

beforeAll(async () => {
  await db.initDatabase();
  await db.setSetting('kitchen_open', true);
});

describe('SMS codes', () => {
  it('sent by one server can be entered on another, once', async () => {
    const p = phone();
    const spy = vi.spyOn(OtpService, 'generateCode').mockReturnValue('482913');
    await OtpService.sendOtp(p);
    spy.mockRestore();
    const b = (await anotherServer<typeof import('../services/OtpService')>('../services/OtpService')).OtpService;
    expect((await b.verifyOtp(p, '482913')).valid).toBe(true);
    expect((await OtpService.verifyOtp(p, '482913')).valid).toBe(false);
  });
  it('are limited across servers, and a restart does not reset the limit', async () => {
    const p = phone();
    await OtpService.sendOtp(p);
    const b = (await anotherServer<typeof import('../services/OtpService')>('../services/OtpService')).OtpService;
    expect(await b.sendOtp(p)).toMatchObject({ success: false, retryAfter: expect.any(Number) });
  });
});

describe('password guessing', () => {
  it('is locked on every server', async () => {
    await db.patchUser('usr_chef_01', { password_hash: await AuthService.hashPassword('right-password') });
    // Hashing is slow on purpose; only the counting matters here.
    const compare = vi.spyOn(AuthService, 'comparePassword').mockResolvedValue(false);
    for (let i = 0; i < 10; i++) await AuthService.login('kwaku@freshbite.com', 'wrong').catch(() => 0);
    compare.mockRestore();
    const b = (await anotherServer<typeof import('../services/AuthService')>('../services/AuthService')).AuthService;
    await expect(b.login('kwaku@freshbite.com', 'right-password')).rejects.toThrow(/too many/i);
  }, 30_000);
  it('cannot get round the limit by guessing in parallel', async () => {
    // Checking a password really takes about this long, which is the window to slip through.
    const compare = vi.spyOn(AuthService, 'comparePassword').mockImplementation(() => new Promise((r) => setTimeout(() => r(false), 200)));
    await Promise.allSettled(Array.from({ length: 40 }, () => AuthService.login('admin@freshbite.com', 'guess')));
    expect(compare.mock.calls.length).toBeLessThanOrEqual(10);
    compare.mockRestore();
  });
});

describe('a customer with a long history', () => {
  it('gets the latest orders, not all of them every time the app reconnects', async () => {
    const { user } = await AuthService.registerCustomerWithPhone({ phone: phone(), name: 'Regular' });
    const first = await OrderService.createOrder(user, { items: pick, paymentMethod: 'cash', deliveryAddress: address });
    await db.run(
      `INSERT INTO orders (id, order_number, customer_id, items_json, subtotal, delivery_fee, total, payment_method, payment_status, status, created_at)
       SELECT 'old_' || i, 'OLD-' || i, $1, '[]', 1, 1, 1, 'cash', 'paid', 'delivered', now() - i * interval '1 day' FROM generate_series(1, 150) i`,
      [user.id]
    );
    const list = await OrderService.getOrdersFor({ id: user.id, role: 'customer' });
    expect(list).toHaveLength(100);
    expect(list[0].id).toBe(first.id);
  });
});

/** Enough of Redis publish/subscribe for socket.io. */
class FakeRedis {
  static channels: { match: (c: string) => boolean; fn: (m: Buffer, c: Buffer) => void }[] = [];
  on() { return this; }
  off() { return this; }
  pSubscribe(p: string, fn: any) { FakeRedis.channels.push({ match: (c) => c.startsWith(p.replace('*', '')), fn }); }
  subscribe(names: string | string[], fn: any) { for (const x of [names].flat()) FakeRedis.channels.push({ match: (c) => c === x, fn }); }
  async publish(channel: string, message: any) { for (const c of FakeRedis.channels) if (c.match(channel)) c.fn(Buffer.from(message), Buffer.from(channel)); }
}

describe('live updates', () => {
  it('reach a phone connected to a different server', async () => {
    const [a, b] = [1, 2].map(() => {
      const io = new Server();
      io.adapter(createAdapter(new FakeRedis(), new FakeRedis()));
      return io;
    });
    const got: string[] = [];
    b.sockets.sockets.set('phone' as any, { client: { writeToEngine: (packets: string[]) => got.push(...packets) }, notifyOutgoingListeners: () => undefined } as any);
    b.sockets.adapter.addAll('phone', new Set(['room:kitchen']));
    setIo(a);
    emit('room:kitchen', 'NEW_ORDER_ALERT', { id: 'o1' });
    emit('room:driver_x', 'NEW_JOB_OFFER', { id: 'not for this phone' });
    setIo(null);
    expect(got).toHaveLength(1);
    expect(got[0]).toContain('NEW_ORDER_ALERT');
  });
});

describe('riders connected to another server', () => {
  it('get offers, and stop getting them when their app closes', async () => {
    const { user } = await AuthService.registerCustomerWithPhone({ phone: phone(), name: 'Hungry' });
    await db.patchDriverProfile('usr_driver_01', { is_online: true });
    const newOrder = async () => {
      const o = await OrderService.createOrder(user, { items: pick, paymentMethod: 'cash', deliveryAddress: address });
      await db.patchOrder(o.id, { status: 'ready' });
      await DispatchService.triggerDriverSearch(o.id);
      return db.many('SELECT id FROM driver_offers WHERE order_id = $1', [o.id]);
    };
    setIo(new Server()); // this server has nobody connected
    try {
      expect(await newOrder()).toHaveLength(0);
      await markRidersSeen(['usr_driver_01']); // what the rider's own server does
      expect(await newOrder()).toHaveLength(1);
      expect((await DispatchService.getFleet()).drivers.map((d) => d.id)).toContain('usr_driver_01');
      await markRiderGone('usr_driver_01');
      expect(await newOrder()).toHaveLength(0);
      await db.run(`UPDATE driver_profiles SET seen_at = now() - interval '1 minute' WHERE user_id = 'usr_driver_01'`); // their server crashed
      expect(await newOrder()).toHaveLength(0);
    } finally {
      setIo(null);
    }
  });
});

describe('timed work', () => {
  it('is done by one server, and taken over when that one goes', async () => {
    expect(await claim('test', 40, { server: 'a' })).toBe(true);
    expect(await claim('test', 40, { server: 'b' })).toBe(false);
    expect(await claim('test', 40, { server: 'a' })).toBe(true);
    await releaseLeases('a');
    expect(await claim('test', 0, { server: 'b' })).toBe(true); // runs out at once, as after a crash
    expect(await claim('test', 40, { server: 'c' })).toBe(true);
  });
  it('runs the hourly part once an hour, even on the same server', async () => {
    expect(await claim('hourly', 3600, { once: true, server: 'a' })).toBe(true);
    expect(await claim('hourly', 3600, { once: true, server: 'a' })).toBe(false);
  });
  it('leaves shared work to the server that has it, and survives a failing step', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const sweep = vi.spyOn(DispatchService, 'sweep').mockRejectedValue(new Error('broken'));
    const unpaid = vi.spyOn(OrderService, 'expireUnpaid').mockResolvedValue();
    const own = vi.fn(async () => undefined);
    await round(own);
    expect([own, sweep, unpaid].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]); // unpaid ran although sweep failed

    await releaseLeases();
    await claim('timers', 40, { server: 'other' });
    await claim('server:other', 40, { server: 'other' });
    await round(own);
    expect([own, sweep, unpaid].map((f) => f.mock.calls.length)).toEqual([2, 1, 1]);
    expect(quiet.mock.calls.flat().join(' ')).toContain('without REDIS_URL');
    await releaseLeases('other');
    [quiet, sweep, unpaid].forEach((x) => x.mockRestore());
  });
  it('clears out old phone numbers', async () => {
    await db.run(`INSERT INTO otp_events (phone, kind, at) VALUES ('old', 'sent', now() - interval '3 days'), ('new', 'sent', now())`);
    await cleanUp();
    expect((await db.many(`SELECT phone FROM otp_events WHERE phone IN ('old', 'new')`)).map((r) => r.phone)).toEqual(['new']);
  });
});

describe('cache', () => {
  const store = new Map<string, string>();
  const fake = { isReady: true, get: async (k: string) => store.get(k) ?? null, set: async (k: string, v: string) => void store.set(k, v), del: async (k: string) => void store.delete(k) };

  it('is shared, and forgotten when something changes', async () => {
    setRedis(fake);
    let price = 1;
    const read = () => cached('t', 30, async () => ({ price }));
    expect(await read()).toEqual({ price: 1 });
    price = 2;
    expect(await read()).toEqual({ price: 1 });
    forget('t');
    expect(await read()).toEqual({ price: 2 });
    setRedis(null);
  });
  it('is skipped when Redis is away', async () => {
    for (const broken of [{ ...fake, isReady: false }, { ...fake, get: async () => Promise.reject(new Error('gone')), set: async () => Promise.reject(new Error('gone')) }]) {
      setRedis(broken);
      expect(await cached('t2', 30, async () => 'fresh')).toBe('fresh');
    }
    setRedis(null);
  });
});
