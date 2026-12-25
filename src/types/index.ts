export type Role = 'customer' | 'vendor' | 'driver' | 'admin';

export interface SizeOption {
  /** Set for menu items that come from the server. */
  id?: string;
  name: string;
  priceDelta: number;
}

export interface AddonOption {
  id: string;
  name: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  /** e.g. Burgers, Wraps, Sides. The kitchen can add new ones. */
  category: string;
  imageUrl: string;
  calories?: number;
  rating: number;
  orderCount: number;
  isAvailable: boolean;
  sizes: SizeOption[];
  addons: AddonOption[];
}

export type ProductFormData = Omit<Product, 'id' | 'rating' | 'orderCount'>;

export interface SelectedCartItem {
  cartItemId: string;
  product: Product;
  quantity: number;
  selectedSize: SizeOption;
  selectedAddons: AddonOption[];
  specialInstructions?: string;
  unitPrice: number;
  lineTotal: number;
}

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'picked_up'
  | 'en_route'
  | 'delivered'
  | 'declined';

export interface OrderItemPrepStatus {
  itemIndex: number;
  name: string;
  quantity: number;
  size: string;
  addons: string[];
  isCompleted: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: {
    label: string;
    street: string;
    landmark?: string;
    /** Pin dropped by the customer (live orders may not have one). */
    lat?: number;
    lng?: number;
  };
  items: SelectedCartItem[];
  itemPrepList: OrderItemPrepStatus[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  /** FreshBite Cash used on this order (already taken off total). */
  walletApplied?: number;
  /** Someone else receiving the food. */
  recipient?: { name: string; phone: string } | null;
  /** Business billed on the receipt. */
  business?: { companyName: string; tin: string } | null;
  /** Money going back to the customer. */
  refund?: { status: 'due' | 'requested' | 'done'; amount: number } | null;
  promoCode?: string;
  specialInstructions?: string;
  paymentMethod: 'momo' | 'card' | 'cash';
  paymentStatus: 'pending' | 'paid' | 'failed';
  status: OrderStatus;
  createdAt: number;
  acceptedAt?: number;
  readyAt?: number;
  pickedUpAt?: number;
  deliveredAt?: number;
  prepSecondsElapsed: number;
  driver?: {
    id: string;
    name: string;
    avatarUrl: string;
    phone: string;
    vehicle: string;
    vehiclePlate: string;
    rating: number;
    lat?: number;
    lng?: number;
    /** When the rider's phone last reported GPS (ms). */
    locationUpdatedAt?: number;
  };
}

export interface DriverJobOffer {
  id: string;
  orderId: string;
  restaurantName: string;
  restaurantAddress: string;
  customerName: string;
  deliveryAddress: string;
  payoutGhs: number;
  itemCount: number;
  distanceKm: number;
  estimatedMinutes: number;
  expiresInSeconds: number;
  /** Absolute expiry (live mode). */
  expiresAt?: number;
  kitchenLat?: number;
  kitchenLng?: number;
  dropoffLat?: number;
  dropoffLng?: number;
}

// 1. Customer Persona (Ama)
export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  isPhoneVerified: boolean;
  defaultAddress: string;
  /** Map pin for the default address. */
  defaultLocation?: { lat: number; lng: number } | null;
  savedAddresses: {
    id: string;
    label: string;
    address: string;
    isDefault: boolean;
    lat?: number;
    lng?: number;
  }[];
  favoritePayment: 'momo' | 'card' | 'cash';
  cutleryPreference: boolean;
  dietaryNotes: string;
  /** Promotions in the inbox. */
  marketingOptIn?: boolean;
  /** Inbox entries for order progress. */
  orderUpdates?: boolean;
  /** Larger text and controls across the customer app. */
  simpleMode?: boolean;
  /** When the privacy checkup was last completed (ISO). */
  privacyCheckupAt?: string | null;
  /** Which drawn picture they chose (see AvatarArt). */
  avatar?: string;
  /** Dishes they hearted. */
  favorites?: string[];
}

// 2. Kitchen / Vendor Persona (Chef Kwaku)
export interface ChefProfile {
  id: string;
  name: string;
  title: string;
  branch: string;
  phone: string;
  avatarUrl: string;
  shiftHours: string;
  station: string;
  soundAlertsEnabled: boolean;
  autoPrintTickets: boolean;
  targetPrepTimeMinutes: number;
  ordersCookedToday: number;
}

// 3. Driver Persona (Kwame Mensah)
export interface DriverProfile {
  id: string;
  name: string;
  phone: string;
  momoPayoutPhone: string;
  momoNetwork: 'MTN MoMo' | 'Telecel Cash' | 'AT Money';
  avatarUrl: string;
  rating: number;
  totalDeliveries: number;
  vehicleType: string;
  vehiclePlate: string;
  driverLicenseNumber: string;
  isLicenseVerified: boolean;
  todayEarnings: number;
  /** Live: what we still owe the rider, and cash they collected for us. */
  owedGhs?: number;
  cashHeldGhs?: number;
  tier: 'Gold Tier' | 'Silver Tier' | 'Bronze Tier';
  emergencyContact: string;
}

// 4. Admin Persona (Barnabas Eshun)
export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  phone: string;
  organization: string;
  currency: string;
  baseDeliveryFeeGhs: number;
  perKmRateGhs: number;
  paystackGatewayLive: boolean;
  smsGatewayLive: boolean;
}

export interface UserProfile extends CustomerProfile {}
