import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { OrderController } from '../controllers/OrderController';
import { MenuController } from '../controllers/MenuController';
import { DriverController } from '../controllers/DriverController';
import { db } from '../database/db';

export const apiRouter = Router();

// Health Check
apiRouter.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'FreshBite Logistics API', timestamp: new Date().toISOString() });
});

// Authentication & Sign Up
apiRouter.post('/auth/signup/customer', AuthController.signupCustomer);
apiRouter.post('/auth/signup/driver', AuthController.signupDriver);
apiRouter.post('/auth/login', AuthController.login);
apiRouter.post('/auth/verify-otp', AuthController.verifyOtp);
apiRouter.get('/auth/me', AuthController.getMe);

// Menu Catalog & Ghost Kitchen Stock
apiRouter.get('/menu', MenuController.getAll);
apiRouter.post('/menu', MenuController.add);
apiRouter.put('/menu/:id', MenuController.edit);
apiRouter.delete('/menu/:id', MenuController.delete);
apiRouter.post('/menu/:id/toggle', MenuController.toggle);

// Orders & Lifecycle
apiRouter.get('/orders', OrderController.getAll);
apiRouter.get('/orders/:id', OrderController.getById);
apiRouter.post('/orders', OrderController.create);
apiRouter.patch('/orders/:id/status', OrderController.updateStatus);
apiRouter.post('/orders/:id/prep-checklist', OrderController.togglePrepChecklist);

// Driver Operations
apiRouter.get('/drivers/:driverId/offers', DriverController.getOffers);
apiRouter.post('/drivers/offers/accept', DriverController.acceptOffer);
apiRouter.post('/drivers/offers/decline', DriverController.declineOffer);
apiRouter.post('/drivers/location', DriverController.updateLocation);
apiRouter.post('/drivers/online', DriverController.toggleOnline);

// Admin Analytics & Fleet Overview
apiRouter.get('/admin/overview', (req, res) => {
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
