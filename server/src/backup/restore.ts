import { many, one, run, setSetting, tx } from '../database/db';
import { importStore } from '../database/importJson';
import { erase } from '../services/ErasureService';
import { erasedAccounts, latestBackup, readBackup } from './backup';

/**
 * Fills an empty database from a backup. Checks row counts and money against the backup, and
 * undoes everything if they differ. Ends with the kitchen closed, so nothing is sold before
 * someone has looked.
 */
export async function restore(which: string) {
  const started = Date.now();
  const name = which === 'latest' ? (await latestBackup())?.name : which;
  if (!name) throw new Error('There is no backup to restore.');
  const { takenAt, store } = await readBackup(name);
  const gone = await erasedAccounts();
  const summary = await tx(async () => {
    const report = await importStore(store);
    let erased = 0;
    for (const user of gone) {
      if (await one('SELECT id FROM users WHERE id = $1', [user.id])) {
        await erase(user);
        erased++;
      }
    }
    // Sessions ended after the backup (a changed password, someone suspended) must stay ended.
    await run(`UPDATE users SET token_version = coalesce(token_version, 0) + 1000 WHERE role <> 'customer'`);
    await setSetting('kitchen_open', false);
    return `${report.summary}${erased ? `; ${erased} deleted accounts stayed deleted` : ''}`;
  });
  const open = await many(`SELECT order_number, status FROM orders WHERE status NOT IN ('delivered', 'cancelled') ORDER BY created_at`);
  return { name, takenAt, summary, openOrders: open.map((o) => `${o.order_number} (${o.status})`), seconds: Math.round((Date.now() - started) / 100) / 10 };
}
