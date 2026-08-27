import path from 'path';
import fs from 'fs';

const dataDir = path.join(__dirname, '../../data');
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
}

let store: DatabaseStore = {
  users: [],
  customer_profiles: [],
  driver_profiles: [],
  vendor_profiles: [],
  menu_items: [],
  orders: [],
  order_events: [],
  driver_offers: [],
  driver_payouts: []
};

// Load from disk if exists
if (fs.existsSync(dbPath)) {
  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    store = JSON.parse(raw);
  } catch (e) {
    console.error('Error reading freshbite.json, initializing fresh store');
  }
}

function saveToDisk() {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(store, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving freshbite.json to disk', e);
  }
}

// Emulated SQL query helper for standard DB operations
export const db = {
  prepare: (sql: string) => {
    return {
      run: (...params: any[]) => {
        const sqlLower = sql.toLowerCase().trim();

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
            today_earnings: today_earnings || 0.0, is_online: is_online || 1,
            current_lat: 5.55602, current_lng: -0.1969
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
          const [id, order_number, customer_id, customer_name, customer_phone, items_json, subtotal, delivery_fee, tax, discount, total, payment_method, payment_status, delivery_address_json, special_instructions, item_prep_list_json] = params;
          store.orders.unshift({
            id, order_number, customer_id, customer_name, customer_phone, items_json, subtotal,
            delivery_fee, tax, discount, total, payment_method, payment_status, delivery_address_json,
            special_instructions, status: 'pending', driver_id: null, prep_seconds_elapsed: 0,
            item_prep_list_json, created_at: new Date().toISOString(), updated_at: new Date().toISOString()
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
          const [id, order_id, driver_id, payout_ghs, expires_at] = params;
          store.driver_offers.push({ id, order_id, driver_id, payout_ghs, distance_km: 3.2, estimated_minutes: 18, status: 'pending', expires_at, created_at: new Date().toISOString() });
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
            ord.status = newStatus;
            ord.updated_at = new Date().toISOString();
            saveToDisk();
          }
          return { changes: 1 };
        }

        if (sqlLower.includes('update orders set driver_id')) {
          const [driverId, orderId] = params;
          const ord = store.orders.find((o) => o.id === orderId);
          if (ord) {
            ord.driver_id = driverId;
            ord.status = 'ready';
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
          const [lat, lng, driverId] = params;
          const dp = store.driver_profiles.find((p) => p.user_id === driverId);
          if (dp) {
            dp.current_lat = lat;
            dp.current_lng = lng;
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

        if (sqlLower.includes('update menu_items set name =')) {
          const [name, category, description, basePrice, imageUrl, isAvailable, id] = params;
          const item = store.menu_items.find((m) => m.id === id);
          if (item) {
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
        const sqlLower = sql.toLowerCase().trim();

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
            current_lat: dp?.current_lat || 5.55602,
            current_lng: dp?.current_lng || -0.1969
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
        const sqlLower = sql.toLowerCase().trim();

        if (sqlLower.includes('from menu_items')) {
          return store.menu_items;
        }

        if (sqlLower.includes('from orders where customer_id = ?')) {
          const [customerId] = params;
          return store.orders.filter((o) => o.customer_id === customerId);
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
            .map((u) => {
              const dp = store.driver_profiles.find((p) => p.user_id === u.id);
              return {
                id: u.id,
                name: u.name,
                phone: u.phone,
                current_lat: dp?.current_lat || 5.55602,
                current_lng: dp?.current_lng || -0.1969,
                vehicle_type: dp?.vehicle_type || 'Motorbike (150cc)'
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
  const defaultPasswordHash = '$2a$10$7Z2v8B145HjJ1xS0yK9d3.ZgQ4wWwE8lK4mN8pP9qR2sT4uV6wX8y';

  // 1. Customer
  insertUser.run(
    'usr_cust_01',
    'Barnabas Eshun',
    'barnabas@freshbite.com',
    '+233501234567',
    defaultPasswordHash,
    'customer',
    'active',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
  );
  db.prepare('INSERT INTO customer_profiles').run('usr_cust_01', 'House 14, Oxford Street, Osu, Accra', 'momo', 1);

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

  // Seed initial Menu
  const insertMenu = db.prepare('INSERT INTO menu_items');
  const initialProducts = [
    {
      id: 'p1',
      name: 'Artisanal Double Smash Burger',
      category: 'Burgers',
      description: 'Two smashed grass-fed prime beef patties, aged cheddar, caramelised onions, pickled gherkins and house secret burger sauce on toasted brioche.',
      base_price: 68.0,
      image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
      calories: 780,
      is_available: 1,
      sizes_json: JSON.stringify([
        { id: 's1', name: 'Single Patty', priceModifier: 0 },
        { id: 's2', name: 'Double Patty', priceModifier: 18 },
        { id: 's3', name: 'Triple Monster', priceModifier: 32 }
      ]),
      addons_json: JSON.stringify([
        { id: 'a1', name: 'Extra Cheddar Cheese', price: 8 },
        { id: 'a2', name: 'Crispy Beef Bacon', price: 12 },
        { id: 'a3', name: 'Grilled Jalapeños', price: 6 },
        { id: 'a4', name: 'Fried Egg', price: 6 }
      ])
    },
    {
      id: 'p2',
      name: 'Smoky Ghanaian Jollof Bowl',
      category: 'Jollof & Bowls',
      description: 'Slow-simmered firewood-style jasmine rice infused with rosemary, scotch bonnet, spiced grilled chicken thighs, sweet fried plantains (kelewele) and house shito.',
      base_price: 52.0,
      image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
      calories: 620,
      is_available: 1,
      sizes_json: JSON.stringify([
        { id: 's1', name: 'Standard Bowl', priceModifier: 0 },
        { id: 's2', name: 'Jumbo Hub Feast', priceModifier: 20 }
      ]),
      addons_json: JSON.stringify([
        { id: 'a1', name: 'Extra Kelewele (Fried Plantain)', price: 10 },
        { id: 'a2', name: 'Grilled Beef Skewer', price: 15 },
        { id: 'a3', name: 'Coleslaw Pot', price: 6 }
      ])
    },
    {
      id: 'p3',
      name: 'Crispy Peri-Peri Chicken Tenders',
      category: 'Sides & Wings',
      description: 'Hand-breaded buttermilk chicken tenders glazed in signature medium peri-peri sauce, served with cool garlic herb dipping dip.',
      base_price: 44.0,
      image_url: 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=600&q=80',
      calories: 520,
      is_available: 1,
      sizes_json: JSON.stringify([
        { id: 's1', name: '4 Pcs Regular', priceModifier: 0 },
        { id: 's2', name: '8 Pcs Family Pack', priceModifier: 35 }
      ]),
      addons_json: JSON.stringify([
        { id: 'a1', name: 'Garlic Aioli Dip', price: 5 },
        { id: 'a2', name: 'Spicy Shito Sauce', price: 5 },
        { id: 'a3', name: 'Extra Peri-Peri Glaze', price: 6 }
      ])
    },
    {
      id: 'p4',
      name: 'Artisan Seasoned Truffle Fries',
      category: 'Sides & Wings',
      description: 'Skin-on golden Russet fries tossed in aromatic white truffle oil, sea salt crystals, and freshly grated parmesan parsley.',
      base_price: 28.0,
      image_url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80',
      calories: 410,
      is_available: 1,
      sizes_json: JSON.stringify([
        { id: 's1', name: 'Regular Cup', priceModifier: 0 },
        { id: 's2', name: 'Large Bucket', priceModifier: 14 }
      ]),
      addons_json: JSON.stringify([
        { id: 'a1', name: 'Melted Cheddar Sauce', price: 8 },
        { id: 'a2', name: 'Smoked Paprika Dust', price: 3 }
      ])
    },
    {
      id: 'p5',
      name: 'Chilled Hibiscus Sobolo Infusion',
      category: 'Drinks',
      description: 'Freshly pressed organic hibiscus flowers brewed with spicy ginger roots, cloves, pineapple essence, and cane sugar over ice.',
      base_price: 18.0,
      image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80',
      calories: 140,
      is_available: 1,
      sizes_json: JSON.stringify([
        { id: 's1', name: '500ml Bottle', priceModifier: 0 },
        { id: 's2', name: '1000ml Flask', priceModifier: 12 }
      ]),
      addons_json: JSON.stringify([
        { id: 'a1', name: 'Extra Ginger Kick', price: 2 },
        { id: 'a2', name: 'Fresh Mint Leaves', price: 3 }
      ])
    }
  ];

  for (const p of initialProducts) {
    insertMenu.run(
      p.id,
      p.name,
      p.category,
      p.description,
      p.base_price,
      p.image_url,
      p.calories,
      p.is_available,
      p.sizes_json,
      p.addons_json
    );
  }
}
