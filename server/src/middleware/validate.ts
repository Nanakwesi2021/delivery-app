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

export const customerSignupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(15).regex(/^\+?[0-9]+$/),
  password: z.string().min(8).max(128),
  defaultAddress: z.string().max(500).optional()
});

export const driverSignupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(15).regex(/^\+?[0-9]+$/),
  password: z.string().min(8).max(128),
  vehicleType: z.string().max(100).optional(),
  vehiclePlate: z.string().min(3).max(20),
  licenseNumber: z.string().min(3).max(50),
  ghanaCardNumber: z.string().min(3).max(50),
  momoNumber: z.string().min(10).max(15)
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
export const createOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    sizeId: z.string().max(100).optional(),
    addonIds: z.array(z.string().max(100)).max(20).optional().default([]),
    quantity: z.number().int().min(1).max(50),
    specialInstructions: z.string().max(500).optional()
  })).min(1).max(50),
  paymentMethod: z.enum(['momo', 'card', 'cash']),
  promoCode: z.string().max(40).optional(),
  deliveryAddress: z.object({
    street: z.string().min(3).max(500),
    city: z.string().min(1).max(100).optional().default('Accra'),
    landmark: z.string().max(500).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional()
  }),
  specialInstructions: z.string().max(1000).optional()
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled']),
  triggeredBy: z.string().min(1).optional()
});

export const menuItemSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  description: z.string().max(1000).optional().default(''),
  basePrice: z.number().min(0),
  imageUrl: z.string().url().max(2048),
  calories: z.number().int().min(0).optional().default(650),
  isAvailable: z.boolean().optional().default(true),
  sizes: z.array(z.any()).optional().default([]),
  addons: z.array(z.any()).optional().default([])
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
  defaultAddress: z.string().max(500).optional()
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

export const chargeMomoSchema = z.object({
  orderId: z.string().min(1),
  momoNumber: z.string().min(10).max(15),
  momoProvider: z.enum(['mtn', 'vod', 'tgo']).optional()
});
