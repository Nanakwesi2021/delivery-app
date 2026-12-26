import fs from 'fs';
import path from 'path';
import { connect, engineKind, execScript, many, one, run, snapshot, tx } from './engine';
import { importStore, readJsonStore } from './importJson';
import { MIGRATIONS, TABLES, TableName } from './schema';
import { seedInitialData } from './seed';

export { afterCommit, disconnect as closeDatabase, many, one, run, tx } from './engine';

// ---------------------------------------------------------------------------
// Start-up
// ---------------------------------------------------------------------------

/** Column name -> type for every table, read from the database itself. */
const columns = new Map<string, Map<string, string>>();
export const columnsOf = (table: TableName) => columns.get(table)!;

async function migrate() {
  if (process.env.DB_SCHEMA) await execScript(`CREATE SCHEMA IF NOT EXISTS ${process.env.DB_SCHEMA}`);
  await tx(async () => {
    await run('CREATE TABLE IF NOT EXISTS schema_migrations (id integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await many('SELECT id FROM schema_migrations')).map((m) => m.id));
    for (const m of MIGRATIONS) {
      if (done.has(m.id)) continue;
      await execScript(m.sql);
      await run('INSERT INTO schema_migrations (id, name) VALUES ($1, $2)', [m.id, m.name]);
      console.log(`[Database] Applied migration ${m.id}: ${m.name}`);
    }
  });
  for (const c of await many('SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = current_schema()')) {
    if (!columns.has(c.table_name)) columns.set(c.table_name, new Map());
    columns.get(c.table_name)!.set(c.column_name, c.data_type);
  }
}

/** Opens the database and brings its structure up to date, without adding any data. */
export async function openDatabase() {
  await connect();
  await migrate();
}

export const isEmpty = async () => !(await one('SELECT 1 AS x FROM users LIMIT 1'));

/**
 * Opens the database. An empty one is filled from the old data file (DATA_DIR/freshbite.json)
 * if there is one, otherwise with the staff accounts and launch menu.
 */
export async function initDatabase() {
  await openDatabase();
  await tx(async () => {
    if (!(await isEmpty())) return;
    const dataDir = process.env.DATA_DIR || path.join(__dirname, '../../data');
    const oldFile = path.join(dataDir, 'freshbite.json');
    if (process.env.NODE_ENV !== 'test' && fs.existsSync(oldFile)) {
      const report = await importStore(readJsonStore(oldFile));
      console.log(`[Database] Copied the old data file into Postgres: ${report.summary}. ${oldFile} was left as it was.`);
      return;
    }
    await seedInitialData();
  });
}

// ---------------------------------------------------------------------------
// Row helpers. Column names are checked against the real table, never taken on trust.
// ---------------------------------------------------------------------------

function toParams(table: TableName, row: Record<string, unknown>) {
  const known = columnsOf(table);
  const names = Object.keys(row).filter((k) => row[k] !== undefined);
  const values = names.map((k) => {
    const type = known.get(k);
    if (!type) throw new Error(`Unknown column ${table}.${k}`);
    return type === 'jsonb' && row[k] !== null ? JSON.stringify(row[k]) : row[k];
  });
  return { names, values };
}

export async function insert<T = any>(table: TableName, row: Record<string, unknown>): Promise<T> {
  const { names, values } = toParams(table, row);
  const slots = names.map((_, i) => `$${i + 1}`).join(', ');
  return (await one<T>(`INSERT INTO ${table} (${names.join(', ')}) VALUES (${slots}) RETURNING *`, values))!;
}

/** Changes one row by its key. Returns it, or undefined if there is no such row. */
export async function patch<T = any>(table: TableName, key: string, change: Record<string, unknown>): Promise<T | undefined> {
  const { names, values } = toParams(table, change);
  const idColumn = columnsOf(table).has('id') ? 'id' : 'user_id';
  if (!names.length) return one<T>(`SELECT * FROM ${table} WHERE ${idColumn} = $1`, [key]);
  const set = names.map((n, i) => `${n} = $${i + 2}`).join(', ');
  return one<T>(`UPDATE ${table} SET ${set} WHERE ${idColumn} = $1 RETURNING *`, [key, ...values]);
}

export const userRow = (id: string) => one('SELECT * FROM users WHERE id = $1', [id]);
export const orderRow = (id: string) => one('SELECT * FROM orders WHERE id = $1', [id]);
export const customerProfileRow = (userId: string) => one('SELECT * FROM customer_profiles WHERE user_id = $1', [userId]);
export const driverProfileRow = (userId: string) => one('SELECT * FROM driver_profiles WHERE user_id = $1', [userId]);

export const patchUser = (id: string, change: Record<string, unknown>) => patch('users', id, change);
export const patchCustomerProfile = (id: string, change: Record<string, unknown>) => patch('customer_profiles', id, change);
export const patchDriverProfile = (id: string, change: Record<string, unknown>) => patch('driver_profiles', id, change);
export const patchOrder = (id: string, change: Record<string, unknown>) =>
  patch('orders', id, { updated_at: new Date().toISOString(), ...change });

/** A new password also ends every session made with the old one. */
export async function savePassword(userId: string, hash: string, status?: string) {
  await run(
    'UPDATE users SET password_hash = $2, token_version = coalesce(token_version, 0) + 1, status = coalesce($3::text, status) WHERE id = $1',
    [userId, hash, status ?? null]
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await one('SELECT value FROM settings WHERE key = $1', [key]);
  return row ? (row.value as T) : fallback;
}

/** `undefined` clears the setting. */
export async function setSetting(key: string, value: unknown) {
  if (value === undefined) await run('DELETE FROM settings WHERE key = $1', [key]);
  else
    await run('INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      key,
      JSON.stringify(value)
    ]);
}

// ---------------------------------------------------------------------------
// Rider money
// ---------------------------------------------------------------------------

/** Worked out from completed deliveries. Ghana is on UTC, so a UTC day is a local day. */
export async function driverEarnings(driverId: string, at = Date.now()) {
  const day = `${new Date(at).toISOString().slice(0, 10)}T00:00:00.000Z`;
  const row = await one(
    `SELECT coalesce(sum(amount_ghs) FILTER (WHERE today), 0) AS today,
            count(*) FILTER (WHERE today) AS deliveries,
            coalesce(sum(amount_ghs) FILTER (WHERE status = 'owed'), 0) AS owed,
            coalesce(sum(cash_collected) FILTER (WHERE status = 'owed'), 0) AS cash
     FROM (SELECT *, created_at >= $2::timestamptz AND created_at < $2::timestamptz + interval '1 day' AS today
           FROM driver_payouts WHERE driver_id = $1) p`,
    [driverId, day]
  );
  return { today: row.today, deliveriesToday: row.deliveries, owed: row.owed, cashHeld: row.cash };
}

/** Ops paid the rider and collected the cash: close everything open. */
export async function settleDriver(driverId: string, by: string) {
  await run(`UPDATE driver_payouts SET status = 'paid', paid_at = now(), paid_by = $2 WHERE driver_id = $1 AND status = 'owed'`, [driverId, by]);
}

// ---------------------------------------------------------------------------
// Privacy, health and export
// ---------------------------------------------------------------------------

/** Past orders stay for the books, without anything that says whose they were. */
export async function anonymiseOrders(customerId: string) {
  await run(
    `UPDATE orders SET
       customer_id = 'deleted', customer_name = 'Deleted customer', customer_phone = '',
       delivery_address_json = '{"street":"Removed","city":"Accra"}', special_instructions = '',
       recipient_json = NULL, client_request_id = NULL,
       items_json = (SELECT coalesce(jsonb_agg(i - 'specialInstructions' ORDER BY n), '[]') FROM jsonb_array_elements(items_json) WITH ORDINALITY AS t(i, n))
     WHERE customer_id = $1`,
    [customerId]
  );
}

/** Shown by the health check and the admin settings screen. Never throws and never hangs. */
export async function storageStatus() {
  const started = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    const size = await Promise.race([
      one('SELECT pg_database_size(current_database()) AS bytes'),
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('No answer within 3 seconds')), 3000)))
    ]);
    return { ok: true, engine: engineKind(), sizeMb: Math.round((size.bytes / 1048576) * 10) / 10, responseMs: Date.now() - started };
  } catch (err: any) {
    console.error('[Database] Health check failed:', err.message);
    return { ok: false, engine: engineKind(), sizeMb: 0, responseMs: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Everything, for a copy outside the database. Password hashes only with `secrets`, which is
 * for encrypted backups. Read back by importStore.
 */
export async function exportStore({ secrets = false } = {}) {
  return snapshot(async () => {
    const out: Record<string, unknown> = {};
    for (const t of TABLES) out[t] = await many(`SELECT * FROM ${t}`);
    if (!secrets) out.users = (out.users as any[]).map(({ password_hash: _omit, ...u }) => u);
    out.settings = Object.fromEntries((await many('SELECT key, value FROM settings')).map((s) => [s.key, s.value]));
    return out;
  });
}
