import crypto from 'crypto';
import { insert, many, one, patch, run, tx } from '../database/db';
import { AccountError } from './AccountService';

/** Prices are not kept: the app shows today's menu price. */
export interface ListItem {
  productId: string;
  /** Kept so a dish that has left the menu can still be named. */
  name: string;
  sizeId?: string;
  addonIds: string[];
  quantity: number;
}

const toList = (l: any) => ({ id: l.id, name: l.name, items: (l.items_json || []) as ListItem[], createdAt: l.created_at, updatedAt: l.updated_at });

export async function listShoppingLists(userId: string) {
  return (await many('SELECT * FROM shopping_lists WHERE user_id = $1 ORDER BY updated_at DESC', [userId])).map(toList);
}

export function createShoppingList(userId: string, data: { name: string; items: ListItem[] }) {
  return tx(async () => {
    const { n } = await one('SELECT count(*) AS n FROM shopping_lists WHERE user_id = $1', [userId]);
    if (n >= 50) throw new AccountError('You can save up to 50 lists.');
    return toList(await insert('shopping_lists', { id: `lst_${crypto.randomUUID()}`, user_id: userId, name: data.name, items_json: data.items }));
  });
}

export function updateShoppingList(userId: string, id: string, data: { name?: string; items?: ListItem[] }) {
  return tx(async () => {
    if (!(await one('SELECT id FROM shopping_lists WHERE id = $1 AND user_id = $2', [id, userId]))) throw new AccountError('List not found.', 404);
    return toList(await patch('shopping_lists', id, { name: data.name, items_json: data.items, updated_at: new Date().toISOString() }));
  });
}

export async function removeShoppingList(userId: string, id: string) {
  if (!(await run('DELETE FROM shopping_lists WHERE id = $1 AND user_id = $2', [id, userId]))) throw new AccountError('List not found.', 404);
}
