import { Request, Response } from 'express';
import { PaystackService } from '../services/PaystackService';
import { OrderService } from '../services/OrderService';
import { orderRow } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';

/** Paystack sends metadata back as an object, a JSON string or an empty string. */
function orderIdFrom(metadata: any): string | undefined {
  try {
    const m = typeof metadata === 'string' ? JSON.parse(metadata || '{}') : metadata;
    return typeof m?.orderId === 'string' ? m.orderId : undefined;
  } catch {
    return undefined;
  }
}

/** Paystack says a charge succeeded: only accept it if it paid this order's full amount in cedis. */
async function applySuccessfulCharge(data: { reference: string; amount: number; currency: string; metadata?: any }) {
  const orderId = orderIdFrom(data.metadata);
  if (!orderId) return { ok: false, reason: 'missing order' };
  const order = await orderRow(orderId);
  if (!order) return { ok: false, reason: 'unknown order' };
  const expected = Math.round(order.total * 100);
  if (data.currency !== 'GHS' || Number(data.amount) < expected) {
    console.error(`[Payment] Amount mismatch for order ${order.order_number}: got ${data.amount} ${data.currency}, expected ${expected} GHS`);
    return { ok: false, reason: 'amount mismatch' };
  }
  await OrderService.markPaid(orderId, data.reference, Number(data.amount) / 100);
  return { ok: true, orderId };
}

export class PaymentController {
  static async initializePayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { orderId, callbackUrl } = req.body;
      const order = await orderRow(orderId);
      if (!order || order.customer_id !== req.user!.id) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (order.payment_status === 'paid') {
        res.status(400).json({ error: 'Order has already been paid.' });
        return;
      }
      if (order.status !== 'pending') {
        res.status(400).json({ error: order.status === 'cancelled' ? 'This order was cancelled.' : 'This order does not need a payment.' });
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

  static async verifyPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const reference = String(req.params.reference);
      const result = await PaystackService.verifyTransaction(reference);
      const orderId = orderIdFrom(result.data.metadata);
      const order = orderId ? await orderRow(orderId) : null;

      if (!order || (req.user!.role !== 'admin' && order.customer_id !== req.user!.id)) {
        res.status(404).json({ error: 'Payment not found.' });
        return;
      }

      if (result.data.status === 'success') {
        const applied = await applySuccessfulCharge(result.data);
        res.json({ verified: applied.ok, status: applied.ok ? 'success' : 'mismatch', reference, order: await OrderService.getOrderById(order.id) });
      } else {
        res.json({ verified: false, status: result.data.status, reference, order: await OrderService.getOrderById(order.id) });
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

    try {
      const event = req.body;
      if (event?.event === 'charge.success' && event.data) {
        await applySuccessfulCharge(event.data);
      }
      res.status(200).json({ received: true });
    } catch (err: any) {
      // A non-200 makes Paystack send the event again later.
      console.error('[Payment] webhook failed:', err?.message);
      res.status(500).json({ error: 'Could not process this event.' });
    }
  }
}
