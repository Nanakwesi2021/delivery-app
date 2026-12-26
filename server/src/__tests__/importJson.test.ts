import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, exportStore, getSetting, many, one, openDatabase, userRow } from '../database/db';
import { importStore, readJsonStore } from '../database/importJson';
import { getAccountOverview, walletBalance } from '../services/AccountService';
import { MenuService } from '../services/MenuService';
import { OrderService } from '../services/OrderService';

// Rows exactly as the old data file kept them: JSON as text, yes/no as 1/0, fields missing.
const at = '2026-12-01T10:00:00.000Z';
const oldStore = () => ({
  users: [
    { id: 'c1', name: "Ama O'Neil", email: 'a@x.com', phone: '+233240000001', password_hash: null, role: 'customer', status: 'active', avatar_url: '', created_at: at },
    { id: 'd1', name: 'Yaw', email: 'y@x.com', phone: '+233240000002', password_hash: '$2hash', role: 'driver', status: 'active', avatar_url: '', created_at: at, token_version: 2 }
  ],
  customer_profiles: [{ user_id: 'c1', default_address: 'Osu', preferred_payment: 'momo', opt_in_cutlery: 1, saved_addresses_json: '[{"id":"p1","label":"Home","address":"Osu"}]', prefs_json: '{"dietaryNotes":"Peanuts"}', business_json: null }],
  driver_profiles: [{ user_id: 'd1', vehicle_type: 'Motorbike', rating: 4.95, completed_deliveries: 3, today_earnings: 184.5, is_online: 0, current_lat: 5.5, current_lng: -0.18, location_updated_at: at }],
  vendor_profiles: [],
  menu_items: ['Zed', 'Alpha'].map((name, i) => ({ id: `m${i}`, name, category: 'Sides', description: '', base_price: 45.5, image_url: 'x', calories: 1, is_available: i, sizes_json: '[{"id":"s1","name":"Regular","priceModifier":0}]', addons_json: '[]', created_at: at })),
  orders: ['o1', 'o2'].map((id) => ({
    id, order_number: 'FB-1234', customer_id: 'c1', customer_name: 'Ama', customer_phone: '1', items_json: '[{"quantity":2,"product":{"name":"Zed"}}]',
    subtotal: 45.5, delivery_fee: 10, tax: 0, discount: 0, total: 55.5, payment_method: 'cash', payment_status: 'paid', delivery_address_json: '{"street":"Osu"}',
    special_instructions: '', status: 'delivered', driver_id: 'd1', prep_seconds_elapsed: 0, item_prep_list_json: '[]', promo_code: null, created_at: at, updated_at: at, delivered_at: at
  })),
  order_events: [{ id: 'e1', order_id: 'o1', status: 'pending', triggered_by: 'c1', created_at: at }],
  driver_offers: [],
  driver_payouts: [{ id: 'p1', driver_id: 'd1', order_id: 'o1', amount_ghs: 8, momo_reference: 'old', status: 'settled', created_at: at }],
  wallet_transactions: [{ id: 'w1', user_id: 'c1', amount: 0.1, type: 'adjustment', description: '', order_id: null, created_at: at }, { id: 'w2', user_id: 'c1', amount: 0.2, type: 'adjustment', description: '', order_id: null, created_at: at }],
  notifications: [],
  contacts: [{ id: 'k1', user_id: 'c1', name: 'Mum', phone: '+233240000009', relationship: '', created_at: at }],
  saved_groups: [{ id: 'g1', user_id: 'c1', name: 'Family', emoji: '👥', member_ids: ['k1'], place: { address: 'Osu' }, note: '', created_at: at }],
  support_tickets: [],
  settings: { kitchen_open: false, delivery_fee_ghs: 12.5 }
});

async function emptyDatabase() {
  await closeDatabase();
  if (process.env.TEST_DATABASE_URL) process.env.DB_SCHEMA = `test_${crypto.randomBytes(6).toString('hex')}`;
  await openDatabase();
}
beforeEach(emptyDatabase);

describe('moving the old data file into Postgres', () => {
  it('keeps everything, readable by the app', async () => {
    const { summary } = await importStore(oldStore());
    expect(summary).toContain('2 orders');
    expect(summary).toContain('1 repeated order numbers');
    expect((await many('SELECT order_number FROM orders ORDER BY 1')).map((o) => o.order_number)).toEqual(['FB-1234', 'FB-1234-2']);
    expect(await OrderService.getOrderById('o1')).toMatchObject({ total: 55.5, createdAt: at, items: [{ quantity: 2 }], driver: { name: 'Yaw', rating: 4.95 } });
    expect(await getAccountOverview('c1', 'Ama')).toMatchObject({ savedPlaces: [{ label: 'Home' }], preferences: { dietaryNotes: 'Peanuts', cutleryPreference: true }, peopleCount: 1, groupCount: 1 });
    expect(await walletBalance('c1')).toBe(0.3);
    expect((await MenuService.getAllProducts()).map((m) => [m.name, m.isAvailable, m.basePrice])).toEqual([['Zed', false, 45.5], ['Alpha', true, 45.5]]);
    expect(await userRow('d1')).toMatchObject({ password_hash: '$2hash', token_version: 2 });
    expect(await getSetting('kitchen_open', true)).toBe(false);
  });
  it('stops, and leaves the database empty, if anything does not fit', async () => {
    const odd: any = oldStore();
    odd.orders[1].surprise = 1;
    await expect(importStore(odd)).rejects.toThrow(/orders\.surprise/);
    const orphan: any = oldStore();
    orphan.driver_payouts[0].order_id = 'missing';
    await expect(importStore(orphan)).rejects.toThrow();
    expect((await one('SELECT count(*) AS n FROM users')).n).toBe(0);
  });
  it('never mixes into a database that is in use', async () => {
    await importStore(oldStore());
    await expect(importStore(oldStore())).rejects.toThrow(/already holds accounts/);
  });
  it('refuses a damaged file and does not touch it', () => {
    const file = path.join(process.env.DATA_DIR!, 'damaged.json');
    fs.writeFileSync(file, '{"users":[{"id":"real');
    expect(() => readJsonStore(file)).toThrow(/left untouched/);
    expect(fs.readFileSync(file, 'utf8')).toContain('real');
  });
  it('a downloaded backup restores the same data, without passwords', async () => {
    await importStore(oldStore());
    const backup = JSON.parse(JSON.stringify(await exportStore()));
    expect(JSON.stringify(backup)).not.toContain('password_hash');
    await emptyDatabase();
    await importStore(backup);
    expect(JSON.parse(JSON.stringify(await exportStore()))).toEqual(backup);
  });
});
