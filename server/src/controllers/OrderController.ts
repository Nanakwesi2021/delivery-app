import { Response } from 'express';
import { OrderService, OrderError } from '../services/OrderService';
import { PricingError, priceOrder } from '../services/PricingService';
import { AuthenticatedRequest } from '../middleware/auth';
import { userRow } from '../database/db';
import { AccountError } from '../services/AccountService';

function sendError(res: Response, err: any, fallback: string) {
  if (err instanceof OrderError || err instanceof AccountError) {
    res.status(err.status).json({ error: err.message });
  } else if (err instanceof PricingError) {
    res.status(400).json({ error: err.message });
  } else {
    console.error('[Orders]', err?.message || err);
    res.status(400).json({ error: fallback });
  }
}

export class OrderController {
  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const row = await userRow(user.id);
      if (!row) {
        res.status(401).json({ error: 'Your account was not found. Please sign in again.' });
        return;
      }
      const order = await OrderService.createOrder({ id: row.id, name: row.name, phone: row.phone }, req.body);
      res.status(201).json(order);
    } catch (err) {
      sendError(res, err, 'Failed to create order.');
    }
  }

  /** Price a cart without creating an order (used to show the real total at checkout). */
  static async quote(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { lineItems, ...totals } = await priceOrder(req.body.items, req.body.promoCode);
      await OrderService.checkPromo(req.user!.id, totals.promoCode);
      res.json({ ...totals, itemCount: lineItems.reduce((s, l) => s + l.quantity, 0) });
    } catch (err) {
      sendError(res, err, 'Could not price this cart.');
    }
  }

  static async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.json(await OrderService.getOrdersFor(req.user!));
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await OrderService.getOrderById(String(req.params.id));
      if (!order || !OrderService.canView(req.user!, order)) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json(order);
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static async updateStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await OrderService.updateOrderStatus(String(req.params.id), req.body.status, req.user!);
      res.json(order);
    } catch (err) {
      sendError(res, err, 'Failed to update order status.');
    }
  }

  static async cancelByCustomer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await OrderService.updateOrderStatus(String(req.params.id), 'cancelled', req.user!);
      res.json(order);
    } catch (err) {
      sendError(res, err, 'Could not cancel this order.');
    }
  }

  static async rateCustomer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await OrderService.rateCustomer(String(req.params.id), req.user!.id, req.body.stars);
      res.json({ success: true });
    } catch (err) {
      sendError(res, err, 'Could not save your rating.');
    }
  }

  static async unassignRider(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.json(await OrderService.unassignRider(String(req.params.id), req.user!));
    } catch (err) {
      sendError(res, err, 'Could not remove the rider.');
    }
  }

  static async refund(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.json(await OrderService.refund(String(req.params.id), req.body.manual, req.user!));
    } catch (err) {
      sendError(res, err, 'Could not refund this order.');
    }
  }

  static async togglePrepChecklist(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await OrderService.toggleItemPrepChecklist(String(req.params.id), req.body.itemIndex);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json(order);
    } catch {
      res.status(400).json({ error: 'Failed to update prep checklist.' });
    }
  }
}
