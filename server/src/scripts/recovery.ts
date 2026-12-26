/**
 * Backups and recovery by hand. The full plan is in docs/DISASTER_RECOVERY.md.
 *
 *   npm run setup-backups                   connect the bucket (once)
 *   npm run backup                          take one now
 *   npm run backups                         list them
 *   npm run restore -- latest               fill the EMPTY database at DATABASE_URL
 *   npm run restore-drill                   prove the newest one works, without touching any real database
 *   npm run find-payments -- 2026-12-26     payments Paystack has and we do not, since a day
 */
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { latestBackup, listBackups, runBackup } from '../backup/backup';
import { unmatchedPayments } from '../backup/reconcile';
import { restore } from '../backup/restore';
import { closeDatabase, initDatabase, openDatabase } from '../database/db';

dotenv.config();
dotenv.config({ path: path.join(__dirname, '../../.env.backup') }); // from npm run setup-backups

const say = (r: Awaited<ReturnType<typeof restore>>) => {
  console.log(`Restored ${r.name}, taken ${r.takenAt}, in ${r.seconds} seconds.`);
  console.log(`Checked: ${r.summary}`);
  console.log(r.openOrders.length ? `Orders that were still open, call these customers: ${r.openOrders.join(', ')}` : 'No orders were open.');
};

const commands: Record<string, (arg?: string) => Promise<void>> = {
  async backup() {
    await initDatabase();
    const b = await runBackup();
    console.log(`Saved and checked ${b.name}: ${b.rows} rows, ${b.sizeKb} KB.`);
  },
  async list() {
    for (const b of await listBackups()) console.log(`${b.at.toISOString()}  ${b.name}`);
  },
  async restore(which) {
    if (!which) throw new Error('Usage: npm run restore -- latest   (or a name from: npm run backups)');
    await openDatabase();
    say(await restore(which));
    console.log('The kitchen is closed and staff are signed out. Next: npm run find-payments, then reopen in Admin.');
  },
  async drill() {
    const newest = await latestBackup();
    if (!newest) throw new Error('There is no backup to test.');
    // A throwaway database inside this process. The real one is never opened.
    delete process.env.DATABASE_URL;
    process.env.NODE_ENV = 'development';
    process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'freshbite-drill-'));
    try {
      await openDatabase();
      say(await restore(newest.name));
      const hours = (Date.now() - newest.at.getTime()) / 3600_000;
      console.log(`DRILL PASSED. A disaster right now would lose the last ${hours < 1 ? `${Math.round(hours * 60)} minutes` : `${hours.toFixed(1)} hours`}.`);
    } finally {
      await closeDatabase();
      fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
    }
  },
  async payments(day) {
    const since = new Date(day || '');
    if (Number.isNaN(since.getTime())) throw new Error('Usage: npm run find-payments -- 2026-12-26');
    await openDatabase();
    const lost = await unmatchedPayments(since);
    if (!lost.length) console.log('Every payment is accounted for.');
    for (const p of lost) console.log(`${p.at}  GHS ${p.amount.toFixed(2)}  ${p.reference}  ${p.what}  ${p.email}`);
  }
};

const [name, arg] = process.argv.slice(2);
(commands[name] || (() => Promise.reject(new Error(`Unknown command: ${name}`))))(arg)
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());
