import { Duplex } from 'stream';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketHandler, PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase, initDatabase, one, run, tx } from '../database/db';
import { connect, engineKind } from '../database/engine';
import { OrderService } from '../services/OrderService';
import { analytics, customerDirectory } from '../services/ReportService';

/**
 * Production talks to Postgres through the `pg` driver, the other tests do not. This runs
 * that driver against embedded Postgres over an in-memory wire, so no port is needed.
 */
let lite: PGlite;

function wire(queue: any) {
  const make = () => {
    const d: any = new Duplex({ read() {}, write(chunk, _e, done) { d.other.push(chunk); done(); }, final(done) { d.other.push(null); done(); } });
    Object.assign(d, { setNoDelay: () => d, setKeepAlive: () => d, setTimeout: () => d, ref: () => d, unref: () => d, remoteAddress: 'memory', remotePort: 0 });
    return d;
  };
  const client = make();
  const server = make();
  client.other = server;
  server.other = client;
  client.connect = () => {
    void new PGLiteSocketHandler({ queryQueue: queue, closeOnDetach: true }).attach(server);
    setImmediate(() => client.emit('connect'));
    return client;
  };
  return client;
}

describe.skipIf(!!process.env.TEST_DATABASE_URL)('through the production driver', () => {
  beforeAll(async () => {
    lite = await PGlite.create();
    const queue = (new PGLiteSocketServer({ db: lite }) as any).queryQueue; // never listens
    process.env.DATABASE_URL = 'postgres://postgres@memory/postgres';
    await connect(0, { stream: () => wire(queue), max: 1 } as any);
    await initDatabase();
  });
  afterAll(async () => {
    await closeDatabase();
    await new Promise((r) => setTimeout(r, 200)); // the far end of the wire hangs up a moment later
    await lite.close();
    delete process.env.DATABASE_URL;
  });

  it('reads and writes numbers, dates, yes/no and JSON the way the app expects', async () => {
    expect(engineKind()).toBe('postgres');
    const o = await OrderService.createOrder({ id: 'c', name: 'Driver Test', phone: '1' }, { items: [{ productId: 'prod-1', quantity: 2 }], paymentMethod: 'cash', deliveryAddress: { street: "O'Reilly St" } });
    const back = (await OrderService.getOrderById(o.id))!;
    expect(back).toEqual(o);
    expect(back).toMatchObject({ total: 100, deliveryAddress: { street: "O'Reilly St" }, items: [{ quantity: 2, unitPrice: 45 }] });
    expect(back.createdAt).toMatch(/^\d{4}-.*Z$/);
    expect(await analytics()).toMatchObject({ delivered: 0, revenue: 0, averageMinutes: null, topItems: [] });
    expect(await customerDirectory('')).toEqual({ total: 0, customers: [] });
  });
  it('rolls back, and the connection stays usable', async () => {
    await expect(tx(async () => { await run(`DELETE FROM users`); throw new Error('stop'); })).rejects.toThrow('stop');
    await expect(tx(() => one('SELECT * FROM nowhere'))).rejects.toThrow(/nowhere/);
    expect((await one('SELECT count(*) AS n FROM users')).n).toBe(3);
  });
});
