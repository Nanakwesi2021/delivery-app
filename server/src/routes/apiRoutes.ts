import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { OrderController } from '../controllers/OrderController';
import { MenuController } from '../controllers/MenuController';
import { DriverController } from '../controllers/DriverController';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate, customerSignupSchema, driverSignupSchema, loginSchema, otpSchema, createOrderSchema, updateOrderStatusSchema, menuItemSchema, driverLocationSchema, offerActionSchema } from '../middleware/validate';
import { db } from '../database/db';

export const apiRouter = Router();

// Health Check (public)
apiRouter.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'FreshBite Logistics API', timestamp: new Date().toISOString() });
});

// Authentication & Sign Up (public)
apiRouter.post('/auth/signup/customer', validate(customerSignupSchema), AuthController.signupCustomer);
apiRouter.post('/auth/signup/driver', validate(driverSignupSchema), AuthController.signupDriver);
apiRouter.post('/auth/login', validate(loginSchema), AuthController.login);
apiRouter.post('/auth/verify-otp', validate(otpSchema), AuthController.verifyOtp);
apiRouter.get('/auth/me', requireAuth, AuthController.getMe);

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
apiRouter.patch('/orders/:id/status', requireAuth, requireRole('kitchen', 'driver', 'admin'), validate(updateOrderStatusSchema), OrderController.updateStatus);
apiRouter.post('/orders/:id/prep-checklist', requireAuth, requireRole('kitchen', 'admin'), OrderController.togglePrepChecklist);

// Driver Operations (authenticated, driver role)
apiRouter.get('/drivers/:driverId/offers', requireAuth, requireRole('driver', 'admin'), DriverController.getOffers);
apiRouter.post('/drivers/offers/accept', requireAuth, requireRole('driver'), validate(offerActionSchema), DriverController.acceptOffer);
apiRouter.post('/drivers/offers/decline', requireAuth, requireRole('driver'), validate(offerActionSchema), DriverController.declineOffer);
apiRouter.post('/drivers/location', requireAuth, requireRole('driver'), validate(driverLocationSchema), DriverController.updateLocation);
apiRouter.post('/drivers/online', requireAuth, requireRole('driver'), DriverController.toggleOnline);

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
