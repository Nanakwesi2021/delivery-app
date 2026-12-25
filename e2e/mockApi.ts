import { expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const MENU = [
  { id: 'p1', name: 'Smash Burger', description: 'Beef, cheese and pickles', basePrice: 45, category: 'Burgers', imageUrl: '/icons/gold.png', isAvailable: true, sizes: [{ id: 's1', name: 'Regular', priceModifier: 0 }], addons: [] },
  { id: 'p2', name: 'Suya Wrap', description: 'Spiced chicken', basePrice: 38, category: 'Wraps', imageUrl: '/icons/gold.png', isAvailable: true, sizes: [], addons: [] },
  { id: 'p3', name: 'Sobolo', description: 'Hibiscus drink', basePrice: 14, category: 'Drinks', imageUrl: '/icons/gold.png', isAvailable: true, sizes: [], addons: [] }
];
const kitchen = { name: 'FreshBite', address: 'Oxford Street, Osu', lat: 5.5571, lng: -0.1818 };
const place = { id: 'pl', label: 'Home', address: 'House 14, Oxford Street, Osu', lat: 5.556, lng: -0.182 };
export const order = (id: string, status: string, extra = {}) => ({
  id, orderNumber: `FB-${id}`, customerId: 'c1', customerName: 'Ama Serwaa', customerPhone: '+233241234567', status,
  items: [{ product: MENU[0], quantity: 2, selectedSize: { name: 'Regular' }, selectedAddons: [], unitPrice: 45, lineTotal: 90 }],
  itemPrepList: [{ name: 'Smash Burger', size: 'Regular', addons: [], quantity: 2, isCompleted: false }],
  subtotal: 90, deliveryFee: 10, discount: 0, total: 100, paymentMethod: 'cash', paymentStatus: 'pending',
  deliveryAddress: { street: '14 Oxford Street, Osu', landmark: 'Blue gate', lat: 5.562, lng: -0.178 }, specialInstructions: 'ALLERGIES/DIET: No peanuts', createdAt: new Date().toISOString(), ...extra
});

type Reply = unknown | ((body: any) => unknown);

/** Answers every API call in the browser. Anything not listed is a 404, and the outside world is off. */
export async function mockApi(page: Page, role: 'customer' | 'kitchen' | 'driver' | 'admin', routes: Record<string, Reply> = {}) {
  const calls: { key: string; body: any }[] = [];
  const me = { id: role === 'driver' ? 'd1' : role === 'customer' ? 'c1' : 's1', name: role === 'customer' ? 'Ama Serwaa' : 'Test Staff', email: 't@example.com', phone: '+233241234567', role, profile: {} };
  const all: Record<string, Reply> = {
    'GET /menu': MENU,
    'GET /config': { kitchenOpen: true, deliveryFeeGhs: 10, onlinePayments: true, paymentsTestMode: true, promoCodes: [], maxDeliveryKm: 12, kitchen },
    'GET /auth/me': me,
    'POST /auth/login': { user: me, token: 't' },
    'GET /orders': [],
    'GET /me/account': {
      preferences: { dietaryNotes: '', cutleryPreference: false, favoritePayment: 'cash', marketingOptIn: false, orderUpdates: true, simpleMode: false, privacyCheckupAt: null, avatar: 'burger', favorites: [] },
      savedPlaces: [place], defaultAddress: place.address, defaultLocation: { lat: place.lat, lng: place.lng }, business: null, walletBalance: 20, unreadCount: 0,
      referral: { code: 'A', link: null, friendGhs: 15, referrerGhs: 25, joined: 0, completed: 0, earned: 0, canRedeem: true, redeemedCode: null }, peopleCount: 0, groupCount: 0, rating: { average: 4.8, count: 5 }
    },
    'PATCH /me/preferences': {},
    'GET /me/vouchers': [{ code: 'OSUFIRST', type: 'amount', value: 15, title: 'GHS 15 off your order', body: 'A welcome from our Osu kitchen.', used: false }],
    'GET /me/gift-cards': [],
    'GET /group-carts': [],
    'GET /me/lists': [],
    'GET /support/tickets': [],
    'GET /drivers/me/offers': [],
    'GET /drivers/me/status': { isOnline: false, todayEarnings: 32, owedGhs: 32, cashHeldGhs: 45, momoNumber: '0509876543', licenseNumber: 'L1', completedDeliveries: 12 },
    'GET /admin/overview': { onlineDrivers: 1 },
    'GET /admin/fleet': { kitchen, drivers: [] },
    ...routes
  };
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route('**/socket.io/**', (r) => r.abort());
  // page.route does not cover WebSockets: without this, tests reach a server running on this computer.
  await page.routeWebSocket(/\/socket\.io\//, (ws) => ws.close());
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const key = `${req.method()} ${new URL(req.url()).pathname.replace(/^\/api/, '')}`;
    const body = req.postDataJSON();
    calls.push({ key, body });
    const reply = all[key];
    const value = typeof reply === 'function' ? (reply as any)(body) : reply;
    return route.fulfill({ status: value === undefined ? 404 : 200, headers, json: value === undefined ? { error: 'Not mocked' } : value });
  });
  if (role === 'customer') await page.addInitScript(() => localStorage.setItem('freshbite_token_customer', 't'));
  return { sent: (key: string) => calls.filter((c) => c.key === key).map((c) => c.body), routes: all };
}

export async function staffSignIn(page: Page, app: string) {
  await page.goto(`/?app=${app}`);
  await page.getByLabel('Email or phone').fill('staff@example.com');
  await page.getByLabel('Password').fill('placeholder');
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** WCAG 2 A and AA, including colour contrast. */
export async function expectAccessible(page: Page) {
  await page.waitForTimeout(500); // fades must finish, or half-faded text counts as low contrast
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.leaflet-container').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}
