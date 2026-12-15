import { Request, Response } from 'express';
import { PaystackService } from '../services/PaystackService';
import { OrderService } from '../services/OrderService';
import { db } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';

/** Paystack says a charge succeeded: only accept it if it paid this order's full amount in cedis. */
function applySuccessfulCharge(data: { reference: string; amount: number; currency: string; metadata?: any }) {
  const orderId = data.metadata?.orderId;
  if (!orderId) return { ok: false, reason: 'missing order' };
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!order) return { ok: false, reason: 'unknown order' };
  const expected = Math.round(order.total * 100);
  if (data.currency !== 'GHS' || Number(data.amount) < expected) {
    console.error(`[Payment] Amount mismatch for order ${order.order_number}: got ${data.amount} ${data.currency}, expected ${expected} GHS`);
    return { ok: false, reason: 'amount mismatch' };
  }
  OrderService.markPaid(orderId, data.reference);
  return { ok: true, orderId };
}

export class PaymentController {
  static async initializePayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { orderId, callbackUrl } = req.body;
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order || order.customer_id !== req.user!.id) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (order.payment_status === 'paid') {
        res.status(400).json({ error: 'Order has already been paid.' });
        return;
      }
      if (order.status === 'cancelled') {
        res.status(400).json({ error: 'This order was cancelled.' });
        return;
      }
      if (!PaystackService.isConfigured()) {
        res.status(503).json({ error: 'Online payment is not available right now. Please choose cash on delivery.' });
        return;
      }

      // Only allow redirecting back to our own site.
      const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);
      let safeCallback: string | undefined;
      try {
        if (callbackUrl && allowedOrigins.includes(new URL(callbackUrl).origin)) safeCallback = callbackUrl;
      } catch {
        safeCallback = undefined;
      }

      const reference = PaystackService.generateReference();
      const result = await PaystackService.initializeTransaction({
        email: req.user!.email,
        amount: order.total,
        reference,
        callbackUrl: safeCallback,
        metadata: { orderId: order.id, orderNumber: order.order_number, customerId: req.user!.id },
        channels: order.payment_method === 'momo' ? ['mobile_money'] : ['card']
      });

      res.json({
        authorizationUrl: result.data.authorization_url,
        accessCode: result.data.access_code,
        reference: result.data.reference
      });
    } catch (err: any) {
      console.error('[Payment] initialize failed:', err?.message);
      res.status(502).json({ error: 'We could not reach the payment provider. Please try again.' });
    }
  }

  static async chargeMomo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { orderId, momoNumber, momoProvider } = req.body;
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order || order.customer_id !== req.user!.id) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const reference = PaystackService.generateReference();
      const result = await PaystackService.chargeMobileMoney({
        email: req.user!.email,
        amount: order.total,
        reference,
        momoProvider: momoProvider || 'mtn',
        momoNumber,
        metadata: { orderId: order.id, orderNumber: order.order_number, customerId: req.user!.id }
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
      const reference = String(req.params.reference);
      const result = await PaystackService.verifyTransaction(reference);
      const orderId = result.data.metadata?.orderId;
      const order = orderId ? (db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any) : null;

      if (!order || (req.user!.role !== 'admin' && order.customer_id !== req.user!.id)) {
        res.status(404).json({ error: 'Payment not found.' });
        return;
      }

      if (result.data.status === 'success') {
        const applied = applySuccessfulCharge(result.data);
        res.json({ verified: applied.ok, status: applied.ok ? 'success' : 'mismatch', reference, order: OrderService.getOrderById(order.id) });
      } else {
        res.json({ verified: false, status: result.data.status, reference, order: OrderService.getOrderById(order.id) });
      }
    } catch {
      res.status(400).json({ error: 'Failed to verify payment.' });
    }
  }

  static async handleWebhook(req: Request, res: Response): Promise<void> {
    const signature = req.headers['x-paystack-signature'] as string | undefined;
    const rawBody: Buffer | undefined = (req as any).rawBody;

    if (!rawBody || !PaystackService.verifyWebhookSignature(rawBody, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const event = req.body;
    if (event?.event === 'charge.success' && event.data) {
      applySuccessfulCharge(event.data);
    }

    res.status(200).json({ received: true });
  }
}
