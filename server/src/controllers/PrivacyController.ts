import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { anonymiseOrders, driverEarnings, many, one, run, tx } from '../database/db';
import { disconnectUser } from '../realtime';
import { deleteAccountData, listContacts, listGroups, listNotifications, walletTransactions, getBusiness, customerRating } from '../services/AccountService';
import { listGiftCards } from '../services/GiftCardService';
import { myGroupCarts } from '../services/GroupCartService';
import { listShoppingLists } from '../services/ShoppingListService';
import { SupportService } from '../services/SupportService';

export class PrivacyController {
  static async getMyData(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const profile = await (await import('../services/AuthService')).AuthService.getUserProfile(req.user.id);
      if (!profile) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      // The rider's score for one delivery is left out: next to the rider's id it would say who gave it.
      const orders = (await many('SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC', [req.user.id])).map(
        ({ customer_rating: _omit, ...o }) => o
      );

      const isCustomer = req.user.role === 'customer';
      res.json({
        profile,
        orders,
        ...(isCustomer
          ? {
              people: await listContacts(req.user.id),
              savedGroups: await listGroups(req.user.id),
              business: await getBusiness(req.user.id),
              wallet: await walletTransactions(req.user.id),
              inbox: await listNotifications(req.user.id),
              giftCards: await listGiftCards(req.user.id),
              groupCheckouts: await myGroupCarts(req.user.id),
              shoppingLists: await listShoppingLists(req.user.id),
              ratingFromRiders: await customerRating(req.user.id),
              supportRequests: await SupportService.listForUser(req.user.id)
            }
          : {}),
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
      if (req.user.role === 'admin' || req.user.role === 'kitchen') {
        res.status(403).json({ error: 'Staff accounts are closed by FreshBite operations.' });
        return;
      }
      const role = req.user.role;
      const column = role === 'driver' ? 'driver_id' : 'customer_id';
      const refusal = await tx(async (): Promise<string | null> => {
        if (await one(`SELECT id FROM orders WHERE ${column} = $1 AND status NOT IN ('delivered', 'cancelled') LIMIT 1`, [userId])) {
          return 'You have an order in progress. You can delete your account once it is delivered or cancelled.';
        }
        if (role === 'driver' && (await driverEarnings(userId)).owed > 0) {
          return 'You still have earnings to be paid. Ask operations to settle them first.';
        }
        if (role === 'customer') await anonymiseOrders(userId);
        await deleteAccountData(userId);
        await run('DELETE FROM users WHERE id = $1', [userId]); // takes the profile with it
        disconnectUser(userId);
        return null;
      });
      if (refusal) {
        res.status(409).json({ error: refusal });
        return;
      }

      res.json({
        success: true,
        message: 'Your account and personal data have been deleted per Ghana Data Protection Act 2012 (Act 843).'
      });
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }
}
