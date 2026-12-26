import { Response } from 'express';
import { DispatchService, OfferError } from '../services/DispatchService';
import { driverEarnings, driverProfileRow, patchDriverProfile } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { normalizeGhanaPhone } from '../services/AuthService';

/** Drivers act only as themselves; admins may name a driver. */
const driverIdFor = (req: AuthenticatedRequest, requested?: string) =>
  req.user!.role === 'admin' && requested ? requested : req.user!.id;

export class DriverController {
  static async getOffers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const driverId = driverIdFor(req, String(req.params.driverId));
      if (req.user!.role === 'driver' && req.params.driverId !== 'me' && req.params.driverId !== req.user!.id) {
        res.status(403).json({ error: 'You can only see your own offers.' });
        return;
      }
      res.json(await DispatchService.getLiveOffersForDriver(driverId));
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static async getStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const dp = await driverProfileRow(req.user!.id);
    if (!dp) {
      res.status(404).json({ error: 'Driver profile not found.' });
      return;
    }
    const money = await driverEarnings(req.user!.id);
    res.json({
      isOnline: dp.is_online,
      todayEarnings: money.today,
      deliveriesToday: money.deliveriesToday,
      owedGhs: money.owed,
      cashHeldGhs: money.cashHeld,
      momoNumber: dp.momo_number || '',
      licenseNumber: dp.license_number || '',
      completedDeliveries: dp.completed_deliveries || 0,
      rating: dp.rating,
      vehicleType: dp.vehicle_type,
      vehiclePlate: dp.vehicle_plate
    });
  }

  /** Riders may change where they are paid; ops sees the new number on their card. */
  static async updatePayoutNumber(req: AuthenticatedRequest, res: Response): Promise<void> {
    const phone = normalizeGhanaPhone(req.body.momoNumber);
    const dp = await driverProfileRow(req.user!.id);
    if (!phone || !dp) {
      res.status(400).json({ error: 'Enter a valid Ghana mobile number.' });
      return;
    }
    await patchDriverProfile(req.user!.id, { momo_number: phone });
    res.json({ momoNumber: phone });
  }

  static async acceptOffer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await DispatchService.acceptOffer(req.body.offerId, req.user!.id);
      res.json(order);
    } catch (err: any) {
      if (!(err instanceof OfferError)) console.error('[Dispatch] accept failed:', err?.message);
      res.status(409).json({ error: err instanceof OfferError ? err.message : 'Failed to accept offer.' });
    }
  }

  static async declineOffer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await DispatchService.declineOffer(req.body.offerId, req.user!.id);
      res.json({ success: true });
    } catch {
      res.status(400).json({ error: 'Failed to decline offer.' });
    }
  }

  static async updateLocation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { lat, lng } = req.body;
      await DispatchService.updateDriverLocation(req.user!.id, lat, lng);
      res.json({ success: true });
    } catch {
      res.status(400).json({ error: 'Failed to update location.' });
    }
  }

  static async toggleOnline(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { isOnline } = req.body;
      await patchDriverProfile(req.user!.id, { is_online: Boolean(isOnline) });
      if (isOnline) await DispatchService.sweep();
      res.json({ success: true, isOnline });
    } catch {
      res.status(400).json({ error: 'Failed to update online status.' });
    }
  }
}
