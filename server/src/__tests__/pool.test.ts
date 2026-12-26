import { EventEmitter } from 'events';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { connect, disconnect, one, snapshot, tx } from '../database/engine';

/** A stand-in Postgres that knows one thing: only one transaction at a time gets the write lock. */
let holder: object | null = null;
const waiting: { client: object; go: () => void }[] = [];
class FakeClient extends EventEmitter {
  connect(cb: (e?: Error) => void) { setImmediate(cb); }
  end(cb?: () => void) { cb?.(); return Promise.resolve(); }
  ref() {}
  unref() {}
  query(sql: any, params?: any, cb?: any) {
    const done = typeof params === 'function' ? params : cb;
    const text = typeof sql === 'string' ? sql : sql.text;
    const result = { rows: [{ ok: 1 }], rowCount: 1 };
    const run = async () => {
      if (text.includes('pg_advisory_xact_lock')) {
        if (holder) await new Promise<void>((go) => waiting.push({ client: this, go }));
        holder = this;
      }
      if (/COMMIT|ROLLBACK/.test(text) && holder === this) {
        holder = null;
        waiting.shift()?.go();
      }
      return result;
    };
    const p = run();
    if (done) { p.then((r) => done(null, r), done); return; }
    return p;
  }
}

beforeAll(async () => {
  process.env.DATABASE_URL = 'postgres://fake';
  await connect(0, { Client: FakeClient as any, max: 3 });
});
afterAll(async () => {
  await disconnect();
  delete process.env.DATABASE_URL;
});

it('a queue of writes leaves database connections free for reads', async () => {
  let release!: () => void;
  const slow = tx(() => new Promise<void>((r) => (release = r)));
  const queue = Array.from({ length: 10 }, () => tx(() => one('SELECT 1')));
  await new Promise((r) => setTimeout(r, 50));
  const read = one('SELECT 1').then(() => 'answered');
  expect(await Promise.race([read, new Promise((r) => setTimeout(() => r('stuck behind the writes'), 500))])).toBe('answered');
  release();
  await Promise.all([slow, ...queue]);
});

it('a backup being taken does not hold up orders', async () => {
  let finish!: () => void;
  const backup = snapshot(() => new Promise<void>((r) => (finish = r)));
  await new Promise((r) => setTimeout(r, 20));
  const order = tx(() => one('SELECT 1')).then(() => 'placed');
  expect(await Promise.race([order, new Promise((r) => setTimeout(() => r('waiting for the backup'), 500))])).toBe('placed');
  finish();
  await backup;
});
