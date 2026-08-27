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
  phone: z.string().min(10).max(15),
  code: z.string().length(6)
});

export const createOrderSchema = z.object({
  customerId: z.string().min(1),
  customerName: z.string().min(1).max(100),
  customerPhone: z.string().min(10).max(15),
  items: z.array(z.object({
    product: z.any(),
    selectedSize: z.any().optional(),
    selectedAddons: z.array(z.any()).optional().default([]),
    quantity: z.number().int().min(1).max(50),
    specialInstructions: z.string().max(500).optional()
  })).min(1).max(100),
  subtotal: z.number().min(0),
  deliveryFee: z.number().min(0),
  tax: z.number().min(0),
  discount: z.number().min(0).optional(),
  total: z.number().min(0),
  paymentMethod: z.enum(['momo', 'card', 'cash']),
  deliveryAddress: z.object({
    street: z.string().min(1).max(500),
    city: z.string().min(1).max(100),
    landmark: z.string().max(500).optional(),
    lat: z.number().optional(),
    lng: z.number().optional()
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
  driverId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180)
});

export const offerActionSchema = z.object({
  offerId: z.string().min(1),
  driverId: z.string().min(1)
});

export const sendOtpSchema = z.object({
  phone: z.string().min(10).max(15).regex(/^\+?[0-9]+$/)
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
