import fs from 'fs';
import { many, one, run, tx } from './engine';
import { TABLES, TableName } from './schema';
import { columnsOf, setSetting } from './db';

/** Reads the old data file, or a backup downloaded from Admin > Settings. */
export function readJsonStore(file: string): Record<string, any> {
  try {
    const store = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(store?.users) || !store.users.length) throw new Error('it holds no accounts');
    return store;
  } catch (e) {
    throw new Error(`The data file ${file} could not be read and was left untouched: ${(e as Error).message}`);
  }
}

// Never shown anywhere: a counter that was always zero and a made-up total.
const DROPPED = new Set(['orders.prep_seconds_elapsed', 'driver_profiles.today_earnings']);
const BATCH = 500;

/** Old rows kept JSON as text and yes/no as 1/0. */
function convert(value: any, type: string) {
  if (value === undefined || value === null) return null;
  if (type === 'jsonb') return typeof value === 'string' ? (value === '' ? null : JSON.parse(value)) : value;
  if (type === 'boolean') return Boolean(value);
  if (type.startsWith('timestamp')) return value === '' ? null : new Date(value).toISOString();
  return value;
}

/** Old order numbers had four digits and could repeat. */
function uniqueNumbers(orders: any[]) {
  const taken = new Set(orders.map((o) => o.order_number));
  const seen = new Set<string>();
  let renamed = 0;
  const rows = orders.map((o) => {
    let n = o.order_number;
    for (let i = 2; seen.has(n) || (n !== o.order_number && taken.has(n)); i++) n = `${o.order_number}-${i}`;
    seen.add(n);
    if (n !== o.order_number) renamed++;
    return { ...o, order_number: n };
  });
  return { rows, renamed };
}

/**
 * Copies a whole store into an empty database, then checks the result against the source.
 * Any problem undoes all of it.
 */
export async function importStore(store: Record<string, any>) {
  return tx(async () => {
    if (await one('SELECT 1 AS x FROM users LIMIT 1')) throw new Error('The database already holds accounts. Import only into an empty one.');
    const now = new Date().toISOString();
    const notes: string[] = [];
    const known = new Set<string>([...TABLES, 'settings']);
    for (const name of Object.keys(store)) if (!known.has(name)) throw new Error(`The file has a section this version does not know: ${name}`);

    for (const table of TABLES as readonly TableName[]) {
      let rows: any[] = store[table] || [];
      if (table === 'orders') {
        const fixed = uniqueNumbers(rows);
        rows = fixed.rows;
        if (fixed.renamed) notes.push(`${fixed.renamed} repeated order numbers got a suffix`);
      }
      const types = columnsOf(table);
      const used = new Set<string>();
      const clean = rows.map((r) => {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(r)) {
          if (DROPPED.has(`${table}.${k}`)) continue;
          const type = types.get(k);
          if (!type) throw new Error(`The file has a field this version does not know: ${table}.${k}`);
          out[k] = convert(v, type);
        }
        for (const k of ['created_at', 'updated_at']) if (types.has(k)) out[k] ??= out.created_at ?? now;
        if (table === 'users') out.status ??= 'active';
        if (table === 'driver_profiles') {
          out.is_online ??= false;
          out.completed_deliveries ??= 0;
        }
        for (const k of Object.keys(out)) used.add(k);
        return out;
      });
      // `seq` keeps the menu in order; the database numbers rows itself as they arrive.
      const names = [...used].filter((k) => k !== 'seq').join(', ');
      for (let i = 0; i < clean.length; i += BATCH) {
        await run(`INSERT INTO ${table} (${names}) SELECT ${names} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)`, [
          JSON.stringify(clean.slice(i, i + BATCH))
        ]);
      }
    }
    for (const [key, value] of Object.entries(store.settings || {})) if (value !== undefined && value !== null) await setSetting(key, value);

    // Check: same number of rows everywhere, same money.
    const counts: string[] = [];
    for (const table of TABLES) {
      const expected = (store[table] || []).length;
      const { n } = await one(`SELECT count(*) AS n FROM ${table}`);
      if (n !== expected) throw new Error(`Import check failed: ${table} has ${n} rows, expected ${expected}`);
      if (expected) counts.push(`${expected} ${table}`);
    }
    const money: [TableName, string][] = [['orders', 'total'], ['driver_payouts', 'amount_ghs'], ['wallet_transactions', 'amount'], ['gift_cards', 'amount']];
    for (const [table, column] of money) {
      const expected = (store[table] || []).reduce((s: number, r: any) => s + Math.round((Number(r[column]) || 0) * 100), 0);
      const found = (await many(`SELECT coalesce(sum(${column}), 0) AS s FROM ${table}`))[0].s;
      if (Math.round(found * 100) !== expected) throw new Error(`Import check failed: ${table} adds up to ${found}, expected ${expected / 100}`);
    }
    return { summary: [counts.join(', '), ...notes].join('; ') };
  });
}
