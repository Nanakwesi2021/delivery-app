import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { db } from '../database/db';

export class PrivacyController {
  static async getMyData(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const profile = (await import('../services/AuthService')).AuthService.getUserProfile(req.user.id);
      if (!profile) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const orders = db.prepare('SELECT * FROM orders WHERE customer_id = ?').all(req.user.id);

      res.json({
        profile,
        orders,
        exportedAt: new Date().toISOString(),
        notice: 'This is a copy of all personal data FreshBite holds about you, per Ghana Data Protection Act 2012 (Act 843).'
      });
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static async deleteMyAccount(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { confirmation } = req.body;
      if (confirmation !== 'DELETE MY ACCOUNT') {
        res.status(400).json({ error: 'Please confirm deletion by sending { "confirmation": "DELETE MY ACCOUNT" }.' });
        return;
      }

      const userId = req.user.id;

      db.prepare('DELETE FROM customer_profiles WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM driver_profiles WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM vendor_profiles WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM users WHERE id = ?').run(userId);

      res.json({
        success: true,
        message: 'Your account and personal data have been deleted per Ghana Data Protection Act 2012 (Act 843).'
      });
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }
}
