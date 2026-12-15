import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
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
  }) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  toggleItemPrepChecklist: (orderId: string, itemIndex: number) => void;
  // Kitchen State
  isKitchenOnline: boolean;
  setIsKitchenOnline: (online: boolean) => void;
  kitchenNewOrderAlert: boolean;
  dismissKitchenAlert: () => void;
  // Driver State
  isDriverOnline: boolean;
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
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PRODUCTS);
      return saved ? JSON.parse(saved) : MOCK_PRODUCTS;
    } catch {
      return MOCK_PRODUCTS;
    }
  });

  // Orders state
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ORDERS);
      return saved ? JSON.parse(saved) : DEFAULT_INITIAL_ORDERS;
    } catch {
      return DEFAULT_INITIAL_ORDERS;
    }
  });

  // Driver offers
  const [driverOffers, setDriverOffers] = useState<DriverJobOffer[]>(() => {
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

  const [cart, setCart] = useState<SelectedCartItem[]>([]);
  const [appliedPromo, setAppliedPromo] = useState<string>('');
  const [promoDiscount, setPromoDiscount] = useState<number>(0);
  const [activeOrder, setActiveOrder] = useState<Order | null>(orders[0] || null);

  useEffect(() => {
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
    broadcastSync('SYNC_KITCHEN_STATUS', online);
  };

  const setIsDriverOnline = (online: boolean) => {
    setIsDriverOnlineState(online);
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
              prepSecondsElapsed: ord.prepSecondsElapsed + 1
            };
          }
          return ord;
        });
        if (changed) {
          try {
            localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleProductAvailability = (productId: string) => {
    const updated = products.map((p) =>
      p.id === productId ? { ...p, isAvailable: !p.isAvailable } : p
    );
    saveProducts(updated);
  };

  const addProduct = (productData: Omit<Product, 'id' | 'rating' | 'orderCount'>) => {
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
    const updated = products.map((p) =>
      p.id === productId ? { ...p, ...updatedData } : p
    );
    saveProducts(updated);
  };

  const deleteProduct = (productId: string) => {
    const updated = products.filter((p) => p.id !== productId);
    saveProducts(updated);
  };

  const addToCart = (item: SelectedCartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.product.id === item.product.id &&
          i.selectedSize.name === item.selectedSize.name &&
          JSON.stringify(i.selectedAddons) === JSON.stringify(item.selectedAddons)
      );
      if (idx > -1) {
        const updated = [...prev];
        const newQty = updated[idx].quantity + item.quantity;
        updated[idx].quantity = newQty;
        updated[idx].lineTotal = updated[idx].unitPrice * newQty;
        return updated;
      }
      return [...prev, item];
    });
  };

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

  const clearCart = () => {
    setCart([]);
    setAppliedPromo('');
    setPromoDiscount(0);
  };

  const cartSubtotal = cart.reduce((acc, item) => acc + item.lineTotal, 0);
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const baseFee = adminProfile?.baseDeliveryFeeGhs ?? 10.0;
  const deliveryFee = cartSubtotal > 0 ? (appliedPromo === 'FREEDELIVERY' ? 0 : baseFee) : 0;
  const grandTotal = Math.max(0, cartSubtotal + deliveryFee - promoDiscount);

  const applyPromoCode = (code: string) => {
    const upper = code.trim().toUpperCase();
    if (PROMO_CODES[upper]) {
      setAppliedPromo(upper);
      setPromoDiscount(PROMO_CODES[upper]);
      return { success: true, message: `Promo applied: GHS ${PROMO_CODES[upper]} OFF!` };
    }
    return { success: false, message: 'Invalid promo code. Try FRESHBITE10 or OSUFIRST.' };
  };

  const removePromoCode = () => {
    setAppliedPromo('');
    setPromoDiscount(0);
  };

  const placeOrder = (details: {
    paymentMethod: 'momo' | 'card' | 'cash';
    deliveryStreet: string;
    landmark?: string;
    specialInstructions?: string;
  }): Order => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const newPrepList: OrderItemPrepStatus[] = cart.map((c, index) => ({
      itemIndex: index,
      name: c.product.name,
      quantity: c.quantity,
      size: c.selectedSize.name,
      addons: c.selectedAddons.map((a) => a.name),
      isCompleted: false
    }));

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `FB-${randomNum}`,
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
      total: grandTotal,
      promoCode: appliedPromo || undefined,
      specialInstructions: details.specialInstructions,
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

    broadcastSync('NEW_ORDER_ALERT', { orderId: newOrder.id });
    setKitchenNewOrderAlert(true);

    return newOrder;
  };

  const dismissKitchenAlert = () => setKitchenNewOrderAlert(false);

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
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

  const driverActiveDelivery =
    orders.find(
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
        isOnboarded,
        setIsOnboarded,
        products,
        toggleProductAvailability,
        addProduct,
        editProduct,
        deleteProduct,
        cart,
        addToCart,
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
        setIsDriverOnline,
        driverOffers,
        acceptDriverJobOffer,
        declineDriverJobOffer,
        simulateIncomingOffer,
        driverActiveDelivery,
        completeDriverDelivery,
        isDeviceFrame,
        setIsDeviceFrame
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
