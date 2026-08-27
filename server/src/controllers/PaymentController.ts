import { Request, Response } from 'express';
import { PaystackService } from '../services/PaystackService';
import { db } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { io } from '../index';

export class PaymentController {
  static async initializePayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { orderId, callbackUrl } = req.body;
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      if (order.customer_id !== req.user.id) {
        res.status(403).json({ error: 'You can only pay for your own orders.' });
        return;
      }

      if (order.payment_status === 'paid') {
        res.status(400).json({ error: 'Order has already been paid.' });
        return;
      }

      const reference = PaystackService.generateReference();

      const result = await PaystackService.initializeTransaction({
        email: req.user.email,
        amount: order.total,
        reference,
        callbackUrl,
        metadata: {
          orderId: order.id,
          orderNumber: order.order_number,
          customerId: req.user.id
        },
        channels: order.payment_method === 'momo' ? ['mobile_money'] : ['card', 'mobile_money']
      });

      db.prepare('UPDATE orders SET payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(reference, orderId);

      res.json({
        authorizationUrl: result.data.authorization_url,
        accessCode: result.data.access_code,
        reference: result.data.reference
      });
    } catch {
      res.status(400).json({ error: 'Failed to initialize payment.' });
    }
  }

  static async chargeMomo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { orderId, momoNumber, momoProvider } = req.body;
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      if (order.customer_id !== req.user.id) {
        res.status(403).json({ error: 'You can only pay for your own orders.' });
        return;
      }

      const reference = PaystackService.generateReference();

      const result = await PaystackService.chargeMobileMoney({
        email: req.user.email,
        amount: order.total,
        reference,
        momoProvider: momoProvider || 'mtn',
        momoNumber,
        metadata: {
          orderId: order.id,
          orderNumber: order.order_number,
          customerId: req.user.id
        }
      });

      res.json({
        reference: result.data.reference,
        status: result.data.status,
        displayText: result.data.display_text
      });
    } catch {
      res.status(400).json({ error: 'Failed to initiate mobile money payment.' });
    }
  }

  static async verifyPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { reference } = req.params;

      const result = await PaystackService.verifyTransaction(reference);

      if (result.data.status === 'success') {
        const orderId = result.data.metadata?.orderId;
        if (orderId) {
          db.prepare('UPDATE orders SET payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run('paid', orderId);

          if (io) {
            io.to('room:kitchen').emit('PAYMENT_CONFIRMED', { orderId, reference });
            io.to('room:admin').emit('PAYMENT_CONFIRMED', { orderId, reference });
          }
        }

        res.json({ verified: true, status: 'success', reference });
      } else {
        res.json({ verified: false, status: result.data.status, reference });
      }
    } catch {
      res.status(400).json({ error: 'Failed to verify payment.' });
    }
  }

  static async handleWebhook(req: Request, res: Response): Promise<void> {
    const signature = req.headers['x-paystack-signature'] as string;
    const body = JSON.stringify(req.body);

    if (!PaystackService.verifyWebhookSignature(body, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const event = req.body;

    if (event.event === 'charge.success') {
      const { reference, metadata } = event.data;
      const orderId = metadata?.orderId;

      if (orderId) {
        db.prepare('UPDATE orders SET payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run('paid', orderId);

        if (io) {
          io.to('room:kitchen').emit('PAYMENT_CONFIRMED', { orderId, reference });
          io.to('room:admin').emit('PAYMENT_CONFIRMED', { orderId, reference });
          if (metadata?.customerId) {
            io.to(`room:customer_${metadata.customerId}`).emit('PAYMENT_CONFIRMED', { orderId, reference });
          }
        }
      }
    }

    res.status(200).json({ received: true });
  }
}
