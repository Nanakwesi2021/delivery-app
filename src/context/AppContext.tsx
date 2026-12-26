import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  Product,
  SelectedCartItem,
  Order,
  OrderStatus,
  Role,
  DriverJobOffer,
  OrderItemPrepStatus,
  CustomerProfile,
  ChefProfile,
  DriverProfile,
  AdminProfile
} from '../types';
import { MOCK_PRODUCTS, PROMO_CODES } from '../data/mockData';
import { IS_DEMO, IS_LIVE } from '../config/mode';
import {
  api,
  ApiError,
  mapOffer,
  mapOrder,
  mapProduct,
  onUnauthorized,
  setTokenScope,
  toServerRole,
  getToken,
  SessionUser,
  StoreConfig
} from '../services/api';
import { isGroupLine } from '../utils/cart';
import { connectRealtime } from '../services/realtime';
import { accountApi, AccountOverview, captureGroupCode, captureInviteCode, InboxItem, markDemoGroupOrdered, Preferences, spendDemoWallet } from '../services/account';

// An invite link (?ref=CODE) is remembered until sign-up.
captureInviteCode();
captureGroupCode();

export interface OrderFor {
  /** Shown at checkout, e.g. "Auntie Akos" or "🏢 Office lunch". */
  label: string;
  recipient?: { name: string; phone: string };
  place?: { address: string; lat?: number; lng?: number };
  note?: string;
}

/** A group checkout this person is choosing dishes for, or (as host) paying for. */
export interface GroupTask {
  id: string;
  name: string;
  /** adding: dishes in the bag go to the group. paying: the bag holds everyone's picks. */
  step: 'adding' | 'paying';
}

const PREF_KEYS: (keyof Preferences)[] = [
  'dietaryNotes',
  'cutleryPreference',
  'favoritePayment',
  'marketingOptIn',
  'orderUpdates',
  'simpleMode',
  'privacyCheckupAt',
  'avatar',
  'favorites'
];

/** The most of one dish the server takes in an order. */
const MAX_PER_LINE = 50;

/** The account preferences inside a profile change. */
function prefsIn(data: Partial<CustomerProfile>): Partial<Preferences> {
  return Object.fromEntries(PREF_KEYS.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
}

/** Rebuild saved basket lines from today's menu; drop what is no longer sold. */
function refreshCart(cart: SelectedCartItem[], menu: Product[]): SelectedCartItem[] {
  return cart.flatMap((line) => {
    const product = menu.find((p) => p.id === line.product.id && p.isAvailable);
    if (!product) return [];
    const size = product.sizes.find((s) => s.name === line.selectedSize.name) || (product.sizes.length ? null : line.selectedSize);
    const addons = line.selectedAddons.map((a) => product.addons.find((x) => x.id === a.id));
    if (!size || addons.some((a) => !a)) return [];
    const selectedAddons = addons as Product['addons'];
    const unitPrice = product.price + size.priceDelta + selectedAddons.reduce((s, a) => s + a.price, 0);
    return [{ ...line, product, selectedSize: size, selectedAddons, unitPrice, lineTotal: unitPrice * line.quantity }];
  });
}

/** Blank profile for live mode until the signed-in customer's details load. */
const EMPTY_CUSTOMER_PROFILE: CustomerProfile = {
  id: '',
  name: '',
  phone: '',
  email: '',
  isPhoneVerified: false,
  defaultAddress: '',
  savedAddresses: [],
  favoritePayment: 'momo',
  cutleryPreference: false,
  dietaryNotes: ''
};

const LIVE_PROFILE_KEY = 'freshbite_live_customer_prefs';
const CART_KEY = 'freshbite_live_cart';
const GROUP_TASK_KEY = 'freshbite_group_task';
const newCheckoutId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
const EN_ROUTE_KEY = 'freshbite_en_route_orders';

export type AuthStatus = 'checking' | 'signedOut' | 'signedIn';
export type LoadStatus = 'loading' | 'ready' | 'error';

const BROADCAST_CHANNEL_NAME = 'freshbite_realtime_channel';
const STORAGE_KEY_ORDERS = 'freshbite_orders_state';
const STORAGE_KEY_PRODUCTS = 'freshbite_products_state';
const STORAGE_KEY_OFFERS = 'freshbite_driver_offers_state';
const STORAGE_KEY_CUSTOMER_PROFILE = 'freshbite_customer_profile';
const STORAGE_KEY_CHEF_PROFILE = 'freshbite_chef_profile';
const STORAGE_KEY_DRIVER_PROFILE = 'freshbite_driver_profile';
const STORAGE_KEY_ADMIN_PROFILE = 'freshbite_admin_profile';

const DEFAULT_CUSTOMER_PROFILE: CustomerProfile = {
  id: 'usr-ama-01',
  name: 'Ama Serwaa',
  phone: '024 123 4567',
  email: 'ama.serwaa@freshbite.gh',
  isPhoneVerified: true,
  defaultAddress: 'House 14, Oxford Street, Osu, Accra',
  savedAddresses: [
    {
      id: 'addr-1',
      label: 'Home',
      address: 'House 14, Oxford Street, Osu, Accra',
      isDefault: true
    },
    {
      id: 'addr-2',
      label: 'Work / Office',
      address: 'Stanbic Heights, Airport City, Accra',
      isDefault: false
    }
  ],
  favoritePayment: 'momo',
  cutleryPreference: false,
  dietaryNotes: 'No extreme chilli pepper'
};

const DEFAULT_CHEF_PROFILE: ChefProfile = {
  id: 'chef-kwaku-01',
  name: 'Chef Kwaku',
  title: 'Head Executive Chef',
  branch: 'Osu Ghost Kitchen Hub #1',
  phone: '+233 20 444 8812',
  avatarUrl: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=200&q=80',
  shiftHours: '10:00 AM - 10:00 PM (GMT)',
  station: 'Grill & Assembly Station A',
  soundAlertsEnabled: true,
  autoPrintTickets: true,
  targetPrepTimeMinutes: 15,
  ordersCookedToday: 34
};

const DEFAULT_DRIVER_PROFILE: DriverProfile = {
  id: 'drv-kwame',
  name: 'Kwame Mensah',
  phone: '+233 50 987 6543',
  momoPayoutPhone: '050 987 6543',
  momoNetwork: 'MTN MoMo',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  rating: 4.95,
  totalDeliveries: 1240,
  vehicleType: 'Honda Ace 125 Motorbike',
  vehiclePlate: 'GE-4921-23',
  driverLicenseNumber: 'DVLA-GH-849201',
  isLicenseVerified: true,
  todayEarnings: 184.50,
  tier: 'Gold Tier',
  emergencyContact: '+233 24 000 1122 (Sister)'
};

const DEFAULT_ADMIN_PROFILE: AdminProfile = {
  id: 'adm-barnabas-01',
  name: 'Barnabas Eshun',
  email: 'barnabas@freshbite.gh',
  roleTitle: 'Platform Owner & Operations Director',
  phone: '+233 24 555 0192',
  organization: 'FreshBite Foods Ltd (Ghana)',
  currency: 'GHS',
  baseDeliveryFeeGhs: 10.0,
  perKmRateGhs: 2.5,
  paystackGatewayLive: true,
  smsGatewayLive: true
};

const DEFAULT_INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-initial-01',
    orderNumber: 'FB-2851',
    customerId: 'usr-ama-01',
    customerName: 'Ama Serwaa',
    customerPhone: '+233 24 123 4567',
    deliveryAddress: {
      label: 'Home',
      street: '14 Oxford Street, Osu, Accra',
      landmark: 'Opposite Danquah Circle',
      lat: 5.556,
      lng: -0.182
    },
    items: [
      {
        cartItemId: 'init-1',
        product: MOCK_PRODUCTS[0],
        quantity: 1,
        selectedSize: { name: 'Regular', priceDelta: 0 },
        selectedAddons: [{ id: 'add-1', name: 'Extra Cheese', price: 5.0 }],
        specialInstructions: 'Please cut burger in half',
        unitPrice: 50.0,
        lineTotal: 50.0
      },
      {
        cartItemId: 'init-2',
        product: MOCK_PRODUCTS[4],
        quantity: 1,
        selectedSize: { name: 'Regular', priceDelta: 0 },
        selectedAddons: [],
        unitPrice: 25.0,
        lineTotal: 25.0
      }
    ],
    itemPrepList: [
      {
        itemIndex: 0,
        name: 'Truffle Smash Burger',
        quantity: 1,
        size: 'Regular',
        addons: ['Extra Cheese'],
        isCompleted: true
      },
      {
        itemIndex: 1,
        name: 'Truffle Parmesan Loaded Fries',
        quantity: 1,
        size: 'Regular',
        addons: [],
        isCompleted: false
      }
    ],
    subtotal: 75.0,
    deliveryFee: 10.0,
    discount: 0,
    total: 85.0,
    specialInstructions: 'Ring gate bell twice',
    paymentMethod: 'momo',
    paymentStatus: 'paid',
    status: 'preparing',
    createdAt: Date.now() - 320000,
    acceptedAt: Date.now() - 240000,
    prepSecondsElapsed: 240,
    driver: {
      id: 'drv-kwame',
      name: 'Kwame Mensah',
      avatarUrl:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      phone: '+233 50 987 6543',
      vehicle: 'Honda Ace 125 Motorbike',
      vehiclePlate: 'GE-4921-23',
      rating: 4.95
    }
  }
];

interface AppContextType {
  role: Role;
  setRole: (role: Role) => void;
  // Profiles
  customerProfile: CustomerProfile;
  updateCustomerProfile: (data: Partial<CustomerProfile>) => void;
  chefProfile: ChefProfile;
  updateChefProfile: (data: Partial<ChefProfile>) => void;
  driverProfile: DriverProfile;
  updateDriverProfile: (data: Partial<DriverProfile>) => void;
  adminProfile: AdminProfile;
  updateAdminProfile: (data: Partial<AdminProfile>) => void;
  // Backwards compatibility alias
  user: CustomerProfile;
  setUser: React.Dispatch<React.SetStateAction<CustomerProfile>>;
  isOnboarded: boolean;
  setIsOnboarded: (onboarded: boolean) => void;
  // Products
  products: Product[];
  toggleProductAvailability: (productId: string) => void;
  addProduct: (product: Omit<Product, 'id' | 'rating' | 'orderCount'>) => void;
  editProduct: (productId: string, updated: Partial<Product>) => void;
  deleteProduct: (productId: string) => void;
  // Customer Cart
  cart: SelectedCartItem[];
  addToCart: (item: SelectedCartItem) => void;
  addLinesToCart: (lines: SelectedCartItem[]) => void;
  groupTask: GroupTask | null;
  setGroupTask: (t: GroupTask | null) => void;
  removeFromCart: (cartItemId: string) => void;
  updateCartQuantity: (cartItemId: string, delta: number) => void;
  clearCart: () => void;
  appliedPromo: string;
  applyPromoCode: (code: string) => { success: boolean; message: string };
  removePromoCode: () => void;
  promoDiscount: number;
  cartSubtotal: number;
  cartCount: number;
  deliveryFee: number;
  grandTotal: number;
  // Orders & State Machine
  orders: Order[];
  activeOrder: Order | null;
  setActiveOrder: (order: Order | null) => void;
  placeOrder: (details: {
    paymentMethod: 'momo' | 'card' | 'cash';
    deliveryStreet: string;
    landmark?: string;
    specialInstructions?: string;
    useWalletCredit?: boolean;
    billToBusiness?: boolean;
    recipient?: { name: string; phone: string };
    /** Drop-off pin; defaults to the customer's saved pin. */
    location?: { lat: number; lng: number };
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  toggleItemPrepChecklist: (orderId: string, itemIndex: number) => void;
  // Kitchen State
  isKitchenOnline: boolean;
  setIsKitchenOnline: (online: boolean) => void;
  kitchenNewOrderAlert: boolean;
  dismissKitchenAlert: () => void;
  // Driver State
  isDriverOnline: boolean;
  /** Live mode: this rider's latest GPS fix. */
  driverPosition: { lat: number; lng: number; accuracy?: number } | null;
  driverGpsError: string | null;
  setIsDriverOnline: (online: boolean) => void;
  driverOffers: DriverJobOffer[];
  acceptDriverJobOffer: (offerId: string) => void;
  declineDriverJobOffer: (offerId: string) => void;
  simulateIncomingOffer?: () => void;
  driverActiveDelivery: Order | null;
  completeDriverDelivery: (orderId: string) => void;
  // Device Frame View
  isDeviceFrame: boolean;
  setIsDeviceFrame: (frame: boolean) => void;
  // Live backend
  isDemo: boolean;
  authStatus: AuthStatus;
  session: SessionUser | null;
  completeSignIn: (result: { user: SessionUser; token: string }) => Promise<void>;
  signOut: () => void;
  /** Show the server's newest copy of an order. */
  applyOrder: (order: Order) => void;
  refreshRider: () => void;
  signInPrompt: boolean;
  requestSignIn: () => void;
  closeSignIn: () => void;
  menuStatus: LoadStatus;
  reloadMenu: () => void;
  storeConfig: StoreConfig | null;
  upsertOrder: (order: Order) => void;
  refreshOrders: () => Promise<void>;
  cancelOrder: (orderId: string) => Promise<void>;
  /** Who the next order is for (chosen from People or Saved groups). */
  orderFor: OrderFor | null;
  setOrderFor: (v: OrderFor | null) => void;
  /** Profile tab data: wallet balance, referral, business, counts. */
  account: AccountOverview | null;
  refreshAccount: () => Promise<void>;
  inboxUnread: number;
  setInboxUnread: (n: number) => void;
  notice: { text: string; tone: 'error' | 'info' } | null;
  showNotice: (text: string, tone?: 'error' | 'info') => void;
  clearNotice: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const getRoleFromPath = (): Role => {
    const pathname = window.location.pathname.toLowerCase();
    const search = new URLSearchParams(window.location.search);
    const paramRole = search.get('app') || search.get('role');

    if (paramRole === 'kitchen' || paramRole === 'vendor' || pathname.includes('kitchen') || pathname.includes('vendor')) {
      return 'vendor';
    }
    if (paramRole === 'driver' || pathname.includes('driver')) {
      return 'driver';
    }
    if (paramRole === 'admin' || pathname.includes('admin')) {
      return 'admin';
    }
    return 'customer';
  };

  const [role, setRoleState] = useState<Role>(getRoleFromPath);
  // Each app keeps its own sign-in (see services/api.ts).
  setTokenScope(role);

  const setRole = (newRole: Role) => {
    setRoleState(newRole);
    const url = new URL(window.location.href);
    url.searchParams.set('app', newRole);
    window.history.pushState({}, '', url.toString());
  };

  const [isDeviceFrame, setIsDeviceFrameState] = useState<boolean>(() => {
    const param = new URLSearchParams(window.location.search).get('frame');
    if (param === '0' || param === 'false') return false;
    if (param === '1' || param === 'true') return true;
    try {
      return localStorage.getItem('freshbite_device_frame') !== 'off';
    } catch {
      return true;
    }
  });

  const setIsDeviceFrame = (frame: boolean) => {
    setIsDeviceFrameState(frame);
    try {
      localStorage.setItem('freshbite_device_frame', frame ? 'on' : 'off');
    } catch {
      /* storage unavailable (private mode) */
    }
  };

  // 1. Customer Profile
  const [customerProfile, setCustomerProfileState] = useState<CustomerProfile>(() => {
    if (IS_LIVE) {
      // Only on-device preferences are kept locally; identity comes from the server.
      try {
        const prefs = JSON.parse(localStorage.getItem(LIVE_PROFILE_KEY) || '{}');
        return { ...EMPTY_CUSTOMER_PROFILE, ...prefs, id: '', name: '', phone: '', email: '' };
      } catch {
        return EMPTY_CUSTOMER_PROFILE;
      }
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CUSTOMER_PROFILE);
      return saved ? JSON.parse(saved) : DEFAULT_CUSTOMER_PROFILE;
    } catch {
      return DEFAULT_CUSTOMER_PROFILE;
    }
  });

  // 2. Chef Profile
  const [chefProfile, setChefProfileState] = useState<ChefProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CHEF_PROFILE);
      return saved ? JSON.parse(saved) : DEFAULT_CHEF_PROFILE;
    } catch {
      return DEFAULT_CHEF_PROFILE;
    }
  });

  // 3. Driver Profile
  const [driverProfile, setDriverProfileState] = useState<DriverProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DRIVER_PROFILE);
      return saved ? JSON.parse(saved) : DEFAULT_DRIVER_PROFILE;
    } catch {
      return DEFAULT_DRIVER_PROFILE;
    }
  });

  // 4. Admin Profile
  const [adminProfile, setAdminProfileState] = useState<AdminProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ADMIN_PROFILE);
      return saved ? JSON.parse(saved) : DEFAULT_ADMIN_PROFILE;
    } catch {
      return DEFAULT_ADMIN_PROFILE;
    }
  });

  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const broadcastSync = (type: string, payload: any) => {
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({ type, payload });
      } catch (err) {
        console.error('BroadcastChannel postMessage failed:', err);
      }
    }
  };

  const updateCustomerProfile = (data: Partial<CustomerProfile>) => {
    if (IS_LIVE) {
      setCustomerProfileState((prev) => {
        const updated = { ...prev, ...data };
        try {
          // Keep only on-device preferences locally.
          const { id: _i, name: _n, phone: _p, email: _e, ...prefs } = updated;
          localStorage.setItem(LIVE_PROFILE_KEY, JSON.stringify(prefs));
        } catch {}
        return updated;
      });
      if (session?.role !== 'customer') return;
      const serverFields: { name?: string; email?: string } = {};
      if (data.name !== undefined) serverFields.name = data.name;
      if (data.email !== undefined) serverFields.email = data.email;
      if (Object.keys(serverFields).length) api.updateMe(serverFields).catch(reportError);

      const prefs = prefsIn(data);
      if (Object.keys(prefs).length) accountApi.updatePreferences(prefs).catch(reportError);

      if (data.savedAddresses !== undefined || data.defaultAddress !== undefined || data.defaultLocation !== undefined) {
        const merged = { ...customerProfile, ...data };
        accountApi
          .savePlaces(
            merged.savedAddresses.map(({ id, label, address, lat, lng }) => ({ id, label, address, lat, lng })),
            merged.defaultAddress || '',
            merged.defaultLocation ?? null
          )
          .catch(reportError);
      }
      return;
    }
    // The demo's account store is read back on every refresh, so it has to know too.
    const demoPrefs = prefsIn(data);
    if (Object.keys(demoPrefs).length) accountApi.updatePreferences(demoPrefs).catch(() => undefined);
    setCustomerProfileState((prev) => {
      const updated = { ...prev, ...data };
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOMER_PROFILE, JSON.stringify(updated));
      } catch {}
      broadcastSync('SYNC_CUSTOMER_PROFILE', updated);
      return updated;
    });
  };

  const updateChefProfile = (data: Partial<ChefProfile>) => {
    setChefProfileState((prev) => {
      const updated = { ...prev, ...data };
      try {
        localStorage.setItem(STORAGE_KEY_CHEF_PROFILE, JSON.stringify(updated));
      } catch {}
      broadcastSync('SYNC_CHEF_PROFILE', updated);
      return updated;
    });
  };

  const updateDriverProfile = (data: Partial<DriverProfile>) => {
    setDriverProfileState((prev) => {
      const updated = { ...prev, ...data };
      try {
        localStorage.setItem(STORAGE_KEY_DRIVER_PROFILE, JSON.stringify(updated));
      } catch {}
      broadcastSync('SYNC_DRIVER_PROFILE', updated);
      return updated;
    });
  };

  const updateAdminProfile = (data: Partial<AdminProfile>) => {
    setAdminProfileState((prev) => {
      const updated = { ...prev, ...data };
      try {
        localStorage.setItem(STORAGE_KEY_ADMIN_PROFILE, JSON.stringify(updated));
      } catch {}
      broadcastSync('SYNC_ADMIN_PROFILE', updated);
      return updated;
    });
  };

  // Products state
  const [products, setProducts] = useState<Product[]>(() => {
    if (IS_LIVE) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PRODUCTS);
      return saved ? JSON.parse(saved) : MOCK_PRODUCTS;
    } catch {
      return MOCK_PRODUCTS;
    }
  });

  // Orders state
  const [orders, setOrders] = useState<Order[]>(() => {
    if (IS_LIVE) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ORDERS);
      return saved ? JSON.parse(saved) : DEFAULT_INITIAL_ORDERS;
    } catch {
      return DEFAULT_INITIAL_ORDERS;
    }
  });

  // Driver offers
  const [driverOffers, setDriverOffers] = useState<DriverJobOffer[]>(() => {
    if (IS_LIVE) return [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY_OFFERS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Online statuses
  const [isKitchenOnline, setIsKitchenOnlineState] = useState<boolean>(true);
  const [isDriverOnline, setIsDriverOnlineState] = useState<boolean>(true);
  const [kitchenNewOrderAlert, setKitchenNewOrderAlert] = useState<boolean>(false);
  const [isOnboarded, setIsOnboarded] = useState<boolean>(true);

  const [cart, setCart] = useState<SelectedCartItem[]>(() => {
    if (IS_DEMO) return [];
    try {
      return JSON.parse(sessionStorage.getItem(CART_KEY) || '[]');
    } catch {
      return [];
    }
  });
  // A refresh, or a trip to the payment page, should not empty the basket.
  useEffect(() => {
    if (IS_DEMO) return;
    try {
      sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);
  const [savedGroupTask, setGroupTask] = useState<GroupTask | null>(() => {
    if (IS_DEMO) return null;
    try {
      return JSON.parse(sessionStorage.getItem(GROUP_TASK_KEY) || 'null');
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (IS_DEMO) return;
    try {
      sessionStorage.setItem(GROUP_TASK_KEY, JSON.stringify(savedGroupTask));
    } catch {}
  }, [savedGroupTask]);
  // Once the group's dishes are taken out of the bag, the next order is not the group's.
  const groupTask = savedGroupTask?.step === 'paying' && !cart.some(isGroupLine) ? null : savedGroupTask;
  // Same id until an order goes through, so a retry on a bad connection cannot order twice.
  const checkoutId = useRef(newCheckoutId());
  const [appliedPromo, setAppliedPromo] = useState<string>('');
  const [promoValue, setPromoDiscount] = useState<number>(0);
  const [activeOrder, setActiveOrderState] = useState<Order | null>(IS_LIVE ? null : orders[0] || null);
  const activeOrderIdRef = useRef<string | null>(activeOrder?.id ?? null);
  const setActiveOrder = useCallback((order: Order | null) => {
    activeOrderIdRef.current = order?.id ?? null;
    setActiveOrderState(order);
  }, []);

  // ------------------------------------------------------------------
  // LIVE MODE: session, data loading and realtime
  // ------------------------------------------------------------------
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() => (IS_LIVE && getToken() ? 'checking' : IS_LIVE ? 'signedOut' : 'signedIn'));
  const [session, setSession] = useState<SessionUser | null>(null);
  const [signInPrompt, setSignInPrompt] = useState(false);
  const [menuStatus, setMenuStatus] = useState<LoadStatus>(IS_LIVE ? 'loading' : 'ready');
  const [storeConfig, setStoreConfig] = useState<StoreConfig | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);
  const enRouteRef = useRef<Set<string>>(
    new Set((() => {
      try {
        return JSON.parse(sessionStorage.getItem(EN_ROUTE_KEY) || '[]') as string[];
      } catch {
        return [];
      }
    })())
  );

  const showNotice = useCallback((text: string, tone: 'error' | 'info' = 'error') => setNotice({ text, tone }), []);
  const clearNotice = useCallback(() => setNotice(null), []);
  const reportError = useCallback(
    (err: unknown) => showNotice(err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong.'),
    [showNotice]
  );

  /** Drivers mark "on my way" locally; the server only knows picked_up. */
  const withLocalStatus = (o: Order): Order =>
    o.status === 'picked_up' && enRouteRef.current.has(o.id) ? { ...o, status: 'en_route' } : o;

  const upsertOrder = useCallback((incoming: Order) => {
    const order = withLocalStatus(incoming);
    setOrders((prev) => {
      const idx = prev.findIndex((o) => o.id === order.id);
      if (idx === -1) return [order, ...prev];
      const next = prev.slice();
      next[idx] = order;
      return next;
    });
    if (activeOrderIdRef.current === order.id) setActiveOrderState(order);
  }, []);

  const replaceOrders = useCallback((list: Order[]) => {
    const mapped = list.map(withLocalStatus);
    setOrders(mapped);
    const currentId = activeOrderIdRef.current;
    if (currentId) {
      const found = mapped.find((o) => o.id === currentId);
      if (found) setActiveOrderState(found);
    } else {
      const inFlight = mapped.find((o) => !['delivered', 'declined'].includes(o.status));
      if (inFlight) setActiveOrder(inFlight);
    }
  }, [setActiveOrder]);

  const refreshOrders = useCallback(async () => {
    if (!IS_LIVE || !getToken()) return;
    try {
      replaceOrders(await api.getOrders());
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) reportError(err);
    }
  }, [replaceOrders, reportError]);

  const reloadMenu = useCallback(() => {
    if (!IS_LIVE) return;
    setMenuStatus('loading');
    Promise.all([api.getMenu(), api.getConfig()])
      .then(([menu, config]) => {
        setProducts(menu);
        // Prices and stock may have changed since the basket was filled.
        setCart((prev) => refreshCart(prev, menu));
        setStoreConfig(config);
        setIsKitchenOnlineState(config.kitchenOpen);
        setMenuStatus('ready');
      })
      .catch(() => setMenuStatus('error'));
  }, []);

  const refreshRider = useCallback(() => {
    if (!IS_LIVE) return;
    api
      .getDriverStatus()
      .then((s) =>
        setDriverProfileState((prev) => ({
          ...prev,
          todayEarnings: s.todayEarnings,
          owedGhs: s.owedGhs,
          cashHeldGhs: s.cashHeldGhs,
          totalDeliveries: s.completedDeliveries,
          momoPayoutPhone: s.momoNumber,
          driverLicenseNumber: s.licenseNumber
        }))
      )
      .catch(() => undefined);
  }, []);

  const applySession = useCallback((user: SessionUser, profile?: any) => {
    setSession(user);
    setAuthStatus('signedIn');
    if (user.role === 'customer') {
      setCustomerProfileState((prev) => ({
        ...prev,
        id: user.id,
        name: profile?.name ?? user.name,
        phone: profile?.phone ?? user.phone,
        email: profile?.email ?? '',
        isPhoneVerified: true,
        defaultAddress: profile?.profile?.default_address || prev.defaultAddress || ''
      }));
    } else if (user.role === 'kitchen') {
      setChefProfileState((prev) => ({ ...prev, id: user.id, name: user.name, phone: user.phone }));
    } else if (user.role === 'driver') {
      setDriverProfileState((prev) => ({
        ...prev,
        id: user.id,
        name: user.name,
        phone: user.phone,
        vehicleType: profile?.profile?.vehicle_type || prev.vehicleType,
        vehiclePlate: profile?.profile?.vehicle_plate || prev.vehiclePlate,
        avatarUrl: profile?.avatar_url || '',
        momoPayoutPhone: '',
        driverLicenseNumber: '',
        totalDeliveries: Number(profile?.profile?.completed_deliveries) || 0,
        todayEarnings: 0
      }));
      refreshRider();
      setIsDriverOnlineState(Boolean(profile?.profile?.is_online));
    } else if (user.role === 'admin') {
      setAdminProfileState((prev) => ({ ...prev, id: user.id, name: user.name, email: user.email, phone: user.phone }));
    }
  }, []);

  const [orderFor, setOrderFor] = useState<OrderFor | null>(null);
  const [account, setAccount] = useState<AccountOverview | null>(null);
  const [inboxUnread, setInboxUnread] = useState(0);

  const refreshAccount = useCallback(async () => {
    try {
      const overview = await accountApi.overview();
      setAccount(overview);
      setInboxUnread(overview.unreadCount);
      setCustomerProfileState((prev) => {
        const next: CustomerProfile = {
          ...prev,
          ...overview.preferences,
          // Live: the server's saved places win; demo keeps its own list.
          ...(IS_LIVE
            ? {
                savedAddresses: overview.savedPlaces.map((p) => ({ ...p, isDefault: p.address === overview.defaultAddress })),
                defaultAddress: overview.defaultAddress || prev.defaultAddress,
                defaultLocation: overview.defaultLocation ?? prev.defaultLocation ?? null
              }
            : {})
        };
        if (IS_LIVE) {
          try {
            const { id: _i, name: _n, phone: _p, email: _e, ...prefs } = next;
            localStorage.setItem(LIVE_PROFILE_KEY, JSON.stringify(prefs));
          } catch {}
          // A pin set on this device before the account kept pins: copy it up once.
          if (!overview.defaultLocation && next.defaultLocation && next.defaultAddress) {
            accountApi
              .savePlaces(
                next.savedAddresses.map(({ id, label, address, lat, lng }) => ({ id, label, address, lat, lng })),
                next.defaultAddress,
                next.defaultLocation
              )
              .catch(() => {});
          }
        }
        return next;
      });
    } catch {
      /* Profile tab shows its own error state. */
    }
  }, []);

  /** Leave nothing of this person on a shared phone: addresses, allergies, notes. */
  const forgetCustomer = () => {
    setCustomerProfileState(EMPTY_CUSTOMER_PROFILE);
    try {
      localStorage.removeItem(LIVE_PROFILE_KEY);
    } catch {}
  };

  const clearCart = () => {
    setCart([]);
    setAppliedPromo('');
    setPromoDiscount(0);
  };

  const signOut = useCallback(() => {
    // Sent with the token before it is dropped.
    if (IS_LIVE && session?.role === 'driver') api.setDriverOnline(false).catch(() => undefined);
    api.logout();
    clearCart();
    setGroupTask(null);
    setAccount(null);
    setInboxUnread(0);
    setSession(null);
    setAuthStatus(IS_LIVE ? 'signedOut' : 'signedIn');
    if (IS_LIVE) {
      setOrders([]);
      setDriverOffers([]);
      setActiveOrder(null);
      forgetCustomer();
    }
  }, [setActiveOrder, session]);

  const completeSignIn = useCallback(async (result: { user: SessionUser; token: string }) => {
    let profile: any = null;
    try {
      profile = await api.getMe();
    } catch {
      profile = null;
    }
    applySession(result.user, profile);
    setSignInPrompt(false);
  }, [applySession]);

  // Restore a saved session and load the menu.
  useEffect(() => {
    if (!IS_LIVE) return;
    reloadMenu();
    const unsubscribe = onUnauthorized(() => {
      setSession(null);
      setAuthStatus('signedOut');
      setOrders([]);
      setActiveOrder(null);
      setAccount(null);
      setGroupTask(null);
      setAppliedPromo('');
      setPromoDiscount(0);
      forgetCustomer();
      showNotice('Your session ended. Please sign in again.', 'info');
    });
    if (!getToken()) return unsubscribe;
    api
      .getMe()
      .then((me) => applySession({ id: me.id, name: me.name, email: me.email, phone: me.phone, role: me.role }, me))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setAuthStatus('signedOut');
        } else {
          // Offline or server down: keep the token and try again later.
          setAuthStatus('signedOut');
          reportError(err);
        }
      });
    return unsubscribe;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load role data and subscribe to realtime events once signed in.
  useEffect(() => {
    if (!IS_LIVE || !session) return;
    const token = getToken();
    if (!token) return;

    refreshOrders();
    if (session.role === 'driver') {
      api.getMyOffers().then(setDriverOffers).catch(() => undefined);
    }

    let socket: Awaited<ReturnType<typeof connectRealtime>> | null = null;
    let disposed = false;
    connectRealtime(token).then((s) => {
      if (disposed) {
        s.disconnect();
        return;
      }
      socket = s;
      socket.on('connect', () => {
        // Catch up on anything missed while disconnected.
        refreshOrders();
        if (session.role === 'driver') refreshRider();
      });
      socket.on('disconnect', (reason: string) => {
        // The server closed this session on purpose, e.g. the account was suspended. If it is
        // still valid, reconnect; if not, the 401 signs this device out.
        if (reason === 'io server disconnect') api.getMe().then(() => s.connect()).catch(() => undefined);
      });
      socket.on('ORDER_UPDATED', (raw: any) => {
        const order = mapOrder(raw);
        upsertOrder(order);
        if (session.role === 'driver' && order.driver?.id === session.id) {
          setDriverOffers((prev) => prev.filter((o) => o.orderId !== order.id));
          if (order.status === 'delivered') refreshRider();
        }
      });
      socket.on('ORDER_REMOVED', ({ orderId }: { orderId: string }) => {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
        showNotice('Operations gave this delivery to another rider.', 'info');
      });
      socket.on('CONFIG_CHANGED', () => {
        api.getConfig().then(setStoreConfig).catch(() => undefined);
      });
      socket.on('NOTIFICATION', (n: InboxItem) => {
        setInboxUnread((u) => u + 1);
        window.dispatchEvent(new CustomEvent('freshbite:notification', { detail: n }));
        if (n.kind === 'wallet' || n.kind === 'referral') refreshAccount();
        // Order progress already shows on the tracking screen.
        if (n.kind !== 'order') showNotice(n.title, 'info');
      });
      socket.on('GROUP_CART', (g: unknown) => {
        window.dispatchEvent(new CustomEvent('freshbite:group-cart', { detail: g }));
      });
      socket.on('SUPPORT_TICKET', (t: unknown) => {
        window.dispatchEvent(new CustomEvent('freshbite:support-ticket', { detail: t }));
      });
      socket.on('NEW_ORDER_ALERT', () => {
        if (session.role === 'kitchen') setKitchenNewOrderAlert(true);
      });
      socket.on('NEW_JOB_OFFER', (raw: any) => {
        const offer = mapOffer(raw);
        setDriverOffers((prev) => [offer, ...prev.filter((o) => o.id !== offer.id)]);
      });
      socket.on('SYNC_PRODUCTS', (list: any[]) => setProducts(list.map(mapProduct)));
      socket.on('KITCHEN_STATUS', ({ isOpen }: { isOpen: boolean }) => {
        setIsKitchenOnlineState(isOpen);
        setStoreConfig((prev) => (prev ? { ...prev, kitchenOpen: isOpen } : prev));
      });
      socket.on('DRIVER_LOCATION_UPDATE', (p: { driverId: string; lat: number; lng: number; at?: number }) => {
        const { driverId, lat, lng } = p;
        const at = p.at || Date.now();
        const move = (o: Order): Order =>
          o.driver?.id === driverId ? { ...o, driver: { ...o.driver, lat, lng, locationUpdatedAt: at } } : o;
        setOrders((prev) => prev.map(move));
        // The tracking screen reads the active order, which is kept separately.
        setActiveOrderState((prev) => (prev ? move(prev) : prev));
        // The ops fleet map listens for every rider.
        window.dispatchEvent(new CustomEvent('freshbite:driver-location', { detail: { driverId, lat, lng, at } }));
      });
    });

    // Phones suspend background tabs: refresh when the app comes back.
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      refreshOrders();
      if (session.role === 'driver') refreshRider();
    };
    document.addEventListener('visibilitychange', onVisible);

    // Some networks block live connections. Ask now and then, so nobody waits on an old screen.
    // The kitchen asks even when connected: a missed ticket is a hungry customer.
    let rounds = 0;
    const fallback = setInterval(() => {
      rounds += 1;
      if (document.visibilityState !== 'visible') return;
      if (!socket?.connected || (session.role === 'kitchen' && rounds % 2 === 0)) refreshOrders();
    }, 30_000);

    return () => {
      disposed = true;
      clearInterval(fallback);
      document.removeEventListener('visibilitychange', onVisible);
      socket?.disconnect();
    };
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  // Account data (wallet, prefs, saved places, inbox count) for the customer app.
  useEffect(() => {
    if (IS_DEMO) {
      refreshAccount();
      return;
    }
    if (session?.role === 'customer') refreshAccount();
  }, [session, refreshAccount]);

  // Riders share their position while online so the customer and ops can follow the ride.
  // The rider's own map uses every fix; the server gets one every few seconds (or on a big move).
  const [driverPosition, setDriverPosition] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [driverGpsError, setDriverGpsError] = useState<string | null>(null);
  useEffect(() => {
    if (!IS_LIVE || session?.role !== 'driver' || !isDriverOnline) return;
    if (!('geolocation' in navigator)) {
      setDriverGpsError('This device can’t share its location.');
      return;
    }
    let lastSentAt = 0;
    let lastSent: { lat: number; lng: number } | null = null;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setDriverPosition({ ...here, accuracy: pos.coords.accuracy });
        setDriverGpsError(null);
        const now = Date.now();
        const moved = lastSent ? Math.hypot(here.lat - lastSent.lat, here.lng - lastSent.lng) * 111_000 : Infinity;
        if (now - lastSentAt < 4_000 && moved < 60) return;
        if (now - lastSentAt < 1_500) return;
        lastSentAt = now;
        lastSent = here;
        api.sendLocation(here.lat, here.lng).catch(() => undefined);
      },
      (err) =>
        setDriverGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location is off. Customers can’t see you coming — allow location for this site.'
            : 'Waiting for GPS signal…'
        ),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [session, isDriverOnline]);

  const requestSignIn = useCallback(() => setSignInPrompt(true), []);
  const closeSignIn = useCallback(() => setSignInPrompt(false), []);

  const cancelOrder = useCallback(async (orderId: string) => {
    if (!IS_LIVE) return;
    try {
      upsertOrder(await api.cancelOrder(orderId));
    } catch (err) {
      reportError(err);
      throw err;
    }
  }, [upsertOrder, reportError]);

  useEffect(() => {
    if (IS_LIVE) return;
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    broadcastChannelRef.current = channel;

    channel.onmessage = (event) => {
      const { type, payload } = event.data;
      if (type === 'SYNC_ORDERS') {
        setOrders(payload);
        if (activeOrder) {
          const updatedActive = payload.find((o: Order) => o.id === activeOrder.id);
          if (updatedActive) setActiveOrder(updatedActive);
        }
      }
      if (type === 'NEW_ORDER_ALERT') setKitchenNewOrderAlert(true);
      if (type === 'SYNC_OFFERS') setDriverOffers(payload);
      if (type === 'SYNC_PRODUCTS') setProducts(payload);
      if (type === 'SYNC_CUSTOMER_PROFILE') setCustomerProfileState(payload);
      if (type === 'SYNC_CHEF_PROFILE') setChefProfileState(payload);
      if (type === 'SYNC_DRIVER_PROFILE') setDriverProfileState(payload);
      if (type === 'SYNC_ADMIN_PROFILE') setAdminProfileState(payload);
      if (type === 'SYNC_KITCHEN_STATUS') setIsKitchenOnlineState(payload);
      if (type === 'SYNC_DRIVER_STATUS') setIsDriverOnlineState(payload);
    };

    return () => {
      channel.close();
    };
  }, [activeOrder]);

  const saveOrders = (updatedOrders: Order[]) => {
    setOrders(updatedOrders);
    try {
      localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updatedOrders));
    } catch {}
    broadcastSync('SYNC_ORDERS', updatedOrders);
    if (activeOrder) {
      const updatedActive = updatedOrders.find((o) => o.id === activeOrder.id);
      if (updatedActive) setActiveOrder(updatedActive);
    }
  };

  const saveOffers = (updatedOffers: DriverJobOffer[]) => {
    setDriverOffers(updatedOffers);
    try {
      localStorage.setItem(STORAGE_KEY_OFFERS, JSON.stringify(updatedOffers));
    } catch {}
    broadcastSync('SYNC_OFFERS', updatedOffers);
  };

  const saveProducts = (updatedProducts: Product[]) => {
    setProducts(updatedProducts);
    try {
      localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(updatedProducts));
    } catch {}
    broadcastSync('SYNC_PRODUCTS', updatedProducts);
  };

  const setIsKitchenOnline = (online: boolean) => {
    setIsKitchenOnlineState(online);
    if (IS_LIVE) {
      api.setKitchenOpen(online).catch((err) => {
        setIsKitchenOnlineState(!online);
        reportError(err);
      });
      return;
    }
    broadcastSync('SYNC_KITCHEN_STATUS', online);
  };

  const setIsDriverOnline = (online: boolean) => {
    setIsDriverOnlineState(online);
    if (IS_LIVE) {
      api.setDriverOnline(online)
        .then(() => (online ? api.getMyOffers().then(setDriverOffers) : setDriverOffers([])))
        .catch((err) => {
          setIsDriverOnlineState(!online);
          reportError(err);
        });
      return;
    }
    broadcastSync('SYNC_DRIVER_STATUS', online);
  };

  // Kitchen Prep Timer ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setOrders((prev) => {
        let changed = false;
        const next = prev.map((ord) => {
          if (ord.status === 'preparing' || ord.status === 'accepted') {
            changed = true;
            return {
              ...ord,
              // Live: derive from the server's accept time so background tabs don't drift.
              prepSecondsElapsed:
                IS_LIVE && ord.acceptedAt
                  ? Math.max(0, Math.round((Date.now() - ord.acceptedAt) / 1000))
                  : ord.prepSecondsElapsed + 1
            };
          }
          return ord;
        });
        if (changed && IS_DEMO) {
          try {
            localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(next));
          } catch {}
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleProductAvailability = (productId: string) => {
    if (IS_LIVE) {
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, isAvailable: !p.isAvailable } : p)));
      api.toggleProduct(productId).then(setProducts).catch((err) => {
        reportError(err);
        reloadMenu();
      });
      return;
    }
    const updated = products.map((p) =>
      p.id === productId ? { ...p, isAvailable: !p.isAvailable } : p
    );
    saveProducts(updated);
  };

  const addProduct = (productData: Omit<Product, 'id' | 'rating' | 'orderCount'>) => {
    if (IS_LIVE) {
      api.addProduct({
        ...productData,
        sizes: productData.sizes?.length ? productData.sizes : [{ name: 'Regular', priceDelta: 0 }],
        addons: productData.addons || []
      }).then(setProducts).catch(reportError);
      return;
    }
    const newProduct: Product = {
      ...productData,
      id: `prod-${Date.now()}`,
      rating: 4.9,
      orderCount: 0,
      sizes: productData.sizes || [
        { name: 'Regular', priceDelta: 0 },
        { name: 'Large', priceDelta: 10 }
      ],
      addons: productData.addons || [
        { id: `add-${Date.now()}-1`, name: 'Extra Sauce', price: 4.0 },
        { id: `add-${Date.now()}-2`, name: 'Extra Cheese', price: 5.0 }
      ]
    };
    const updated = [newProduct, ...products];
    saveProducts(updated);
  };

  const editProduct = (productId: string, updatedData: Partial<Product>) => {
    if (IS_LIVE) {
      const current = products.find((p) => p.id === productId);
      if (!current) return;
      api.editProduct(productId, { ...current, ...updatedData }).then(setProducts).catch(reportError);
      return;
    }
    const updated = products.map((p) =>
      p.id === productId ? { ...p, ...updatedData } : p
    );
    saveProducts(updated);
  };

  const deleteProduct = (productId: string) => {
    if (IS_LIVE) {
      api.deleteProduct(productId).then(setProducts).catch(reportError);
      return;
    }
    const updated = products.filter((p) => p.id !== productId);
    saveProducts(updated);
  };

  const addLinesToCart = (lines: SelectedCartItem[]) => {
    setCart((prev) =>
      lines.reduce((cart, item) => {
        // The note counts too: "no onions" and "For Kojo" must not be lost in another line.
        // Group dishes stay as they were picked, so the bag still matches the group.
        const same = !isGroupLine(item) && cart.find(
          (i) =>
            i.product.id === item.product.id &&
            i.selectedSize.name === item.selectedSize.name &&
            JSON.stringify(i.selectedAddons) === JSON.stringify(item.selectedAddons) &&
            (i.specialInstructions || '') === (item.specialInstructions || '')
        );
        if (!same) return [...cart, item];
        const quantity = Math.min(MAX_PER_LINE, same.quantity + item.quantity);
        return cart.map((i) => (i === same ? { ...i, quantity, lineTotal: i.unitPrice * quantity } : i));
      }, prev)
    );
  };
  const addToCart = (item: SelectedCartItem) => addLinesToCart([item]);

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.cartItemId === cartItemId) {
            const next = i.quantity + delta;
            if (next <= 0) return null;
            return { ...i, quantity: next, lineTotal: i.unitPrice * next };
          }
          return i;
        })
        .filter(Boolean) as SelectedCartItem[]
    );
  };

  const cartSubtotal = cart.reduce((acc, item) => acc + item.lineTotal, 0);
  // As on the server: a voucher comes off the food, never off the delivery fee.
  const promoDiscount = Math.min(promoValue, cartSubtotal);
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const baseFee = IS_LIVE ? storeConfig?.deliveryFeeGhs ?? 10 : adminProfile?.baseDeliveryFeeGhs ?? 10.0;
  const deliveryFee = cartSubtotal > 0 ? (appliedPromo === 'FREEDELIVERY' ? 0 : baseFee) : 0;
  const grandTotal = Math.max(0, cartSubtotal + deliveryFee - promoDiscount);

  const applyPromoCode = (code: string) => {
    const upper = code.trim().toUpperCase();
    if (PROMO_CODES[upper]) {
      setAppliedPromo(upper);
      // Free delivery already takes the fee off; counting it as a discount too would show a total lower than we charge.
      if (upper === 'FREEDELIVERY') {
        setPromoDiscount(0);
        return { success: true, message: 'Promo applied: free delivery!' };
      }
      setPromoDiscount(PROMO_CODES[upper]);
      return { success: true, message: `Promo applied: GHS ${PROMO_CODES[upper]} OFF!` };
    }
    return { success: false, message: 'Invalid promo code. Try FRESHBITE10 or OSUFIRST.' };
  };

  const removePromoCode = () => {
    setAppliedPromo('');
    setPromoDiscount(0);
  };

  const placeOrder = async (details: Parameters<AppContextType['placeOrder']>[0]): Promise<Order> => {
    if (IS_LIVE) {
      // The server prices the order from its menu; we only send what was chosen.
      const order = await api.createOrder({
        items: cart.map((c) => ({
          productId: c.product.id,
          sizeId: c.selectedSize.id || c.selectedSize.name,
          addonIds: c.selectedAddons.map((a) => a.id),
          quantity: c.quantity,
          specialInstructions: c.specialInstructions || undefined
        })),
        paymentMethod: details.paymentMethod,
        promoCode: appliedPromo || undefined,
        deliveryAddress: {
          street: details.deliveryStreet.trim(),
          city: 'Accra',
          landmark: details.landmark?.trim() || undefined,
          // The map pin is what the rider navigates to.
          ...(details.location || customerProfile.defaultLocation
            ? { lat: (details.location || customerProfile.defaultLocation)!.lat, lng: (details.location || customerProfile.defaultLocation)!.lng }
            : {})
        },
        specialInstructions: details.specialInstructions?.trim() || undefined,
        useWalletCredit: details.useWalletCredit || undefined,
        billToBusiness: details.billToBusiness || undefined,
        recipient: details.recipient,
        clientRequestId: checkoutId.current,
        groupCartId: groupTask?.step === 'paying' ? groupTask.id : undefined
      });
      checkoutId.current = newCheckoutId();
      if (details.useWalletCredit || details.billToBusiness) refreshAccount();
      setOrderFor(null);
      setGroupTask(null);
      upsertOrder(order);
      setActiveOrder(order);
      clearCart();
      // Ordering to a group's or someone else's place shouldn't change the customer's own default.
      if (!details.location && details.deliveryStreet.trim() && details.deliveryStreet.trim() !== customerProfile.defaultAddress) {
        updateCustomerProfile({ defaultAddress: details.deliveryStreet.trim() });
      }
      return order;
    }
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const newPrepList: OrderItemPrepStatus[] = cart.map((c, index) => ({
      itemIndex: index,
      name: c.product.name,
      quantity: c.quantity,
      size: c.selectedSize.name,
      addons: c.selectedAddons.map((a) => a.name),
      isCompleted: false
    }));

    const orderNumber = `FB-${randomNum}`;
    const walletApplied = details.useWalletCredit ? Math.min(account?.walletBalance || 0, grandTotal) : 0;
    if (walletApplied > 0) {
      await spendDemoWallet(walletApplied, orderNumber);
      refreshAccount();
    }

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber,
      walletApplied,
      recipient: details.recipient || null,
      business: details.billToBusiness && account?.business ? { companyName: account.business.companyName, tin: account.business.tin } : null,
      customerId: customerProfile.id,
      customerName: customerProfile.name,
      customerPhone: customerProfile.phone,
      deliveryAddress: {
        label: 'Dropoff',
        street: details.deliveryStreet || customerProfile.defaultAddress,
        landmark: details.landmark,
        lat: 5.558,
        lng: -0.184
      },
      items: [...cart],
      itemPrepList: newPrepList,
      subtotal: cartSubtotal,
      deliveryFee,
      discount: promoDiscount,
      total: Math.round((grandTotal - walletApplied) * 100) / 100,
      promoCode: appliedPromo || undefined,
      specialInstructions: [
        customerProfile.dietaryNotes?.trim() ? `ALLERGIES/DIET: ${customerProfile.dietaryNotes.trim()}` : '',
        customerProfile.cutleryPreference ? 'Include cutlery & napkins.' : 'No cutlery.',
        details.specialInstructions?.trim() || ''
      ]
        .filter(Boolean)
        .join(' • '),
      paymentMethod: details.paymentMethod,
      paymentStatus: details.paymentMethod === 'cash' ? 'pending' : 'paid',
      status: 'pending',
      createdAt: Date.now(),
      prepSecondsElapsed: 0
    };

    const updatedOrders = [newOrder, ...orders];
    saveOrders(updatedOrders);
    setActiveOrder(newOrder);
    clearCart();
    setOrderFor(null);
    if (groupTask?.step === 'paying') markDemoGroupOrdered(groupTask.id, orderNumber);
    setGroupTask(null);

    broadcastSync('NEW_ORDER_ALERT', { orderId: newOrder.id });
    setKitchenNewOrderAlert(true);

    return newOrder;
  };

  const dismissKitchenAlert = () => setKitchenNewOrderAlert(false);

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    if (IS_LIVE) {
      const current = orders.find((o) => o.id === orderId);
      if (status === 'en_route') {
        // Server has no separate "on the way" step; remember it on this device.
        enRouteRef.current.add(orderId);
        try {
          sessionStorage.setItem(EN_ROUTE_KEY, JSON.stringify([...enRouteRef.current]));
        } catch {}
        if (current) upsertOrder({ ...current, status: 'picked_up' });
        return;
      }
      (async () => {
        // The kitchen's single "Accept & start cooking" tap is two server steps.
        if (status === 'preparing' && current?.status === 'pending') {
          upsertOrder(await api.updateOrderStatus(orderId, 'accepted'));
        }
        upsertOrder(await api.updateOrderStatus(orderId, status));
      })().catch((err) => {
        reportError(err);
        refreshOrders();
      });
      return;
    }
    const updatedOrders = orders.map((ord) => {
      if (ord.id === orderId) {
        const updated = { ...ord, status };
        if (status === 'accepted' || status === 'preparing') {
          updated.acceptedAt = Date.now();
        }
        if (status === 'ready') {
          updated.readyAt = Date.now();
          const offer: DriverJobOffer = {
            id: `offer-${Date.now()}`,
            orderId: ord.id,
            restaurantName: 'FreshBite Ghost Kitchen (Osu)',
            restaurantAddress: '14 Oxford St, Osu, Accra',
            customerName: ord.customerName,
            deliveryAddress: ord.deliveryAddress.street,
            payoutGhs: 24.50,
            itemCount: ord.items.reduce((s, i) => s + i.quantity, 0),
            distanceKm: 3.2,
            estimatedMinutes: 18,
            expiresInSeconds: 30
          };
          saveOffers([offer, ...driverOffers]);
        }
        if (status === 'picked_up') {
          updated.pickedUpAt = Date.now();
          if (!updated.driver) {
            updated.driver = {
              id: driverProfile.id,
              name: driverProfile.name,
              avatarUrl: driverProfile.avatarUrl,
              phone: driverProfile.phone,
              vehicle: driverProfile.vehicleType,
              vehiclePlate: driverProfile.vehiclePlate,
              rating: driverProfile.rating
            };
          }
        }
        if (status === 'delivered') {
          updated.deliveredAt = Date.now();
        }
        return updated;
      }
      return ord;
    });

    saveOrders(updatedOrders);
  };

  const toggleItemPrepChecklist = (orderId: string, itemIndex: number) => {
    if (IS_LIVE) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, itemPrepList: o.itemPrepList.map((it, i) => (i === itemIndex ? { ...it, isCompleted: !it.isCompleted } : it)) }
            : o
        )
      );
      api.togglePrepItem(orderId, itemIndex).then(upsertOrder).catch(reportError);
      return;
    }
    const updatedOrders = orders.map((ord) => {
      if (ord.id === orderId) {
        const updatedPrep = ord.itemPrepList.map((item, idx) =>
          idx === itemIndex ? { ...item, isCompleted: !item.isCompleted } : item
        );
        return { ...ord, itemPrepList: updatedPrep };
      }
      return ord;
    });
    saveOrders(updatedOrders);
  };

  const acceptDriverJobOffer = (offerId: string) => {
    if (IS_LIVE) {
      api.acceptOffer(offerId)
        .then((order) => {
          setDriverOffers((prev) => prev.filter((o) => o.id !== offerId));
          upsertOrder(order);
        })
        .catch((err) => {
          setDriverOffers((prev) => prev.filter((o) => o.id !== offerId));
          reportError(err);
        });
      return;
    }
    const offer = driverOffers.find((o) => o.id === offerId);
    if (offer) {
      const updatedOrders = orders.map((ord) => {
        if (ord.id === offer.orderId) {
          return {
            ...ord,
            status: 'ready' as OrderStatus,
            driver: {
              id: driverProfile.id,
              name: driverProfile.name,
              avatarUrl: driverProfile.avatarUrl,
              phone: driverProfile.phone,
              vehicle: driverProfile.vehicleType,
              vehiclePlate: driverProfile.vehiclePlate,
              rating: driverProfile.rating
            }
          };
        }
        return ord;
      });
      saveOrders(updatedOrders);
      saveOffers(driverOffers.filter((o) => o.id !== offerId));
    }
  };

  const declineDriverJobOffer = (offerId: string) => {
    if (IS_LIVE) {
      setDriverOffers((prev) => prev.filter((o) => o.id !== offerId));
      api.declineOffer(offerId).catch(() => undefined);
      return;
    }
    saveOffers(driverOffers.filter((o) => o.id !== offerId));
  };

  // Helper to simulate an instant incoming delivery dispatch job for testing
  const simulateIncomingOffer = () => {
    // Find an active order or create one
    let targetOrder = orders.find((o) => o.status !== 'delivered');
    if (!targetOrder) {
      targetOrder = orders[0];
    }

    const testOffer: DriverJobOffer = {
      id: `offer-${Date.now()}`,
      orderId: targetOrder ? targetOrder.id : 'ord-1001',
      restaurantName: 'FreshBite Ghost Kitchen (Osu)',
      restaurantAddress: '14 Oxford St, Osu, Accra',
      customerName: targetOrder ? targetOrder.customerName : 'Ama Serwaa',
      deliveryAddress: targetOrder ? targetOrder.deliveryAddress.street : 'House 14, Oxford Street, Osu',
      payoutGhs: 24.50,
      itemCount: targetOrder ? targetOrder.items.reduce((s, i) => s + i.quantity, 0) : 2,
      distanceKm: 2.8,
      estimatedMinutes: 14,
      expiresInSeconds: 30
    };

    saveOffers([testOffer, ...driverOffers]);
    setIsDriverOnline(true);
  };

  const driverActiveDelivery = IS_LIVE
    ? orders.find(
        (o) =>
          o.driver?.id === session?.id &&
          ['accepted', 'preparing', 'ready', 'picked_up', 'en_route'].includes(o.status)
      ) || null
    : orders.find(
        (o) => o.status === 'ready' || o.status === 'picked_up' || o.status === 'en_route'
      ) || null;

  const completeDriverDelivery = (orderId: string) => {
    updateOrderStatus(orderId, 'delivered');
  };

  return (
    <AppContext.Provider
      value={{
        role,
        setRole,
        customerProfile,
        updateCustomerProfile,
        chefProfile,
        updateChefProfile,
        driverProfile,
        updateDriverProfile,
        adminProfile,
        updateAdminProfile,
        user: customerProfile,
        setUser: (val: any) => {
          if (typeof val === 'function') {
            setCustomerProfileState((prev) => {
              const res = val(prev);
              updateCustomerProfile(res);
              return res;
            });
          } else {
            updateCustomerProfile(val);
          }
        },
        isOnboarded: IS_LIVE ? authStatus === 'signedIn' : isOnboarded,
        setIsOnboarded,
        products,
        toggleProductAvailability,
        addProduct,
        editProduct,
        deleteProduct,
        cart,
        addToCart,
        addLinesToCart,
        groupTask,
        setGroupTask,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        appliedPromo,
        applyPromoCode,
        removePromoCode,
        promoDiscount,
        cartSubtotal,
        cartCount,
        deliveryFee,
        grandTotal,
        orders,
        activeOrder,
        setActiveOrder,
        placeOrder,
        updateOrderStatus,
        toggleItemPrepChecklist,
        isKitchenOnline,
        setIsKitchenOnline,
        kitchenNewOrderAlert,
        dismissKitchenAlert,
        isDriverOnline,
        driverPosition,
        driverGpsError,
        setIsDriverOnline,
        driverOffers,
        acceptDriverJobOffer,
        declineDriverJobOffer,
        simulateIncomingOffer: IS_DEMO ? simulateIncomingOffer : undefined,
        driverActiveDelivery,
        completeDriverDelivery,
        isDeviceFrame: IS_DEMO && isDeviceFrame,
        setIsDeviceFrame,
        isDemo: IS_DEMO,
        authStatus,
        session,
        completeSignIn,
        signOut,
        applyOrder: upsertOrder,
        refreshRider,
        signInPrompt,
        requestSignIn,
        closeSignIn,
        menuStatus,
        reloadMenu,
        storeConfig,
        upsertOrder,
        refreshOrders,
        cancelOrder,
        orderFor,
        setOrderFor,
        account,
        refreshAccount,
        inboxUnread,
        setInboxUnread,
        notice,
        showNotice,
        clearNotice
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
