import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { OrderController } from '../controllers/OrderController';
import { MenuController, PUBLIC_CACHE } from '../controllers/MenuController';
import { DriverController } from '../controllers/DriverController';
import { PaymentController } from '../controllers/PaymentController';
import { PrivacyController } from '../controllers/PrivacyController';
import { requireAuth, requireRole, wrap } from '../middleware/auth';
import { validate, driverSignupSchema, loginSchema, otpSchema, sendOtpSchema, createOrderSchema, updateOrderStatusSchema, menuItemSchema, driverLocationSchema, offerActionSchema, initPaymentSchema, phoneSignupSchema, profileUpdateSchema, kitchenStatusSchema, driverOnlineSchema, prepChecklistSchema, quoteSchema, refundSchema, adminSettingsSchema, payoutNumberSchema, customerRatingSchema } from '../middleware/validate';
import { exportStore, setSetting, storageStatus } from '../database/db';
import { analytics, customerDirectory, overview } from '../services/ReportService';
import { OtpService } from '../services/OtpService';
import { OrderService } from '../services/OrderService';
import { PaystackService } from '../services/PaystackService';
import { getDeliveryFee, PROMO_CODES } from '../services/PricingService';
import { backupHealth } from '../backup/backup';
import { emit, isDraining } from '../realtime';
import { cached, forget } from '../shared';
import { KITCHEN, MAX_DELIVERY_KM } from '../services/GeoService';
import { DispatchService } from '../services/DispatchService';
import { accountRouter } from './accountRoutes';
import { supportContacts } from '../services/SupportService';
import { referralAmounts } from '../services/AccountService';

export const apiRouter = Router();

// Health Check (public)
apiRouter.get('/health', wrap(async (_req, res) => {
  const storage = await storageStatus();
  res.status(storage.ok && !isDraining() ? 200 : 503).json({
    status: isDraining() ? 'stopping' : storage.ok ? 'ok' : 'storage_failing',
    service: 'FreshBite Logistics API',
    timestamp: new Date().toISOString()
  });
}));

// Public storefront config: what the customer app needs before sign-in.
apiRouter.get('/config', wrap(async (_req, res) => {
  res.set('Cache-Control', PUBLIC_CACHE);
  res.json(await cached('config', 30, async () => ({
    kitchenOpen: await OrderService.isKitchenOpen(),
    deliveryFeeGhs: await getDeliveryFee(),
    onlinePayments: PaystackService.isConfigured(),
    paymentsTestMode: PaystackService.isMockMode() || (process.env.PAYSTACK_SECRET_KEY || '').startsWith('sk_test_'),
    promoCodes: Object.keys(PROMO_CODES),
    kitchen: KITCHEN,
    maxDeliveryKm: MAX_DELIVERY_KM,
    support: supportContacts(),
    referral: referralAmounts()
  })));
}));

// Customer account features (wallet, inbox, people, groups, business, referrals, help)
apiRouter.use(accountRouter);

// Kitchen open/closed switch
apiRouter.post('/kitchen/status', requireAuth, requireRole('kitchen', 'admin'), validate(kitchenStatusSchema), wrap(async (req, res) => {
  await setSetting('kitchen_open', req.body.isOpen);
  forget('config');
  emit(null, 'KITCHEN_STATUS', { isOpen: req.body.isOpen });
  res.json({ isOpen: req.body.isOpen });
}));

// Authentication & Sign Up (public)
apiRouter.post('/auth/signup/driver', requireAuth, requireRole('customer'), validate(driverSignupSchema), AuthController.signupDriver);
apiRouter.post('/auth/login', validate(loginSchema), AuthController.login);
apiRouter.post('/auth/send-otp', validate(sendOtpSchema), AuthController.sendOtp);
apiRouter.post('/auth/verify-otp', validate(otpSchema), AuthController.verifyOtp);
apiRouter.post('/auth/signup/phone', validate(phoneSignupSchema), AuthController.signupWithPhone);
apiRouter.get('/auth/me', requireAuth, AuthController.getMe);
apiRouter.patch('/auth/me', requireAuth, validate(profileUpdateSchema), AuthController.updateMe);

// Menu Catalog (GET is public, mutations require kitchen/admin)
apiRouter.get('/menu', MenuController.getAll);
apiRouter.post('/menu', requireAuth, requireRole('kitchen', 'admin'), validate(menuItemSchema), MenuController.add);
apiRouter.put('/menu/:id', requireAuth, requireRole('kitchen', 'admin'), validate(menuItemSchema), MenuController.edit);
apiRouter.delete('/menu/:id', requireAuth, requireRole('kitchen', 'admin'), MenuController.delete);
apiRouter.post('/menu/:id/toggle', requireAuth, requireRole('kitchen', 'admin'), MenuController.toggle);

// Orders & Lifecycle (authenticated)
apiRouter.get('/orders', requireAuth, OrderController.getAll);
apiRouter.get('/orders/:id', requireAuth, OrderController.getById);
apiRouter.post('/orders', requireAuth, requireRole('customer'), validate(createOrderSchema), OrderController.create);
apiRouter.post('/orders/quote', requireAuth, requireRole('customer'), validate(quoteSchema), OrderController.quote);
apiRouter.post('/orders/:id/cancel', requireAuth, requireRole('customer'), OrderController.cancelByCustomer);
apiRouter.patch('/orders/:id/status', requireAuth, requireRole('kitchen', 'driver', 'admin'), validate(updateOrderStatusSchema), OrderController.updateStatus);
apiRouter.post('/orders/:id/prep-checklist', requireAuth, requireRole('kitchen', 'admin'), validate(prepChecklistSchema), OrderController.togglePrepChecklist);

apiRouter.post('/orders/:id/rate-customer', requireAuth, requireRole('driver'), validate(customerRatingSchema), OrderController.rateCustomer);
apiRouter.post('/orders/:id/unassign', requireAuth, requireRole('admin'), OrderController.unassignRider);
apiRouter.post('/orders/:id/refund', requireAuth, requireRole('admin'), validate(refundSchema), OrderController.refund);

// Payments (Paystack)
apiRouter.post('/payments/initialize', requireAuth, requireRole('customer'), validate(initPaymentSchema), PaymentController.initializePayment);
apiRouter.get('/payments/verify/:reference', requireAuth, PaymentController.verifyPayment);
apiRouter.post('/payments/webhook', wrap(PaymentController.handleWebhook));

// Driver Operations (authenticated, driver role)
apiRouter.get('/drivers/:driverId/offers', requireAuth, requireRole('driver', 'admin'), DriverController.getOffers);
apiRouter.post('/drivers/offers/accept', requireAuth, requireRole('driver'), validate(offerActionSchema), DriverController.acceptOffer);
apiRouter.post('/drivers/offers/decline', requireAuth, requireRole('driver'), validate(offerActionSchema), DriverController.declineOffer);
apiRouter.post('/drivers/location', requireAuth, requireRole('driver'), validate(driverLocationSchema), DriverController.updateLocation);
apiRouter.post('/drivers/online', requireAuth, requireRole('driver'), validate(driverOnlineSchema), DriverController.toggleOnline);
apiRouter.get('/drivers/me/status', requireAuth, requireRole('driver'), wrap(DriverController.getStatus));
apiRouter.put('/drivers/me/payout-number', requireAuth, requireRole('driver'), validate(payoutNumberSchema), wrap(DriverController.updatePayoutNumber));

// Privacy & Data Rights (Ghana Act 843)
apiRouter.get('/privacy/my-data', requireAuth, PrivacyController.getMyData);
apiRouter.post('/privacy/delete-account', requireAuth, PrivacyController.deleteMyAccount);

// Live fleet map for ops
apiRouter.get('/admin/fleet', requireAuth, requireRole('admin'), wrap(async (_req, res) => {
  res.json(await DispatchService.getFleet());
}));

// Admin Analytics (authenticated, admin role)
apiRouter.get('/admin/overview', requireAuth, requireRole('admin'), wrap(async (_req, res) => {
  res.json({ ...(await overview()), kitchenBranch: 'Osu Central Ghost Kitchen' });
}));

apiRouter.get('/admin/analytics', requireAuth, requireRole('admin'), wrap(async (_req, res) => {
  res.json(await analytics());
}));

apiRouter.get('/admin/customers', requireAuth, requireRole('admin'), wrap(async (req, res) => {
  res.json(await customerDirectory(String(req.query.q || '')));
}));

const adminSettings = async () => ({
  deliveryFeeGhs: await getDeliveryFee(),
  maxDeliveryKm: MAX_DELIVERY_KM,
  payments: PaystackService.isMockMode() ? 'mock' : !PaystackService.isConfigured() ? 'off' : (process.env.PAYSTACK_SECRET_KEY || '').startsWith('sk_live_') ? 'live' : 'test',
  sms: process.env.ARKESEL_API_KEY ? 'on' : OtpService.isDevMode() ? 'log' : 'off',
  storage: await storageStatus(),
  backup: await backupHealth()
});

apiRouter.get('/admin/settings', requireAuth, requireRole('admin'), wrap(async (_req, res) => {
  res.json(await adminSettings());
}));

apiRouter.put('/admin/settings', requireAuth, requireRole('admin'), validate(adminSettingsSchema), wrap(async (req, res) => {
  await setSetting('delivery_fee_ghs', req.body.deliveryFeeGhs);
  forget('config');
  emit(null, 'CONFIG_CHANGED');
  res.json(await adminSettings());
}));

/** Full copy of the data for safe keeping. Password hashes are left out. */
apiRouter.get('/admin/export', requireAuth, requireRole('admin'), wrap(async (_req, res) => {
  res.json(await exportStore());
}));

apiRouter.use((_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});
