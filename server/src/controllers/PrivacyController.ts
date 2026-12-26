import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { many } from '../database/db';
import { listContacts, listGroups, listNotifications, walletTransactions, getBusiness, customerRating } from '../services/AccountService';
import { listGiftCards } from '../services/GiftCardService';
import { myGroupCarts } from '../services/GroupCartService';
import { listShoppingLists } from '../services/ShoppingListService';
import { eraseAccount } from '../services/ErasureService';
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

      if (req.user.role === 'admin' || req.user.role === 'kitchen') {
        res.status(403).json({ error: 'Staff accounts are closed by FreshBite operations.' });
        return;
      }
      const refusal = await eraseAccount(req.user);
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
