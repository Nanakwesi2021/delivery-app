import { insert } from './db';
import { SEED_MENU } from './seedMenu';

/** First start on an empty database: the staff accounts and the launch menu. */
export async function seedInitialData() {
  // Staff accounts start without a password: set one with `npm run set-password -- <email>`.
  await insert('users', {
    id: 'usr_chef_01',
    name: 'Chef Kwaku Asante',
    email: 'kwaku@freshbite.com',
    phone: '+233502345678',
    role: 'kitchen',
    avatar_url: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=200&q=80'
  });
  await insert('vendor_profiles', {
    user_id: 'usr_chef_01',
    branch_name: 'Osu Ghost Kitchen Hub',
    address: 'Oxford Street, Osu, Accra',
    head_chef: 'Chef Kwaku Asante',
    sla_target_minutes: 15,
    is_accepting_orders: true
  });

  await insert('users', {
    id: 'usr_driver_01',
    name: 'Kwame Mensah',
    email: 'kwame@freshbite.com',
    phone: '+233509876543',
    role: 'driver',
    avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
  });
  await insert('driver_profiles', {
    user_id: 'usr_driver_01',
    vehicle_type: 'Motorbike (Yamaha 150cc)',
    vehicle_plate: 'GW-4821-24',
    license_number: '',
    ghana_card_number: '',
    momo_number: '',
    rating: 5
  });

  await insert('users', {
    id: 'usr_admin_01',
    name: 'Barnabas Eshun (Admin)',
    email: 'admin@freshbite.com',
    phone: '+233509998877',
    role: 'admin',
    avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
  });

  for (const p of SEED_MENU) {
    await insert('menu_items', {
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      base_price: p.base_price,
      image_url: p.image_url,
      calories: p.calories,
      is_available: Boolean(p.is_available),
      sizes_json: p.sizes,
      addons_json: p.addons
    });
  }
}
