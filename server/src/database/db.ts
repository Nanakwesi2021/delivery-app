import path from 'path';
import fs from 'fs';
import { SEED_MENU } from './seedMenu';

// DATA_DIR lets a host mount persistent storage (e.g. a Railway volume at /data).
const dataDir = process.env.DATA_DIR || path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'freshbite.json');

export interface DatabaseStore {
  users: any[];
  customer_profiles: any[];
  driver_profiles: any[];
  vendor_profiles: any[];
  menu_items: any[];
  orders: any[];
  order_events: any[];
  driver_offers: any[];
  driver_payouts: any[];
  wallet_transactions: any[];
  notifications: any[];
  contacts: any[];
  saved_groups: any[];
  support_tickets: any[];
  settings?: Record<string, any>;
}

export type CollectionName = 'wallet_transactions' | 'notifications' | 'contacts' | 'saved_groups' | 'support_tickets';

let store: DatabaseStore = {
  users: [],
  customer_profiles: [],
  driver_profiles: [],
  vendor_profiles: [],
  menu_items: [],
  orders: [],
  order_events: [],
  driver_offers: [],
  driver_payouts: [],
  wallet_transactions: [],
  notifications: [],
  contacts: [],
  saved_groups: [],
  support_tickets: []
};

// Load from disk if exists
if (fs.existsSync(dbPath)) {
  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    store = { ...store, ...JSON.parse(raw) };
  } catch (e) {
    console.error('Error reading freshbite.json, initializing fresh store');
  }
}

function saveToDisk() {
  try {
    const tmpPath = `${dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf8');
    fs.renameSync(tmpPath, dbPath);
  } catch (e) {
    console.error('Error saving freshbite.json to disk', e);
  }
}

export function getSetting<T>(key: string, fallback: T): T {
  const value = store.settings?.[key];
  return value === undefined ? fallback : (value as T);
}

export function setSetting(key: string, value: unknown) {
  store.settings = { ...(store.settings || {}), [key]: value };
  saveToDisk();
}

/** Plain record collections for account features. Same JSON file as the rest;
 *  swap for real tables when the store moves to Postgres. */
export const collections = {
  list<T = any>(name: CollectionName, where: (row: T) => boolean = () => true): T[] {
    return (store[name] as T[]).filter(where);
  },
  find<T = any>(name: CollectionName, where: (row: T) => boolean): T | undefined {
    return (store[name] as T[]).find(where);
  },
  insert<T = any>(name: CollectionName, row: T): T {
    (store[name] as T[]).push(row);
    saveToDisk();
    return row;
  },
  update<T extends { id: string } = any>(name: CollectionName, id: string, patch: Partial<T> & Record<string, unknown>): T | undefined {
    const row = (store[name] as T[]).find((r) => r.id === id);
    if (!row) return undefined;
    Object.assign(row, patch);
    saveToDisk();
    return row;
  },
  remove<T = any>(name: CollectionName, where: (row: T) => boolean): number {
    const before = store[name].length;
    (store as any)[name] = (store[name] as T[]).filter((r) => !where(r));
    const removed = before - store[name].length;
    if (removed) saveToDisk();
    return removed;
  }
};

/** Direct access to profile rows for fields the SQL shim does not cover. */
export function customerProfileRow(userId: string): any | undefined {
  return store.customer_profiles.find((p) => p.user_id === userId);
}

export function patchCustomerProfile(userId: string, patch: Record<string, unknown>) {
  const row = customerProfileRow(userId);
  if (!row) return undefined;
  Object.assign(row, patch);
  saveToDisk();
  return row;
}

export function patchUser(userId: string, patch: Record<string, unknown>) {
  const row = store.users.find((u) => u.id === userId);
  if (!row) return undefined;
  Object.assign(row, patch);
  saveToDisk();
  return row;
}

export function patchOrder(orderId: string, patch: Record<string, unknown>) {
  const row = store.orders.find((o) => o.id === orderId);
  if (!row) return undefined;
  Object.assign(row, patch);
  saveToDisk();
  return row;
}

export function allUsers(): any[] {
  return store.users;
}

export function allCustomerProfiles(): any[] {
  return store.customer_profiles;
}

export function driverProfileRow(userId: string): any | undefined {
  return store.driver_profiles.find((p) => p.user_id === userId);
}

// Emulated SQL query helper for standard DB operations
export const db = {
  prepare: (sql: string) => {
    return {
      run: (...params: any[]) => {
        const sqlLower = sql.toLowerCase().replace(/\s+/g, ' ').trim();

        if (sqlLower.startsWith('insert into users')) {
          const [id, name, email, phone, password_hash, role, status, avatar_url] = params;
          store.users.push({ id, name, email, phone, password_hash, role, status, avatar_url, created_at: new Date().toISOString() });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into customer_profiles')) {
          const [user_id, default_address, preferred_payment, opt_in_cutlery] = params;
          store.customer_profiles.push({ user_id, default_address, preferred_payment, opt_in_cutlery, saved_addresses_json: '[]' });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into driver_profiles')) {
          const [user_id, vehicle_type, vehicle_plate, license_number, ghana_card_number, momo_number, rating, completed_deliveries, today_earnings, is_online] = params;
          store.driver_profiles.push({
            user_id, vehicle_type, vehicle_plate, license_number, ghana_card_number, momo_number,
            rating: rating || 5.0, completed_deliveries: completed_deliveries || 0,
            today_earnings: today_earnings || 0.0, is_online: is_online ?? 1,
            // Unknown until the rider's phone reports GPS.
            current_lat: null, current_lng: null, location_updated_at: null
          });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into vendor_profiles')) {
          const [user_id, branch_name, address, head_chef, sla_target_minutes] = params;
          store.vendor_profiles.push({ user_id, branch_name, address, head_chef, sla_target_minutes, is_accepting_orders: 1 });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into menu_items')) {
          const [id, name, category, description, base_price, image_url, calories, is_available, sizes_json, addons_json] = params;
          store.menu_items.push({ id, name, category, description, base_price, image_url, calories, is_available: is_available !== undefined ? is_available : 1, sizes_json, addons_json, created_at: new Date().toISOString() });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into orders')) {
          const [id, order_number, customer_id, customer_name, customer_phone, items_json, subtotal, delivery_fee, tax, discount, total, payment_method, payment_status, delivery_address_json, special_instructions, item_prep_list_json, promo_code] = params;
          store.orders.unshift({
            id, order_number, customer_id, customer_name, customer_phone, items_json, subtotal,
            delivery_fee, tax, discount, total, payment_method, payment_status, delivery_address_json,
            special_instructions, status: 'pending', driver_id: null, prep_seconds_elapsed: 0,
            item_prep_list_json, promo_code: promo_code || null,
            created_at: new Date().toISOString(), updated_at: new Date().toISOString()
          });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into order_events')) {
          const [id, order_id, status, triggered_by, metadata_json] = params;
          store.order_events.push({ id, order_id, status, triggered_by, metadata_json, created_at: new Date().toISOString() });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into driver_offers')) {
          const [id, order_id, driver_id, payout_ghs, distance_km, estimated_minutes, expires_at] = params;
          store.driver_offers.push({ id, order_id, driver_id, payout_ghs, distance_km, estimated_minutes, status: 'pending', expires_at, created_at: new Date().toISOString() });
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.startsWith('insert into driver_payouts')) {
          const [id, driver_id, order_id, amount_ghs, momo_reference] = params;
          store.driver_payouts.push({ id, driver_id, order_id, amount_ghs, momo_reference, status: 'settled', created_at: new Date().toISOString() });
          saveToDisk();
          return { changes: 1 };
        }

        // UPDATE handlers
        if (sqlLower.includes('update orders set payment_status')) {
          const [paymentStatus, orderId] = params;
          const ord = store.orders.find((o) => o.id === orderId);
          if (ord) {
            ord.payment_status = paymentStatus;
            ord.updated_at = new Date().toISOString();
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update orders set status')) {
          const [newStatus, orderId] = params;
          const ord = store.orders.find((o) => o.id === orderId);
          if (ord) {
            const now = new Date().toISOString();
            ord.status = newStatus;
            ord.updated_at = now;
            ord[`${newStatus}_at`] = now;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update orders set driver_id')) {
          const [driverId, orderId] = params;
          const ord = store.orders.find((o) => o.id === orderId);
          if (ord) {
            ord.driver_id = driverId;
            ord.updated_at = new Date().toISOString();
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update orders set item_prep_list_json')) {
          const [json, orderId] = params;
          const ord = store.orders.find((o) => o.id === orderId);
          if (ord) {
            ord.item_prep_list_json = json;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update driver_offers set status = "accepted"')) {
          const [offerId] = params;
          const off = store.driver_offers.find((o) => o.id === offerId);
          if (off) {
            off.status = 'accepted';
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update driver_offers set status = "declined"')) {
          const [offerId] = params;
          const off = store.driver_offers.find((o) => o.id === offerId);
          if (off) {
            off.status = 'declined';
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update driver_profiles set current_lat')) {
          const [lat, lng, updatedAt, driverId] = params;
          const dp = store.driver_profiles.find((p) => p.user_id === driverId);
          if (dp) {
            dp.current_lat = lat;
            dp.current_lng = lng;
            dp.location_updated_at = updatedAt;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update driver_profiles set is_online')) {
          const [isOnline, driverId] = params;
          const dp = store.driver_profiles.find((p) => p.user_id === driverId);
          if (dp) {
            dp.is_online = isOnline;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update driver_profiles set today_earnings')) {
          const [payoutAmount, driverId] = params;
          const dp = store.driver_profiles.find((p) => p.user_id === driverId);
          if (dp) {
            dp.today_earnings = (dp.today_earnings || 0) + payoutAmount;
            dp.completed_deliveries = (dp.completed_deliveries || 0) + 1;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update users set name')) {
          const [name, email, userId] = params;
          const u = store.users.find((x) => x.id === userId);
          if (u) {
            u.name = name;
            u.email = email;
            saveToDisk();
          }
          return { changes: u ? 1 : 0 };
        }

        if (sqlLower.includes('update users set password_hash')) {
          const [hash, userId] = params;
          const u = store.users.find((x) => x.id === userId);
          if (u) {
            u.password_hash = hash;
            saveToDisk();
          }
          return { changes: u ? 1 : 0 };
        }

        if (sqlLower.includes('update customer_profiles set default_address')) {
          const [address, userId] = params;
          const cp = store.customer_profiles.find((x) => x.user_id === userId);
          if (cp) {
            cp.default_address = address;
            saveToDisk();
          }
          return { changes: cp ? 1 : 0 };
        }

        if (sqlLower.includes('update menu_items set name =')) {
          const [name, category, description, basePrice, imageUrl, isAvailable, sizesJson, addonsJson, id] = params;
          const item = store.menu_items.find((m) => m.id === id);
          if (item) {
            if (sizesJson) item.sizes_json = sizesJson;
            if (addonsJson) item.addons_json = addonsJson;
            item.name = name;
            item.category = category;
            item.description = description;
            item.base_price = basePrice;
            item.image_url = imageUrl;
            item.is_available = isAvailable;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update menu_items set is_available = case')) {
          const [id] = params;
          const item = store.menu_items.find((m) => m.id === id);
          if (item) {
            item.is_available = item.is_available ? 0 : 1;
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('delete from menu_items')) {
          const [id] = params;
          store.menu_items = store.menu_items.filter((m) => m.id !== id);
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.includes('delete from customer_profiles where user_id')) {
          const [userId] = params;
          store.customer_profiles = store.customer_profiles.filter((p) => p.user_id !== userId);
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.includes('delete from driver_profiles where user_id')) {
          const [userId] = params;
          store.driver_profiles = store.driver_profiles.filter((p) => p.user_id !== userId);
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.includes('delete from vendor_profiles where user_id')) {
          const [userId] = params;
          store.vendor_profiles = store.vendor_profiles.filter((p) => p.user_id !== userId);
          saveToDisk();
          return { changes: 1 };
        }

        if (sqlLower.includes('delete from users where id')) {
          const [id] = params;
          store.users = store.users.filter((u) => u.id !== id);
          saveToDisk();
          return { changes: 1 };
        }

        return { changes: 1 };
      },

      get: (...params: any[]) => {
        const sqlLower = sql.toLowerCase().replace(/\s+/g, ' ').trim();

        if (sqlLower.includes('from users where phone = ?')) {
          const [phone] = params;
          return store.users.find((u) => u.phone === phone);
        }

        if (sqlLower.includes('from users where email = ? or phone = ?')) {
          const [email, phone] = params;
          return store.users.find((u) => u.email === email || u.phone === phone);
        }

        if (sqlLower.includes('from users where id = ?')) {
          const [id] = params;
          return store.users.find((u) => u.id === id);
        }

        if (sqlLower.includes('from customer_profiles where user_id = ?')) {
          const [id] = params;
          return store.customer_profiles.find((p) => p.user_id === id);
        }

        if (sqlLower.includes('from driver_profiles where user_id = ?')) {
          const [id] = params;
          return store.driver_profiles.find((p) => p.user_id === id);
        }

        if (sqlLower.includes('from vendor_profiles where user_id = ?')) {
          const [id] = params;
          return store.vendor_profiles.find((p) => p.user_id === id);
        }

        if (sqlLower.includes('from orders where id = ?')) {
          const [id] = params;
          return store.orders.find((o) => o.id === id);
        }

        if (sqlLower.includes('from driver_offers where id = ?')) {
          const [id] = params;
          return store.driver_offers.find((o) => o.id === id);
        }

        if (sqlLower.includes('from users u join driver_profiles dp on u.id = dp.user_id where u.id = ?')) {
          const [id] = params;
          const u = store.users.find((user) => user.id === id);
          const dp = store.driver_profiles.find((p) => p.user_id === id);
          if (!u) return null;
          return {
            id: u.id,
            name: u.name,
            phone: u.phone,
            avatar_url: u.avatar_url,
            vehicle_type: dp?.vehicle_type || 'Motorbike (150cc)',
            vehicle_plate: dp?.vehicle_plate || 'GW-4821-24',
            rating: dp?.rating || 4.95,
            current_lat: dp?.location_updated_at ? dp.current_lat : null,
            current_lng: dp?.location_updated_at ? dp.current_lng : null,
            location_updated_at: dp?.location_updated_at || null
          };
        }

        if (sqlLower.includes('select count(*) as count from users')) {
          return { count: store.users.length };
        }

        if (sqlLower.includes('select count(*) as c from orders where status not in')) {
          return { c: store.orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length };
        }

        if (sqlLower.includes('select count(*) as c from orders')) {
          return { c: store.orders.length };
        }

        if (sqlLower.includes('select sum(total) as r from orders where status = "delivered"')) {
          const sum = store.orders.filter((o) => o.status === 'delivered').reduce((acc, o) => acc + (o.total || 0), 0);
          return { r: sum };
        }

        if (sqlLower.includes('select count(*) as c from driver_profiles where is_online = 1')) {
          return { c: store.driver_profiles.filter((d) => d.is_online).length };
        }

        return null;
      },

      all: (...params: any[]) => {
        const sqlLower = sql.toLowerCase().replace(/\s+/g, ' ').trim();

        if (sqlLower.includes('from menu_items')) {
          return store.menu_items;
        }

        if (sqlLower.includes('from orders where customer_id = ?')) {
          const [customerId] = params;
          return store.orders.filter((o) => o.customer_id === customerId);
        }

        if (sqlLower.includes('from orders where driver_id = ?')) {
          const [driverId] = params;
          return store.orders.filter((o) => o.driver_id === driverId);
        }

        if (sqlLower.includes('from driver_offers where order_id = ?')) {
          const [orderId] = params;
          return store.driver_offers.filter((o) => o.order_id === orderId);
        }

        if (sqlLower.includes('from orders order by created_at desc')) {
          return store.orders.map((o) => ({ id: o.id }));
        }

        if (sqlLower.includes('from orders')) {
          return store.orders;
        }

        if (sqlLower.includes('from driver_offers where driver_id = ?')) {
          const [driverId] = params;
          return store.driver_offers.filter((o) => o.driver_id === driverId && o.status === 'pending');
        }

        if (sqlLower.includes('from users u join driver_profiles dp on u.id = dp.user_id where u.role = \'driver\' and dp.is_online = 1')) {
          return store.users
            .filter((u) => u.role === 'driver')
            .filter((u) => store.driver_profiles.find((p) => p.user_id === u.id)?.is_online)
            .map((u) => {
              const dp = store.driver_profiles.find((p) => p.user_id === u.id);
              return {
                id: u.id,
                name: u.name,
                phone: u.phone,
                current_lat: dp?.location_updated_at ? dp.current_lat : null,
                current_lng: dp?.location_updated_at ? dp.current_lng : null,
                location_updated_at: dp?.location_updated_at || null,
                vehicle_type: dp?.vehicle_type || 'Motorbike (150cc)',
                vehicle_plate: dp?.vehicle_plate || ''
              };
            });
        }

        return [];
      }
    };
  }
};

export function initDatabase() {
  if (store.users.length === 0) {
    seedInitialData();
  }
}

function seedInitialData() {
  const insertUser = db.prepare('INSERT INTO users');
  // Staff accounts start without a password: set one with `npm run set-password -- <email>`.
  const defaultPasswordHash = null;

  // 2. Kitchen Head Chef
  insertUser.run(
    'usr_chef_01',
    'Chef Kwaku Asante',
    'kwaku@freshbite.com',
    '+233502345678',
    defaultPasswordHash,
    'kitchen',
    'active',
    'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=200&q=80'
  );
  db.prepare('INSERT INTO vendor_profiles').run('usr_chef_01', 'Osu Ghost Kitchen Hub', 'Oxford Street, Osu, Accra', 'Chef Kwaku Asante', 15);

  // 3. Driver
  insertUser.run(
    'usr_driver_01',
    'Kwame Mensah',
    'kwame@freshbite.com',
    '+233509876543',
    defaultPasswordHash,
    'driver',
    'active',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
  );
  db.prepare('INSERT INTO driver_profiles').run(
    'usr_driver_01',
    'Motorbike (Yamaha 150cc)',
    'GW-4821-24',
    'DVLA-GH-88921',
    'GHA-7281920-1',
    '0551234567',
    4.95,
    184,
    185.50,
    1
  );

  // 4. Admin
  insertUser.run(
    'usr_admin_01',
    'Barnabas Eshun (Admin)',
    'admin@freshbite.com',
    '+233509998877',
    defaultPasswordHash,
    'admin',
    'active',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
  );

  // Seed the launch menu
  const insertMenu = db.prepare('INSERT INTO menu_items');
  for (const p of SEED_MENU) {
    insertMenu.run(
      p.id,
      p.name,
      p.category,
      p.description,
      p.base_price,
      p.image_url,
      p.calories,
      p.is_available,
      JSON.stringify(p.sizes),
      JSON.stringify(p.addons)
    );
  }
}
