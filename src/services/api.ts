import type { GiftCard } from './account';
import type { DriverJobOffer, Order, OrderStatus, Product, Role } from '../types';

export const API_BASE: string = import.meta.env.VITE_API_BASE || 'http://localhost:5185/api';
export const SOCKET_URL: string = API_BASE.replace(/\/api\/?$/, '');

/** Backend roles. The kitchen app is 'vendor' in the frontend and 'kitchen' on the server. */
export type ServerRole = 'customer' | 'kitchen' | 'driver' | 'admin';
export const toServerRole = (role: Role): ServerRole => (role === 'vendor' ? 'kitchen' : role);

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: ServerRole;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public data?: any) {
    super(message);
  }
}

// Each app (customer, kitchen, driver, admin) keeps its own sign-in, so a chef testing
// the customer app on the same laptop doesn't log the kitchen tablet out.
let tokenScope: ServerRole = 'customer';
const tokenKey = () => `freshbite_token_${tokenScope}`;

export function setTokenScope(role: Role) {
  tokenScope = toServerRole(role);
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(tokenKey());
  } catch {
    return null;
  }
}

function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(tokenKey(), token);
    else localStorage.removeItem(tokenKey());
  } catch {
    // ignore: private mode
  }
}

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();
/** Called when the server rejects our token (expired or revoked). */
export function onUnauthorized(fn: Listener) {
  unauthorizedListeners.add(fn);
  return () => {
    unauthorizedListeners.delete(fn);
  };
}

export async function request<T>(path: string, options: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (options.auth !== false && token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch {
    throw new ApiError("Can't reach FreshBite. Check your connection and try again.", 0);
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && token && options.auth !== false) {
      setToken(null);
      unauthorizedListeners.forEach((fn) => fn());
    }
    throw new ApiError(data?.error || 'Something went wrong. Please try again.', res.status, data);
  }
  return data as T;
}

// ---------------------------------------------------------------------------
// Mapping server shapes onto the app's types
// ---------------------------------------------------------------------------

export function mapProduct(p: any): Product {
  return {
    id: p.id,
    name: p.name,
    description: p.description || '',
    price: Number(p.basePrice ?? p.price ?? 0),
    category: p.category,
    calories: p.calories,
    imageUrl: p.imageUrl,
    rating: Number(p.rating) || 4.8,
    orderCount: Number(p.orderCount) || 0,
    isAvailable: Boolean(p.isAvailable),
    sizes: (p.sizes || []).map((s: any) => ({
      id: s.id,
      name: s.name,
      priceDelta: Number(s.priceModifier ?? s.priceDelta ?? 0)
    })),
    addons: (p.addons || []).map((a: any) => ({ id: a.id, name: a.name, price: Number(a.price) }))
  };
}

const toCoord = (v: any): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const toMs = (v: any): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const n = typeof v === 'number' ? v : new Date(v).getTime();
  return Number.isFinite(n) ? n : undefined;
};

export function mapOrder(o: any): Order {
  const addr = o.deliveryAddress || {};
  const status: OrderStatus = o.status === 'cancelled' ? 'declined' : o.status;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerId: o.customerId,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    deliveryAddress: {
      label: addr.label || 'Dropoff',
      street: addr.street || '',
      landmark: addr.landmark,
      lat: toCoord(addr.lat),
      lng: toCoord(addr.lng)
    },
    items: (o.items || []).map((i: any, idx: number) => ({
      cartItemId: i.cartItemId || `line_${idx}`,
      product: { rating: 0, orderCount: 0, isAvailable: true, sizes: [], addons: [], ...i.product },
      quantity: i.quantity,
      selectedSize: i.selectedSize || { name: 'Regular', priceDelta: 0 },
      selectedAddons: i.selectedAddons || [],
      specialInstructions: i.specialInstructions,
      unitPrice: Number(i.unitPrice) || 0,
      lineTotal: Number(i.lineTotal) || 0
    })),
    itemPrepList: (o.itemPrepList || []).map((p: any, idx: number) => ({ itemIndex: idx, ...p })),
    subtotal: Number(o.subtotal) || 0,
    deliveryFee: Number(o.deliveryFee) || 0,
    discount: Number(o.discount) || 0,
    total: Number(o.total) || 0,
    walletApplied: Number(o.walletApplied) || 0,
    recipient: o.recipient || null,
    business: o.business || null,
    refund: o.refund || null,
    promoCode: o.promoCode,
    specialInstructions: o.specialInstructions || undefined,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status,
    createdAt: toMs(o.createdAt) || Date.now(),
    acceptedAt: toMs(o.acceptedAt),
    readyAt: toMs(o.readyAt),
    pickedUpAt: toMs(o.pickedUpAt),
    deliveredAt: toMs(o.deliveredAt),
    prepSecondsElapsed: Number(o.prepSecondsElapsed) || 0,
    driver: o.driver
      ? {
          id: o.driver.id,
          name: o.driver.name,
          avatarUrl: o.driver.avatarUrl || '',
          phone: o.driver.phone,
          vehicle: o.driver.vehicle,
          vehiclePlate: o.driver.vehiclePlate,
          rating: Number(o.driver.rating) || 5,
          lat: toCoord(o.driver.lat),
          lng: toCoord(o.driver.lng),
          locationUpdatedAt: toMs(o.driver.locationUpdatedAt)
        }
      : undefined
  };
}

export function mapOffer(o: any): DriverJobOffer {
  return {
    id: o.id,
    orderId: o.orderId,
    restaurantName: o.restaurantName,
    restaurantAddress: o.restaurantAddress,
    customerName: o.customerName,
    deliveryAddress: o.deliveryAddress,
    payoutGhs: Number(o.payoutGhs) || 0,
    itemCount: Number(o.itemCount) || 1,
    distanceKm: Number(o.distanceKm) || 0,
    estimatedMinutes: Number(o.estimatedMinutes) || 0,
    expiresInSeconds: Number(o.expiresInSeconds) || 30,
    expiresAt: toMs(o.expiresAt),
    kitchenLat: toCoord(o.kitchenLat),
    kitchenLng: toCoord(o.kitchenLng),
    dropoffLat: toCoord(o.dropoffLat),
    dropoffLng: toCoord(o.dropoffLng)
  };
}

const toServerStatus = (s: OrderStatus) => (s === 'declined' ? 'cancelled' : s);

/** Frontend product form -> server menu item */
function toMenuItem(p: Partial<Product>) {
  return {
    name: p.name,
    category: p.category,
    description: p.description || '',
    basePrice: Number(p.price) || 0,
    calories: p.calories,
    imageUrl: p.imageUrl,
    isAvailable: p.isAvailable !== false,
    sizes: (p.sizes || []).map((s, i) => ({ id: s.id || `s${i + 1}`, name: s.name, priceModifier: s.priceDelta })),
    addons: (p.addons || []).map((a, i) => ({ id: a.id || `a${i + 1}`, name: a.name, price: a.price }))
  };
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export interface StoreConfig {
  kitchenOpen: boolean;
  deliveryFeeGhs: number;
  onlinePayments: boolean;
  paymentsTestMode: boolean;
  promoCodes: string[];
  maxDeliveryKm?: number;
  kitchen?: { name: string; address: string; lat: number; lng: number };
  support?: { whatsapp: string | null; phone: string | null; email: string | null };
  referral?: { friendGhs: number; referrerGhs: number };
}

export interface FleetDriver {
  id: string;
  name: string;
  vehicle: string;
  vehiclePlate: string;
  lat: number | null;
  lng: number | null;
  locationUpdatedAt: number | null;
  activeOrder: { id: string; orderNumber: string; status: string } | null;
}

export interface AdminAnalytics {
  delivered: number;
  cancelled: number;
  revenue: number;
  averageOrder: number;
  averageMinutes: number | null;
  topItems: { name: string; sold: number }[];
  paymentShare: { momo: number; card: number; cash: number };
}

export interface AdminCustomers {
  total: number;
  customers: { id: string; name: string; phone: string; orders: number; spent: number; lastOrderAt: string | null }[];
}

export interface AdminSettings {
  deliveryFeeGhs: number;
  maxDeliveryKm: number;
  payments: 'live' | 'test' | 'mock' | 'off';
  sms: 'on' | 'log' | 'off';
  storage: { ok: boolean; engine: 'postgres' | 'embedded' | null; sizeMb: number; responseMs: number };
  backup: { state: 'off' | 'waiting' | 'ok' | 'failing'; lastGoodAt: string | null; everyHours: number; error: string | null };
}

export interface RiderStatus {
  isOnline: boolean;
  todayEarnings: number;
  owedGhs: number;
  cashHeldGhs: number;
  momoNumber: string;
  licenseNumber: string;
  completedDeliveries: number;
}

export type VerifyOtpResult =
  | { success: true; user: SessionUser; token: string }
  | { success: true; needsProfile: true; verificationToken: string };

const session = (result: { user: SessionUser; token: string }) => {
  setToken(result.token);
  return result;
};

export const api = {
  getToken,

  // --- Store ---
  getConfig: () => request<StoreConfig>('/config', { auth: false }),
  setKitchenOpen: (isOpen: boolean) => request<{ isOpen: boolean }>('/kitchen/status', { method: 'POST', body: { isOpen } }),

  // --- Auth ---
  sendOtp: (phone: string) =>
    request<{ success: boolean; phone: string; devMode?: boolean }>('/auth/send-otp', { method: 'POST', body: { phone }, auth: false }),

  verifyOtp: async (phone: string, code: string): Promise<VerifyOtpResult> => {
    const result = await request<any>('/auth/verify-otp', { method: 'POST', body: { phone, code }, auth: false });
    if (result.token) session(result);
    return result;
  },

  completePhoneSignup: async (data: { verificationToken: string; name: string; email?: string; defaultAddress?: string; referralCode?: string }) =>
    session(
      await request<{ user: SessionUser; token: string; referral?: { applied: boolean; message?: string } }>('/auth/signup/phone', {
        method: 'POST',
        body: data,
        auth: false
      })
    ),

  login: async (identifier: string, password: string) =>
    session(await request<{ user: SessionUser; token: string }>('/auth/login', { method: 'POST', body: { identifier, password }, auth: false })),

  /** Sent as the signed-in customer. The rider account is separate and reviewed before it can sign in. */
  signupDriver: (data: any) => request<{ user: SessionUser }>('/auth/signup/driver', { method: 'POST', body: data }),

  getMe: () => request<any>('/auth/me'),
  updateMe: (data: { name?: string; email?: string; defaultAddress?: string }) => request<any>('/auth/me', { method: 'PATCH', body: data }),

  logout: () => setToken(null),

  // --- Menu ---
  getMenu: async () => (await request<any[]>('/menu', { auth: false })).map(mapProduct),
  addProduct: async (p: Partial<Product>) => (await request<any[]>('/menu', { method: 'POST', body: toMenuItem(p) })).map(mapProduct),
  editProduct: async (id: string, p: Partial<Product>) =>
    (await request<any[]>(`/menu/${encodeURIComponent(id)}`, { method: 'PUT', body: toMenuItem(p) })).map(mapProduct),
  deleteProduct: async (id: string) => (await request<any[]>(`/menu/${encodeURIComponent(id)}`, { method: 'DELETE' })).map(mapProduct),
  toggleProduct: async (id: string) =>
    (await request<any[]>(`/menu/${encodeURIComponent(id)}/toggle`, { method: 'POST' })).map(mapProduct),

  // --- Orders ---
  getOrders: async () => (await request<any[]>('/orders')).map(mapOrder),
  getOrder: async (id: string) => mapOrder(await request<any>(`/orders/${encodeURIComponent(id)}`)),
  createOrder: async (data: {
    items: { productId: string; sizeId?: string; addonIds: string[]; quantity: number; specialInstructions?: string }[];
    paymentMethod: 'momo' | 'card' | 'cash';
    promoCode?: string;
    deliveryAddress: { street: string; city?: string; landmark?: string; lat?: number; lng?: number };
    specialInstructions?: string;
    useWalletCredit?: boolean;
    billToBusiness?: boolean;
    recipient?: { name: string; phone: string };
    clientRequestId?: string;
    groupCartId?: string;
  }) => mapOrder(await request<any>('/orders', { method: 'POST', body: data })),
  cancelOrder: async (id: string) => mapOrder(await request<any>(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' })),
  updateOrderStatus: async (orderId: string, status: OrderStatus) =>
    mapOrder(await request<any>(`/orders/${encodeURIComponent(orderId)}/status`, { method: 'PATCH', body: { status: toServerStatus(status) } })),
  togglePrepItem: async (orderId: string, itemIndex: number) =>
    mapOrder(await request<any>(`/orders/${encodeURIComponent(orderId)}/prep-checklist`, { method: 'POST', body: { itemIndex } })),

  // --- Drivers ---
  getMyOffers: async () => (await request<any[]>('/drivers/me/offers')).map(mapOffer),
  getDriverStatus: () => request<RiderStatus>('/drivers/me/status'),
  setPayoutNumber: (momoNumber: string) => request<{ momoNumber: string }>('/drivers/me/payout-number', { method: 'PUT', body: { momoNumber } }),
  setDriverOnline: (isOnline: boolean) => request<{ isOnline: boolean }>('/drivers/online', { method: 'POST', body: { isOnline } }),
  acceptOffer: async (offerId: string) => mapOrder(await request<any>('/drivers/offers/accept', { method: 'POST', body: { offerId } })),
  declineOffer: (offerId: string) => request<{ success: boolean }>('/drivers/offers/decline', { method: 'POST', body: { offerId } }),
  sendLocation: (lat: number, lng: number) => request<{ success: boolean }>('/drivers/location', { method: 'POST', body: { lat, lng } }),

  rateCustomer: (orderId: string, stars: number) =>
    request<{ success: boolean }>(`/orders/${encodeURIComponent(orderId)}/rate-customer`, { method: 'POST', body: { stars } }),

  // --- Payments ---
  initializePayment: (orderId: string, callbackUrl: string) =>
    request<{ authorizationUrl: string; reference: string }>('/payments/initialize', { method: 'POST', body: { orderId, callbackUrl } }),
  verifyPayment: async (reference: string) => {
    const r = await request<any>(`/payments/verify/${encodeURIComponent(reference)}`);
    return { verified: Boolean(r.verified), status: String(r.status), order: r.order ? mapOrder(r.order) : null, giftCard: (r.giftCard || null) as GiftCard | null };
  },

  // --- Privacy (Ghana Data Protection Act 843) ---
  getMyData: () => request<any>('/privacy/my-data'),
  deleteMyAccount: () => request<any>('/privacy/delete-account', { method: 'POST', body: { confirmation: 'DELETE MY ACCOUNT' } }),

  // --- Admin ---
  getAnalytics: () => request<AdminAnalytics>('/admin/analytics'),
  getCustomers: (q: string) => request<AdminCustomers>(`/admin/customers?q=${encodeURIComponent(q)}`),
  getSettings: () => request<AdminSettings>('/admin/settings'),
  saveSettings: (s: { deliveryFeeGhs: number }) => request<AdminSettings>('/admin/settings', { method: 'PUT', body: s }),
  exportAll: () => request<unknown>('/admin/export'),
  unassignRider: async (id: string) => mapOrder(await request<any>(`/orders/${encodeURIComponent(id)}/unassign`, { method: 'POST' })),
  refundOrder: async (id: string, manual: boolean) =>
    mapOrder(await request<any>(`/orders/${encodeURIComponent(id)}/refund`, { method: 'POST', body: { manual } })),
  getFleet: () => request<{ kitchen: { name: string; address: string; lat: number; lng: number }; drivers: FleetDriver[] }>('/admin/fleet'),
  getAdminOverview: () =>
    request<{ totalOrders: number; totalRevenue: number; activeOrders: number; onlineDrivers: number }>('/admin/overview')
};
