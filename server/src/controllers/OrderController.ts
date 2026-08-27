import { Request, Response } from 'express';
import { OrderService } from '../services/OrderService';

export class OrderController {
  static create(req: Request, res: Response): void {
    try {
      const order = OrderService.createOrder(req.body);
      res.status(201).json(order);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  static getAll(req: Request, res: Response): void {
    try {
      const orders = OrderService.getAllOrders();
      res.json(orders);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static getById(req: Request, res: Response): void {
    try {
      const id = String(req.params.id);
      const order = OrderService.getOrderById(id);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      res.json(order);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static updateStatus(req: Request, res: Response): void {
    try {
      const id = String(req.params.id);
      const { status, triggeredBy } = req.body;
      const order = OrderService.updateOrderStatus(id, status, triggeredBy);
      res.json(order);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  static togglePrepChecklist(req: Request, res: Response): void {
    try {
      const id = String(req.params.id);
      const { itemIndex } = req.body;
      const order = OrderService.toggleItemPrepChecklist(id, itemIndex);
      res.json(order);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }
}
