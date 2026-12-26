import { AsyncLocalStorage } from 'async_hooks';
import fs from 'fs';
import path from 'path';
import { Pool, PoolConfig, types } from 'pg';

/**
 * Connection to Postgres.
 *
 * DATABASE_URL set: that server, through a connection pool.
 * Otherwise, in development and tests only: Postgres embedded in this process (PGlite),
 * so the project runs with nothing to install.
 */

type Rows = { rows: any[]; count: number };
interface Conn {
  query(sql: string, params?: unknown[]): Promise<Rows>;
  /** Several statements at once, no parameters. */
  exec(sql: string): Promise<void>;
}
interface Engine extends Conn {
  kind: 'postgres' | 'embedded';
  transaction<T>(run: (conn: Conn) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// Money and counts arrive as numbers and times as ISO strings, like the rest of the code expects.
const PARSERS: Record<number, (v: string) => unknown> = {
  20: Number, // bigint
  1700: Number, // numeric
  1184: (v) => new Date(v).toISOString() // timestamptz
};

const isLocal = () => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';

function openPool(url: string, extra: PoolConfig): Engine {
  const schema = process.env.DB_SCHEMA; // tests only: each file works in its own schema
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DB_POOL_MAX) || 10,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 20_000,
    idle_in_transaction_session_timeout: 30_000,
    keepAlive: true,
    ...(schema ? { options: `-c search_path=${schema}` } : {}),
    types: { getTypeParser: (oid: number, format?: any) => (PARSERS[oid] as any) || types.getTypeParser(oid, format) } as any,
    ...extra
  });
  // An idle connection dropping must not crash the process; the pool opens a new one.
  pool.on('error', (err) => console.error('[Database] Idle connection lost:', err.message));
  const wrap = (q: (sql: string, params?: any[]) => Promise<any>): Conn => ({
    query: async (sql, params) => {
      const r = await q(sql, params as any[]);
      return { rows: r.rows, count: r.rowCount ?? 0 };
    },
    exec: async (sql) => void (await q(sql))
  });
  return {
    kind: 'postgres',
    ...wrap((sql, params) => pool.query(sql, params)),
    async transaction(run) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query('BEGIN');
        const out = await run(wrap((sql, params) => client.query(sql, params)));
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch((e) => (broken = e));
        throw err;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end()
  };
}

// ---- Embedded Postgres: one process at a time may open the folder ----
const dataDir = () => process.env.DATA_DIR || path.join(__dirname, '../../data');

function running(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e: any) {
    return e.code === 'EPERM';
  }
}

/** Two processes on one folder would damage it. Waits a little for a restarting dev server. */
async function lockFolder(): Promise<() => void> {
  const file = path.join(dataDir(), 'pg.lock');
  for (let tries = 0; ; tries++) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: 'wx', mode: 0o600 });
      const release = () => fs.rmSync(file, { force: true });
      process.once('exit', release);
      return release;
    } catch (e: any) {
      if (e.code !== 'EEXIST') throw e;
      const pid = Number(fs.readFileSync(file, 'utf8'));
      if (!pid || !running(pid)) fs.rmSync(file, { force: true });
      else if (tries >= 40) throw new Error('The local database is in use by another FreshBite process (the dev server?). Stop it first.');
      else await new Promise((r) => setTimeout(r, 250));
    }
  }
}

async function openEmbedded(): Promise<Engine> {
  const { PGlite } = await import('@electric-sql/pglite');
  let folder: string | undefined;
  let unlock = () => {};
  if (process.env.NODE_ENV !== 'test') {
    folder = path.join(dataDir(), 'pg');
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    unlock = await lockFolder();
  }
  const snapshot = !folder && process.env.TEST_EMPTY_DB ? new Blob([fs.readFileSync(process.env.TEST_EMPTY_DB)]) : undefined;
  const lite = await PGlite.create({ dataDir: folder, loadDataDir: snapshot, parsers: PARSERS as any });
  const wrap = (c: { query: (sql: string, params?: any[]) => Promise<any>; exec: (sql: string) => Promise<any> }): Conn => ({
    query: async (sql, params) => {
      const r = await c.query(sql, params as any[]);
      return { rows: r.rows, count: r.affectedRows || r.rows.length };
    },
    exec: async (sql) => void (await c.exec(sql))
  });
  return {
    kind: 'embedded',
    ...wrap(lite),
    transaction: (run) => lite.transaction((t) => run(wrap(t))) as Promise<any>,
    close: async () => {
      await lite.close();
      unlock();
    }
  };
}

let engine: Engine | null = null;

/** Opens the database, waiting up to `waitMs` for a server that is still starting. `extra` is for tests. */
export async function connect(waitMs = 30_000, extra: PoolConfig = {}) {
  if (engine) return;
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (!isLocal()) throw new Error('DATABASE_URL is required: the address of the Postgres database that holds accounts and orders.');
    engine = await openEmbedded();
    return;
  }
  const opened = openPool(url, extra);
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      await opened.query('SELECT 1');
      engine = opened;
      return;
    } catch (err: any) {
      if (Date.now() >= deadline) {
        await opened.close().catch(() => undefined);
        throw new Error(`Could not reach the database: ${err.message || err.code}`);
      }
      console.error(`[Database] Not ready yet (${err.code || err.message}), trying again...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

export async function disconnect() {
  const e = engine;
  engine = null;
  await e?.close();
}

export const engineKind = () => engine?.kind ?? null;

// ---------------------------------------------------------------------------
// Queries and transactions
// ---------------------------------------------------------------------------

interface TxContext {
  conn: Conn;
  done: boolean;
  depth: number;
  after: (() => void)[];
}
const current = new AsyncLocalStorage<TxContext>();
const activeTx = () => {
  const t = current.getStore();
  return t && !t.done ? t : null;
};

function conn(): Conn {
  const c = activeTx()?.conn ?? engine;
  if (!c) throw new Error('The database is not open yet.');
  return c;
}

/** All rows. Inside `tx` this runs in that transaction automatically. */
export async function many<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await conn().query(sql, params)).rows;
}
/** First row, or undefined. */
export async function one<T = any>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await many<T>(sql, params))[0];
}
/** Changes data; returns how many rows were affected. */
export async function run(sql: string, params: unknown[] = []): Promise<number> {
  return (await conn().query(sql, params)).count;
}
export const execScript = (sql: string) => conn().exec(sql);

const WRITE_LOCK = 7274001;

let last: Promise<unknown> = Promise.resolve();
/**
 * Transactions queue here before they take a connection. Waiting for the lock while holding
 * one would use up the pool, and then nobody could even read the menu.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = last.then(work, work);
  last = mine.catch(() => undefined);
  return mine;
}

/**
 * Everything inside happens completely or not at all.
 *
 * Transactions also run one at a time (one database-wide lock), so "check, then change"
 * code cannot be raced: two riders taking one order, credit spent twice. Each takes a few
 * milliseconds, which leaves room for far more orders than one kitchen can cook. Reads and
 * single-statement writes outside `tx` do not wait. Never call another service (Paystack,
 * SMS) or hash a password inside one.
 */
export async function tx<T>(work: () => Promise<T>): Promise<T> {
  const outer = activeTx();
  if (outer) {
    // Nested: undo only the inner part if it fails and the caller carries on.
    const name = `sp_${++outer.depth}`;
    const kept = outer.after.length;
    await outer.conn.query(`SAVEPOINT ${name}`);
    try {
      const out = await work();
      await outer.conn.query(`RELEASE SAVEPOINT ${name}`);
      return out;
    } catch (err) {
      outer.after.length = kept;
      await outer.conn.query(`ROLLBACK TO SAVEPOINT ${name}`);
      throw err;
    }
  }
  if (!engine) throw new Error('The database is not open yet.');
  const after: (() => void)[] = [];
  const out = await inTurn(() => engine!.transaction(async (c) => {
    const context: TxContext = { conn: c, done: false, depth: 0, after };
    await c.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK]);
    try {
      return await current.run(context, work);
    } finally {
      context.done = true;
    }
  }));
  for (const fn of after) {
    try {
      fn();
    } catch (err) {
      console.error('[Database] After-save step failed', err);
    }
  }
  return out;
}

/**
 * Reads everything as it was at one moment, for backups. Does not take the write lock, so
 * orders carry on while it runs.
 */
export async function snapshot<T>(work: () => Promise<T>): Promise<T> {
  if (!engine) throw new Error('The database is not open yet.');
  return engine.transaction(async (c) => {
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const context: TxContext = { conn: c, done: false, depth: 0, after: [] };
    try {
      return await current.run(context, work);
    } finally {
      context.done = true;
    }
  });
}

/** Runs once the change is safely saved (straight away outside a transaction). Used for live updates. */
export function afterCommit(fn: () => void) {
  const t = activeTx();
  if (t) t.after.push(fn);
  else fn();
}
