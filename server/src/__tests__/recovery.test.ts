/** Losing the database, and getting it back. */
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { latestBackup, listBackups, readBackup, runBackup } from '../backup/backup';
import { restore } from '../backup/restore';
import { unmatchedPayments } from '../backup/reconcile';
import { closeDatabase, getSetting, initDatabase, many, one, openDatabase, patchUser, run, setSetting, userRow } from '../database/db';
import { engineKind } from '../database/engine';
import { TABLES, TRANSIENT_TABLES } from '../database/schema';
import { applyRetention, backUp, claim, round } from '../jobs';
import * as Account from '../services/AccountService';
import { AuthService } from '../services/AuthService';
import * as Gifts from '../services/GiftCardService';
import { OrderService } from '../services/OrderService';
import { PaystackService } from '../services/PaystackService';

const pick = [{ productId: 'prod-1', quantity: 1 }];
const address = { street: 'House 14, Oxford Street, Osu', city: 'Accra' };
let n = 60000000;
const customer = async (name: string) => (await AuthService.registerCustomerWithPhone({ phone: `+2332${n++}`, name })).user;

/** A new, empty database server: the old one is gone. */
async function disaster() {
  await closeDatabase();
  if (process.env.TEST_DATABASE_URL) process.env.DB_SCHEMA = `test_${crypto.randomBytes(6).toString('hex')}`;
  await openDatabase();
}

let dir: string;
beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'freshbite-backups-'));
  process.env.BACKUP_DIR = dir;
  process.env.BACKUP_ENCRYPTION_KEY = 'a1'.repeat(32);
  await disaster();
  await initDatabase();
  await setSetting('kitchen_open', true);
});

describe('what is backed up', () => {
  it('is every table, or one listed as not worth keeping', async () => {
    const all = (await many(`SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()`)).map((t) => t.table_name).sort();
    expect([...TABLES, ...TRANSIENT_TABLES].sort()).toEqual(all);
  });
});

describe('a backup', () => {
  it('cannot be read without the key, and says so if it was damaged', async () => {
    await customer('Secret Name');
    const { name } = await runBackup();
    const file = path.join(dir, name);
    expect(fs.readFileSync(file).includes('Secret Name')).toBe(false);
    expect(JSON.stringify(await readBackup(name))).toContain('Secret Name');

    process.env.BACKUP_ENCRYPTION_KEY = 'b2'.repeat(32);
    await expect(readBackup(name)).rejects.toThrow(/key/i);
    process.env.BACKUP_ENCRYPTION_KEY = 'a1'.repeat(32);
    const bytes = fs.readFileSync(file);
    bytes[bytes.length - 5] ^= 1;
    fs.writeFileSync(file, bytes);
    await expect(readBackup(name)).rejects.toThrow(/damaged|key/i);
  });
  it('refuses to run without a proper key', async () => {
    process.env.BACKUP_ENCRYPTION_KEY = 'short';
    await expect(runBackup()).rejects.toThrow(/BACKUP_ENCRYPTION_KEY/);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
  it('keeps every one for two days, then one a day for 30 days, and never drops the newest', async () => {
    const now = Date.now();
    const at = (hours: number) => new Date(now - hours * 3600_000);
    for (const h of [1, 7, 30, 73, 79, 24 * 20, 24 * 40]) await runBackup(at(h));
    await runBackup(new Date(now));
    const ages = (await listBackups()).map((b) => Math.round((now - b.at.getTime()) / 3600_000));
    expect(ages.filter((a) => a < 48)).toEqual([0, 1, 7, 30]);
    expect(ages.some((a) => a > 24 * 31)).toBe(false);
    expect(ages).toContain(24 * 20);
  });
  it('reports a failure instead of hiding it', async () => {
    process.env.BACKUP_DIR = path.join(dir, 'file-not-folder');
    fs.writeFileSync(process.env.BACKUP_DIR, 'x');
    await expect(runBackup()).rejects.toThrow();
    expect(await getSetting('backup_status', null)).toMatchObject({ ok: false, error: expect.any(String) });
  });
});

describe('the timer', () => {
  it('takes one backup per turn, and does not wait for a slow upload', async () => {
    await round(async () => undefined);
    await vi.waitFor(async () => expect(await listBackups()).toHaveLength(1));
    await round(async () => undefined);
    expect(await listBackups()).toHaveLength(1);
  });
  it('tries a failed one again soon', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await claim('backup', 6 * 3600, { once: true });
    process.env.BACKUP_ENCRYPTION_KEY = 'short';
    await backUp();
    const { minutes } = await one(`SELECT extract(epoch FROM until - now()) / 60 AS minutes FROM job_leases WHERE name = 'backup'`);
    expect(Number(minutes)).toBeLessThanOrEqual(10);
    vi.restoreAllMocks();
  });
});

describe('a bucket', () => {
  it('stores, lists over several pages, reads and removes, with signed requests', async () => {
    const files = new Map<string, Buffer>();
    const seen: string[] = [];
    vi.stubGlobal('fetch', async (input: any, init: any) => {
      const req = input instanceof Request ? input : new Request(input, init);
      const url = new URL(req.url);
      seen.push(req.headers.get('authorization') || '');
      const name = url.pathname.replace('/box/', '');
      if (req.method === 'PUT') files.set(name, Buffer.from(await req.arrayBuffer()));
      if (req.method === 'DELETE') files.delete(name);
      if (url.searchParams.has('list-type')) {
        const all = [...files.keys()].filter((k) => k.startsWith(url.searchParams.get('prefix')!)).sort();
        const from = Number(url.searchParams.get('continuation-token') || 0);
        return new Response(`<R>${all.slice(from, from + 1).map((k) => `<Contents><Key>${k}</Key></Contents>`).join('')}${from + 1 < all.length ? `<NextContinuationToken>${from + 1}</NextContinuationToken>` : ''}</R>`);
      }
      if (req.method === 'GET') return files.has(name) ? new Response(new Uint8Array(files.get(name)!)) : new Response('', { status: 404 });
      return new Response('');
    });
    Object.assign(process.env, { BACKUP_S3_BUCKET: 'box', BACKUP_S3_ENDPOINT: 'https://storage.example', BACKUP_S3_KEY_ID: 'id', BACKUP_S3_SECRET: 'secret' });
    try {
      await runBackup(new Date(Date.now() - 3600_000));
      const { name } = await runBackup();
      expect((await listBackups()).map((b) => b.name)[0]).toBe(name);
      expect(await listBackups()).toHaveLength(2);
      expect((await readBackup(name)).store.users).toHaveLength(3);
      await expect(readBackup('backup/none.fbb')).rejects.toThrow(/no backup/i);
      if (engineKind() !== 'postgres') {
        process.env.NODE_ENV = 'development'; // a laptop with the real keys must not add its test data
        await expect(runBackup()).rejects.toThrow(/test database/);
        process.env.NODE_ENV = 'test';
        expect(await listBackups()).toHaveLength(2);
      }
      expect(seen.every((a) => a.startsWith('AWS4-HMAC-SHA256'))).toBe(true);
      expect(JSON.stringify([...files.values()].map(String))).not.toContain('kwaku@freshbite.com');
    } finally {
      process.env.NODE_ENV = 'test';
      vi.unstubAllGlobals();
      for (const k of ['BUCKET', 'ENDPOINT', 'KEY_ID', 'SECRET']) delete process.env[`BACKUP_S3_${k}`];
    }
  });
});

describe('losing the whole database', () => {
  it('and restoring it brings back people, money, orders and staff sign-in', async () => {
    const ama = await customer('Ama');
    await patchUser('usr_chef_01', { password_hash: await AuthService.hashPassword('kitchen-pass-1') });
    const order = await OrderService.createOrder(ama, { items: pick, paymentMethod: 'cash', deliveryAddress: address });
    await Account.addWalletEntry(ama.id, 30.5, 'adjustment', 'x');
    await Gifts.createGiftCard(ama, { amount: 50, recipientName: '', message: '', design: 'classic' }, 'ref-r1');
    await Gifts.activateGiftCard({ reference: 'ref-r1', amount: 5000, currency: 'GHS' });
    const [card] = await Gifts.listGiftCards(ama.id);
    const oldSession = (await AuthService.login('kwaku@freshbite.com', 'kitchen-pass-1')).token;
    await runBackup();

    await disaster();
    const report = await restore('latest');
    expect(report.summary).toContain('1 orders');

    expect(await OrderService.getOrderById(order.id)).toMatchObject({ total: order.total, customerName: 'Ama' });
    expect(await Account.walletBalance(ama.id)).toBe(30.5);
    expect(await Gifts.redeemGiftCard(ama, card.code)).toMatchObject({ amount: 50, walletBalance: 80.5 });
    // Staff need no new passwords, but must sign in again: a session ended after the backup must not come back.
    await AuthService.login('kwaku@freshbite.com', 'kitchen-pass-1');
    expect(await AuthService.authenticate(oldSession)).toBeNull();
    // Nothing is sold until someone has looked.
    expect(await getSetting('kitchen_open', true)).toBe(false);
  }, 30_000);

  it('does not bring back people who deleted their account after the backup', async () => {
    const gone = await customer('Wants To Be Forgotten');
    const stays = await customer('Stays');
    await OrderService.createOrder(gone, { items: pick, paymentMethod: 'cash', deliveryAddress: address }).then((o) => OrderService.updateOrderStatus(o.id, 'cancelled', { id: 'a', role: 'admin' }));
    await runBackup();
    const { eraseAccount } = await import('../services/ErasureService');
    expect(await eraseAccount({ id: gone.id, role: 'customer' })).toBeNull();

    await disaster();
    await restore('latest');
    expect(await userRow(gone.id)).toBeUndefined();
    expect(await userRow(stays.id)).toBeTruthy();
    expect(JSON.stringify(await many('SELECT * FROM orders'))).not.toContain('Forgotten');
  });

  it('never writes over a database that is in use', async () => {
    await runBackup();
    await expect(restore('latest')).rejects.toThrow(/already holds accounts/);
  });
  it('says so when there is nothing to restore', async () => {
    expect(await latestBackup()).toBeNull();
    await expect(restore('latest')).rejects.toThrow(/no backup/i);
  });
});

describe('payments made after the last backup', () => {
  it('are found by asking Paystack', async () => {
    const c = await customer('Payer');
    const order = await OrderService.createOrder(c, { items: pick, paymentMethod: 'momo', deliveryAddress: address });
    await OrderService.markPaid(order.id, 'known', order.total);
    vi.spyOn(PaystackService, 'successfulSince').mockResolvedValue([
      { reference: 'known', amount: 55, at: '2026-12-26T10:00:00Z', email: 'a@x.com', what: 'FB-1' },
      { reference: 'lost', amount: 80, at: '2026-12-26T11:00:00Z', email: 'b@x.com', what: 'FB-2' }
    ]);
    expect((await unmatchedPayments(new Date())).map((p) => p.reference)).toEqual(['lost']);
    vi.restoreAllMocks();
  });
});

describe('keeping data no longer than needed', () => {
  it('clears old messages and offers, never orders or money', async () => {
    const c = await customer('Long Time');
    const o = await OrderService.createOrder(c, { items: pick, paymentMethod: 'cash', deliveryAddress: address });
    await Account.addWalletEntry(c.id, 5, 'adjustment', 'x');
    await run(`UPDATE orders SET created_at = now() - interval '3 years'`);
    await run(`UPDATE wallet_transactions SET created_at = now() - interval '3 years'`);
    await Account.notify(c.id, { kind: 'promo', title: 'old', body: '' });
    await run(`UPDATE notifications SET created_at = now() - interval '13 months'`);
    await Account.notify(c.id, { kind: 'promo', title: 'new', body: '' });
    await run(`INSERT INTO driver_offers (id, order_id, driver_id, payout_ghs, expires_at, created_at) VALUES ('x', $1, 'd', 1, now(), now() - interval '91 days')`, [o.id]);
    await applyRetention();
    expect((await Account.listNotifications(c.id)).map((x) => x.title)).toEqual(['new']);
    expect((await one('SELECT count(*) AS n FROM driver_offers')).n).toBe(0);
    expect((await one('SELECT count(*) AS n FROM orders')).n).toBe(1);
    expect(await Account.walletBalance(c.id)).toBe(5);
  });
});
