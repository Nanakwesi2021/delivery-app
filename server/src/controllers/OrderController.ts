import { Response } from 'express';
import { OrderService, OrderError } from '../services/OrderService';
import { PricingError, priceOrder } from '../services/PricingService';
import { AuthenticatedRequest } from '../middleware/auth';
import { db } from '../database/db';

function sendError(res: Response, err: any, fallback: string) {
  if (err instanceof OrderError) {
    res.status(err.status).json({ error: err.message });
  } else if (err instanceof PricingError) {
    res.status(400).json({ error: err.message });
  } else {
    console.error('[Orders]', err?.message || err);
    res.status(400).json({ error: fallback });
  }
}

export class OrderController {
  static create(req: AuthenticatedRequest, res: Response): void {
    try {
      const user = req.user!;
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as any;
      if (!row) {
        res.status(401).json({ error: 'Your account was not found. Please sign in again.' });
        return;
      }
      const order = OrderService.createOrder({ id: row.id, name: row.name, phone: row.phone }, req.body);
      res.status(201).json(order);
    } catch (err) {
      sendError(res, err, 'Failed to create order.');
    }
  }

  /** Price a cart without creating an order (used to show the real total at checkout). */
  static quote(req: AuthenticatedRequest, res: Response): void {
    try {
      const { lineItems, ...totals } = priceOrder(req.body.items || [], req.body.promoCode);
      res.json({ ...totals, itemCount: lineItems.reduce((s, l) => s + l.quantity, 0) });
    } catch (err) {
      sendError(res, err, 'Could not price this cart.');
    }
  }

  static getAll(req: AuthenticatedRequest, res: Response): void {
    try {
      res.json(OrderService.getOrdersFor(req.user!));
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static getById(req: AuthenticatedRequest, res: Response): void {
    try {
      const order = OrderService.getOrderById(String(req.params.id));
      if (!order || !OrderService.canView(req.user!, order)) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json(order);
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static updateStatus(req: AuthenticatedRequest, res: Response): void {
    try {
      const order = OrderService.updateOrderStatus(String(req.params.id), req.body.status, req.user!);
      res.json(order);
    } catch (err) {
      sendError(res, err, 'Failed to update order status.');
    }
  }

  static cancelByCustomer(req: AuthenticatedRequest, res: Response): void {
    try {
      const order = OrderService.updateOrderStatus(String(req.params.id), 'cancelled', req.user!);
      res.json(order);
    } catch (err) {
      sendError(res, err, 'Could not cancel this order.');
    }
  }

  static togglePrepChecklist(req: AuthenticatedRequest, res: Response): void {
    try {
      const order = OrderService.toggleItemPrepChecklist(String(req.params.id), req.body.itemIndex);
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
