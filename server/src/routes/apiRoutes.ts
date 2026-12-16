import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { OrderController } from '../controllers/OrderController';
import { MenuController } from '../controllers/MenuController';
import { DriverController } from '../controllers/DriverController';
import { PaymentController } from '../controllers/PaymentController';
import { PrivacyController } from '../controllers/PrivacyController';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate, customerSignupSchema, driverSignupSchema, loginSchema, otpSchema, sendOtpSchema, createOrderSchema, updateOrderStatusSchema, menuItemSchema, driverLocationSchema, offerActionSchema, initPaymentSchema, chargeMomoSchema, phoneSignupSchema, profileUpdateSchema, kitchenStatusSchema, driverOnlineSchema, prepChecklistSchema } from '../middleware/validate';
import { db, setSetting } from '../database/db';
import { OrderService } from '../services/OrderService';
import { PaystackService } from '../services/PaystackService';
import { getDeliveryFee, PROMO_CODES } from '../services/PricingService';
import { io } from '../realtime';
import { KITCHEN } from '../services/GeoService';
import { DispatchService } from '../services/DispatchService';
import { accountRouter } from './accountRoutes';
import { supportContacts } from '../services/SupportService';
import { referralAmounts } from '../services/AccountService';

export const apiRouter = Router();

// Health Check (public)
apiRouter.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'FreshBite Logistics API', timestamp: new Date().toISOString() });
});

// Public storefront config: what the customer app needs before sign-in.
apiRouter.get('/config', (req, res) => {
  res.json({
    kitchenOpen: OrderService.isKitchenOpen(),
    deliveryFeeGhs: getDeliveryFee(),
    onlinePayments: PaystackService.isConfigured(),
    paymentsTestMode: PaystackService.isMockMode() || (process.env.PAYSTACK_SECRET_KEY || '').startsWith('sk_test_'),
    promoCodes: Object.keys(PROMO_CODES),
    kitchen: KITCHEN,
    support: supportContacts(),
    referral: referralAmounts()
  });
});

// Customer account features (wallet, inbox, people, groups, business, referrals, help)
apiRouter.use(accountRouter);

// Kitchen open/closed switch
apiRouter.post('/kitchen/status', requireAuth, requireRole('kitchen', 'admin'), validate(kitchenStatusSchema), (req, res) => {
  setSetting('kitchen_open', req.body.isOpen);
  if (io) io.emit('KITCHEN_STATUS', { isOpen: req.body.isOpen });
  res.json({ isOpen: req.body.isOpen });
});

// Authentication & Sign Up (public)
apiRouter.post('/auth/signup/customer', validate(customerSignupSchema), AuthController.signupCustomer);
apiRouter.post('/auth/signup/driver', validate(driverSignupSchema), AuthController.signupDriver);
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
apiRouter.post('/orders/quote', requireAuth, OrderController.quote);
apiRouter.post('/orders/:id/cancel', requireAuth, requireRole('customer'), OrderController.cancelByCustomer);
apiRouter.patch('/orders/:id/status', requireAuth, requireRole('kitchen', 'driver', 'admin'), validate(updateOrderStatusSchema), OrderController.updateStatus);
apiRouter.post('/orders/:id/prep-checklist', requireAuth, requireRole('kitchen', 'admin'), validate(prepChecklistSchema), OrderController.togglePrepChecklist);

// Payments (Paystack)
apiRouter.post('/payments/initialize', requireAuth, requireRole('customer'), validate(initPaymentSchema), PaymentController.initializePayment);
apiRouter.post('/payments/charge-momo', requireAuth, requireRole('customer'), validate(chargeMomoSchema), PaymentController.chargeMomo);
apiRouter.get('/payments/verify/:reference', requireAuth, PaymentController.verifyPayment);
apiRouter.post('/payments/webhook', PaymentController.handleWebhook);

// Driver Operations (authenticated, driver role)
apiRouter.get('/drivers/:driverId/offers', requireAuth, requireRole('driver', 'admin'), DriverController.getOffers);
apiRouter.post('/drivers/offers/accept', requireAuth, requireRole('driver'), validate(offerActionSchema), DriverController.acceptOffer);
apiRouter.post('/drivers/offers/decline', requireAuth, requireRole('driver'), validate(offerActionSchema), DriverController.declineOffer);
apiRouter.post('/drivers/location', requireAuth, requireRole('driver'), validate(driverLocationSchema), DriverController.updateLocation);
apiRouter.post('/drivers/online', requireAuth, requireRole('driver'), validate(driverOnlineSchema), DriverController.toggleOnline);
apiRouter.get('/drivers/me/status', requireAuth, requireRole('driver'), DriverController.getStatus);

// Privacy & Data Rights (Ghana Act 843)
apiRouter.get('/privacy/my-data', requireAuth, PrivacyController.getMyData);
apiRouter.post('/privacy/delete-account', requireAuth, PrivacyController.deleteMyAccount);

// Live fleet map for ops
apiRouter.get('/admin/fleet', requireAuth, requireRole('admin'), (req, res) => {
  res.json(DispatchService.getFleet());
});

// Admin Analytics (authenticated, admin role)
apiRouter.get('/admin/overview', requireAuth, requireRole('admin'), (req, res) => {
  const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as any).c;
  const totalRevenue = (db.prepare('SELECT SUM(total) as r FROM orders WHERE status = "delivered"').get() as any).r || 0;
  const activeOrders = (db.prepare('SELECT COUNT(*) as c FROM orders WHERE status NOT IN ("delivered", "cancelled")').get() as any).c;
  const onlineDrivers = (db.prepare('SELECT COUNT(*) as c FROM driver_profiles WHERE is_online = 1').get() as any).c;

  res.json({
    totalOrders,
    totalRevenue,
    activeOrders,
    onlineDrivers,
    kitchenBranch: 'Osu Central Ghost Kitchen'
  });
});
