import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
      res.status(400).json({ error: 'Validation failed.', details: errors });
      return;
    }
    req.body = result.data;
    next();
  };
}

export const driverSignupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().max(150),
  password: z.string().min(10).max(128),
  vehicleType: z.string().max(100).optional(),
  vehiclePlate: z.string().min(3).max(20),
  licenseNumber: z.string().min(3).max(50),
  ghanaCardNumber: z.string().min(3).max(50),
  momoNumber: z.string().min(9).max(16)
});

export const payoutNumberSchema = z.object({
  momoNumber: z.string().min(9).max(16)
});

export const refundSchema = z.object({
  /** true: the money was already sent back some other way. */
  manual: z.boolean()
});

export const adminSettingsSchema = z.object({
  deliveryFeeGhs: z.number().finite().min(0).max(500)
});

export const loginSchema = z.object({
  identifier: z.string().min(3).max(150),
  password: z.string().min(1).max(128)
});

export const otpSchema = z.object({
  phone: z.string().min(9).max(16),
  code: z.string().length(6)
});

// The client sends only what was chosen; the server looks up prices from the menu
// and computes every total itself, so amounts cannot be tampered with.
const cartItems = z.array(z.object({
  productId: z.string().min(1).max(100),
  sizeId: z.string().max(100).optional(),
  addonIds: z.array(z.string().max(100)).max(20).optional().default([]),
  quantity: z.number().int().min(1).max(50),
  specialInstructions: z.string().max(500).optional()
})).min(1).max(50);

export const quoteSchema = z.object({
  items: cartItems,
  promoCode: z.string().max(40).optional()
});

export const createOrderSchema = z.object({
  items: cartItems,
  clientRequestId: z.string().min(8).max(80).optional(),
  paymentMethod: z.enum(['momo', 'card', 'cash']),
  promoCode: z.string().max(40).optional(),
  deliveryAddress: z.object({
    street: z.string().min(3).max(500),
    city: z.string().min(1).max(100).optional().default('Accra'),
    landmark: z.string().max(500).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional()
  }),
  specialInstructions: z.string().max(1000).optional(),
  useWalletCredit: z.boolean().optional(),
  billToBusiness: z.boolean().optional(),
  recipient: z.object({
    name: z.string().trim().min(1).max(80),
    phone: z.string().min(9).max(16)
  }).optional(),
  groupCartId: z.string().max(80).optional()
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled']),
  triggeredBy: z.string().min(1).optional()
});

const optionId = z.string().max(100).optional();
const money = z.number().finite().max(10_000);

export const menuItemSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  description: z.string().max(1000).optional().default(''),
  basePrice: money.min(0),
  imageUrl: z.string().url().max(2048),
  calories: z.number().int().min(0).max(20_000).optional(),
  isAvailable: z.boolean().optional().default(true),
  sizes: z.array(z.object({ id: optionId, name: z.string().min(1).max(60), priceModifier: money.min(-10_000).optional().default(0) })).max(20).optional().default([]),
  addons: z.array(z.object({ id: optionId, name: z.string().min(1).max(60), price: money.min(0).optional().default(0) })).max(40).optional().default([])
});

export const driverLocationSchema = z.object({
  driverId: z.string().min(1).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180)
});

export const offerActionSchema = z.object({
  offerId: z.string().min(1),
  driverId: z.string().min(1).optional()
});

export const phoneSignupSchema = z.object({
  verificationToken: z.string().min(10).max(2000),
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(150).optional().or(z.literal('')),
  defaultAddress: z.string().max(500).optional(),
  referralCode: z.string().trim().max(20).optional()
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().email().max(150).optional().or(z.literal('')),
  defaultAddress: z.string().max(500).optional()
});

export const kitchenStatusSchema = z.object({
  isOpen: z.boolean()
});

export const driverOnlineSchema = z.object({
  isOnline: z.boolean()
});

export const prepChecklistSchema = z.object({
  itemIndex: z.number().int().min(0).max(100)
});

export const sendOtpSchema = z.object({
  phone: z.string().min(9).max(16).regex(/^\+?[0-9 ]+$/)
});

export const initPaymentSchema = z.object({
  orderId: z.string().min(1),
  callbackUrl: z.string().url().optional()
});

// ---- Account features ----

const latLng = {
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional()
};

export const preferencesSchema = z.object({
  dietaryNotes: z.string().max(300).optional(),
  cutleryPreference: z.boolean().optional(),
  favoritePayment: z.enum(['momo', 'card', 'cash']).optional(),
  marketingOptIn: z.boolean().optional(),
  orderUpdates: z.boolean().optional(),
  simpleMode: z.boolean().optional(),
  privacyCheckupAt: z.string().datetime().nullable().optional(),
  avatar: z.string().regex(/^[a-z]{1,20}$/).optional(),
  favorites: z.array(z.string().min(1).max(100)).max(200).optional()
});

export const giftCardSchema = z.object({
  amount: z.number().int().min(20).max(1000),
  recipientName: z.string().trim().max(60).optional().default(''),
  message: z.string().trim().max(200).optional().default(''),
  design: z.string().regex(/^[a-z]{1,20}$/).optional().default('classic'),
  method: z.enum(['momo', 'card']),
  callbackUrl: z.string().url().optional()
});

export const giftCodeSchema = z.object({ code: z.string().trim().min(8).max(40) });

export const groupCartSchema = z.object({ name: z.string().trim().min(1).max(60) });
export const groupCartJoinSchema = z.object({ code: z.string().trim().min(4).max(20) });
// The host's order puts "For <name>" in front of each note, so notes here are kept shorter than an order allows.
export const groupCartPicksSchema = z.object({ items: cartItems.or(z.array(z.never()).max(0)) }).refine(
  ({ items }) => items.every((i: { specialInstructions?: string }) => (i.specialInstructions || '').length <= 300),
  { message: 'Keep notes under 300 characters.', path: ['items'] }
);
export const groupCartStatusSchema = z.object({ status: z.enum(['open', 'locked', 'cancelled']) });

const listItems = z.array(z.object({
  productId: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  sizeId: z.string().max(100).optional(),
  addonIds: z.array(z.string().max(100)).max(20).optional().default([]),
  quantity: z.number().int().min(1).max(20)
})).max(50);

export const shoppingListSchema = z.object({ name: z.string().trim().min(1).max(60), items: listItems.default([]) });
export const shoppingListUpdateSchema = z.object({ name: z.string().trim().min(1).max(60).optional(), items: listItems.optional() });

export const customerRatingSchema = z.object({ stars: z.number().int().min(1).max(5) });

export const savedPlacesSchema = z.object({
  places: z.array(z.object({
    id: z.string().max(80).optional().default(''),
    label: z.string().trim().min(1).max(40),
    address: z.string().trim().min(3).max(300),
    ...latLng
  })).max(20),
  defaultAddress: z.string().max(500).optional(),
  defaultLocation: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable().optional()
});

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().min(9).max(16),
  relationship: z.string().max(40).optional()
});

export const contactUpdateSchema = contactSchema.partial();

export const groupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().max(8).optional(),
  memberIds: z.array(z.string().max(80)).max(50).default([]),
  place: z.object({
    label: z.string().max(40).optional(),
    address: z.string().trim().min(3).max(300),
    ...latLng
  }).nullable().optional(),
  note: z.string().max(300).optional()
});

export const groupUpdateSchema = groupSchema.partial();

export const businessSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  // GRA TIN (e.g. C0012345678) or a Ghana Card PIN (GHA-123456789-0).
  tin: z.string().trim().regex(/^([A-Za-z][0-9A-Za-z]{10}|GHA-?[0-9]{9}-?[0-9])$/, 'Enter an 11-character GRA TIN or a Ghana Card PIN').or(z.literal('')),
  workEmail: z.string().trim().email().max(150).or(z.literal('')),
  billingAddress: z.string().trim().max(300).default('')
});

export const referralRedeemSchema = z.object({
  code: z.string().trim().min(4).max(20)
});

export const notificationsReadSchema = z.object({
  ids: z.array(z.string().max(80)).max(200).optional()
});

export const supportTicketSchema = z.object({
  category: z.enum(['order', 'payment', 'safety', 'account', 'business', 'rider', 'other']),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(2000),
  orderId: z.string().max(80).optional()
});

export const supportMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000)
});

export const supportReplySchema = z.object({
  body: z.string().trim().min(1).max(2000),
  close: z.boolean().optional()
});

export const riderStatusSchema = z.object({
  status: z.enum(['active', 'rejected', 'suspended'])
});
