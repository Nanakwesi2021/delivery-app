import { Response } from 'express';
import { DispatchService } from '../services/DispatchService';
import { db } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';

/** Drivers act only as themselves; admins may name a driver. */
const driverIdFor = (req: AuthenticatedRequest, requested?: string) =>
  req.user!.role === 'admin' && requested ? requested : req.user!.id;

export class DriverController {
  static getOffers(req: AuthenticatedRequest, res: Response): void {
    try {
      const driverId = driverIdFor(req, String(req.params.driverId));
      if (req.user!.role === 'driver' && req.params.driverId !== 'me' && req.params.driverId !== req.user!.id) {
        res.status(403).json({ error: 'You can only see your own offers.' });
        return;
      }
      res.json(DispatchService.getLiveOffersForDriver(driverId));
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static getStatus(req: AuthenticatedRequest, res: Response): void {
    const dp = db.prepare('SELECT * FROM driver_profiles WHERE user_id = ?').get(req.user!.id) as any;
    if (!dp) {
      res.status(404).json({ error: 'Driver profile not found.' });
      return;
    }
    res.json({
      isOnline: Boolean(dp.is_online),
      todayEarnings: dp.today_earnings || 0,
      completedDeliveries: dp.completed_deliveries || 0,
      rating: dp.rating,
      vehicleType: dp.vehicle_type,
      vehiclePlate: dp.vehicle_plate
    });
  }

  static acceptOffer(req: AuthenticatedRequest, res: Response): void {
    try {
      const order = DispatchService.acceptOffer(req.body.offerId, req.user!.id);
      res.json(order);
    } catch (err: any) {
      res.status(409).json({ error: err?.message || 'Failed to accept offer.' });
    }
  }

  static declineOffer(req: AuthenticatedRequest, res: Response): void {
    try {
      DispatchService.declineOffer(req.body.offerId, req.user!.id);
      res.json({ success: true });
    } catch {
      res.status(400).json({ error: 'Failed to decline offer.' });
    }
  }

  static updateLocation(req: AuthenticatedRequest, res: Response): void {
    try {
      const { lat, lng } = req.body;
      DispatchService.updateDriverLocation(req.user!.id, lat, lng);
      res.json({ success: true });
    } catch {
      res.status(400).json({ error: 'Failed to update location.' });
    }
  }

  static toggleOnline(req: AuthenticatedRequest, res: Response): void {
    try {
      const { isOnline } = req.body;
      db.prepare('UPDATE driver_profiles SET is_online = ? WHERE user_id = ?').run(isOnline ? 1 : 0, req.user!.id);
      if (isOnline) DispatchService.sweep();
      res.json({ success: true, isOnline });
    } catch {
      res.status(400).json({ error: 'Failed to update online status.' });
    }
  }
}
