import { Request, Response } from 'express';
import { DispatchService } from '../services/DispatchService';
import { db } from '../database/db';

export class DriverController {
  static getOffers(req: Request, res: Response): void {
    try {
      const driverId = String(req.params.driverId);
      const offers = db.prepare(`
        SELECT * FROM driver_offers WHERE driver_id = ? AND status = 'pending' AND expires_at > datetime('now')
      `).all(driverId);
      res.json(offers);
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static acceptOffer(req: Request, res: Response): void {
    try {
      const { offerId, driverId } = req.body;
      const order = DispatchService.acceptOffer(offerId, driverId);
      res.json(order);
    } catch {
      res.status(400).json({ error: 'Failed to accept offer.' });
    }
  }

  static declineOffer(req: Request, res: Response): void {
    try {
      const { offerId, driverId } = req.body;
      DispatchService.declineOffer(offerId, driverId);
      res.json({ success: true });
    } catch {
      res.status(400).json({ error: 'Failed to decline offer.' });
    }
  }

  static updateLocation(req: Request, res: Response): void {
    try {
      const { driverId, lat, lng } = req.body;
      DispatchService.updateDriverLocation(driverId, lat, lng);
      res.json({ success: true });
    } catch {
      res.status(400).json({ error: 'Failed to update location.' });
    }
  }

  static toggleOnline(req: Request, res: Response): void {
    try {
      const { driverId, isOnline } = req.body;
      db.prepare('UPDATE driver_profiles SET is_online = ? WHERE user_id = ?').run(isOnline ? 1 : 0, driverId);
      res.json({ success: true, isOnline });
    } catch {
      res.status(400).json({ error: 'Failed to update online status.' });
    }
  }
}
