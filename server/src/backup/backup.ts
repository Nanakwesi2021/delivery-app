import crypto from 'crypto';
import { promisify } from 'util';
import zlib from 'zlib';
import { engineKind } from '../database/engine';
import { exportStore, getSetting, many, run, setSetting } from '../database/db';
import { backupStore, Store } from './store';

/**
 * Encrypted copies of the whole database, kept outside the database's own provider.
 * Independent of the provider's snapshots on purpose: those go when the account does.
 */
const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);
const HOUR = 3600_000;
const MAGIC = Buffer.from('FBBACK01');

export const backupEveryHours = () => Math.max(1, Number(process.env.BACKUP_EVERY_HOURS) || 6);
export const backupKeepDays = () => Math.max(7, Number(process.env.BACKUP_KEEP_DAYS) || 30);

function secret(): Buffer {
  const hex = process.env.BACKUP_ENCRYPTION_KEY || '';
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('BACKUP_ENCRYPTION_KEY must be 64 hex characters. Make one with: openssl rand -hex 32');
  return Buffer.from(hex, 'hex');
}

function requireStore(): Store {
  const store = backupStore();
  if (!store) throw new Error('Backups are not set up: set BACKUP_S3_BUCKET (or BACKUP_DIR).');
  return store;
}

async function seal(data: unknown): Promise<Buffer> {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', secret(), iv);
  const body = Buffer.concat([cipher.update(await gzip(JSON.stringify(data))), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

async function unseal(file: Buffer): Promise<any> {
  if (!file.subarray(0, 8).equals(MAGIC)) throw new Error('This is not a FreshBite backup file.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', secret(), file.subarray(8, 20));
  decipher.setAuthTag(file.subarray(20, 36));
  let packed: Buffer;
  try {
    packed = Buffer.concat([decipher.update(file.subarray(36)), decipher.final()]);
  } catch {
    throw new Error('The backup could not be opened: the key is wrong or the file is damaged.');
  }
  return JSON.parse((await gunzip(packed)).toString());
}

/**
 * The database built into a laptop is test data. Among the real backups it would be the
 * newest one, and `restore latest` would bring that back instead of the shop.
 */
const testData = (store: Store) => store.shared && engineKind() !== 'postgres' && process.env.NODE_ENV !== 'test';

export interface BackupFile {
  takenAt: string;
  /** Table name -> rows, plus settings. What importStore reads. */
  store: Record<string, any>;
}

// The time is in the name, so the order never depends on the storage: backup/2026-12-26T14-05-09-123Z.fbb
const nameFor = (at: Date) => `backup/${at.toISOString().replace(/[:.]/g, '-')}.fbb`;
const timeOf = (name: string) => {
  const m = /^backup\/(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z\.fbb$/.exec(name);
  return m && new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`);
};

/** Newest first. */
export async function listBackups(): Promise<{ name: string; at: Date }[]> {
  return (await requireStore().list('backup/'))
    .flatMap((name) => {
      const at = timeOf(name);
      return at ? [{ name, at }] : [];
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}
export const latestBackup = async () => (await listBackups())[0] ?? null;

export async function readBackup(name: string): Promise<BackupFile> {
  const file = await requireStore().get(name);
  if (!file) throw new Error(`There is no backup called ${name}.`);
  return unseal(file);
}

const countRows = (store: Record<string, any>) => Object.fromEntries(Object.entries(store).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0]));

/** All from the last two days, then the newest of each day. The newest of all always stays. */
async function prune(now: number) {
  const days = new Set<string>();
  const store = requireStore();
  for (const [i, b] of (await listBackups()).entries()) {
    const age = now - b.at.getTime();
    const day = b.at.toISOString().slice(0, 10);
    const keep = i === 0 || age < 48 * HOUR || (age < backupKeepDays() * 24 * HOUR && !days.has(day));
    days.add(day);
    if (!keep) await store.remove(b.name);
  }
}

export interface BackupStatus {
  ok: boolean;
  at: string;
  lastGoodAt: string | null;
  rows?: number;
  sizeKb?: number;
  error?: string;
}

/** Takes a backup, reads it back to prove it opens and is complete, and tidies old ones. */
export async function runBackup(at = new Date()): Promise<{ name: string; rows: number; sizeKb: number }> {
  const before = await getSetting<BackupStatus | null>('backup_status', null);
  try {
    secret();
    const target = requireStore();
    if (testData(target)) throw new Error('This is the built-in test database. It does not belong among the real backups.');
    await copyErasures();
    const store = await exportStore({ secrets: true });
    const name = nameFor(at);
    const file = await seal({ takenAt: at.toISOString(), store } satisfies BackupFile);
    await target.put(name, file);

    const back = await readBackup(name);
    if (JSON.stringify(countRows(back.store)) !== JSON.stringify(countRows(store))) throw new Error('The backup was read back incomplete.');
    await prune(Date.now());

    const rows = Object.values(countRows(store)).reduce((a, b) => a + b, 0);
    const sizeKb = Math.ceil(file.length / 1024);
    await setSetting('backup_status', { ok: true, at: at.toISOString(), lastGoodAt: at.toISOString(), rows, sizeKb } satisfies BackupStatus);
    // An outside monitor that expects this visit notices when backups stop, even if we are down.
    if (process.env.BACKUP_PING_URL) await fetch(process.env.BACKUP_PING_URL, { signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
    return { name, rows, sizeKb };
  } catch (err: any) {
    console.error('[Backup] FAILED:', err?.message);
    await setSetting('backup_status', { ok: false, at: at.toISOString(), lastGoodAt: before?.lastGoodAt ?? null, error: String(err?.message || err).slice(0, 300) } satisfies BackupStatus);
    throw err;
  }
}

/** For Admin > Settings. */
export async function backupHealth() {
  if (!backupStore()) return { state: 'off' as const, lastGoodAt: null, everyHours: 0, error: null };
  const s = await getSetting<BackupStatus | null>('backup_status', null);
  const age = s?.lastGoodAt ? Date.now() - Date.parse(s.lastGoodAt) : Infinity;
  // One late round is normal; two missed ones are not.
  const state = !s ? ('waiting' as const) : !s.ok || age > 2 * backupEveryHours() * HOUR ? ('failing' as const) : ('ok' as const);
  return { state, lastGoodAt: s?.lastGoodAt ?? null, everyHours: backupEveryHours(), error: s?.error ?? null };
}

/**
 * Accounts deleted since the last backup must stay deleted after a restore, so their ids
 * (nothing else) are kept beside the backups. Tried again until it works.
 */
export async function copyErasures() {
  const store = backupStore();
  if (!store || testData(store)) return;
  for (const { user_id, role } of await many('SELECT user_id, role FROM erasures WHERE NOT copied')) {
    await store.put(`erased/${role}/${user_id}`, Buffer.from(new Date().toISOString()));
    await run('UPDATE erasures SET copied = true WHERE user_id = $1', [user_id]);
  }
}

export async function erasedAccounts(): Promise<{ id: string; role: string }[]> {
  return (await requireStore().list('erased/')).map((name) => {
    const [, role, id] = name.split('/');
    return { id, role };
  });
}
