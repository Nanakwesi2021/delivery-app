import { anonymiseOrders, driverEarnings, one, run, tx } from '../database/db';
import { afterCommit } from '../database/engine';
import { disconnectUser } from '../realtime';
import { copyErasures } from '../backup/backup';
import { deleteAccountData } from './AccountService';

/** Removes a person's account and details. Returns why not, or null when done. */
export function eraseAccount(user: { id: string; role: string }): Promise<string | null> {
  return tx(async () => {
    const column = user.role === 'driver' ? 'driver_id' : 'customer_id';
    if (await one(`SELECT id FROM orders WHERE ${column} = $1 AND status NOT IN ('delivered', 'cancelled') LIMIT 1`, [user.id])) {
      return 'You have an order in progress. You can delete your account once it is delivered or cancelled.';
    }
    if (user.role === 'driver' && (await driverEarnings(user.id)).owed > 0) {
      return 'You still have earnings to be paid. Ask operations to settle them first.';
    }
    await erase(user);
    // Remembered by id only, so restoring an older backup cannot bring them back.
    await run('INSERT INTO erasures (user_id, role) VALUES ($1, $2) ON CONFLICT DO NOTHING', [user.id, user.role]);
    afterCommit(() => void copyErasures().catch((err) => console.error('[Backup] Could not note a deleted account yet:', err?.message)));
    return null;
  });
}

/** The removal itself. Also used after a restore, for people who had already left. */
export async function erase(user: { id: string; role: string }) {
  if (user.role === 'customer') await anonymiseOrders(user.id);
  await deleteAccountData(user.id);
  await run('DELETE FROM users WHERE id = $1', [user.id]); // takes the profile with it
  disconnectUser(user.id);
}
