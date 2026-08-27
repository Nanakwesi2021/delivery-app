import crypto from 'crypto';
import { db } from '../database/db';

export class PaymentService {
  static settleDeliveryPayout(orderId: string) {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!order || !order.driver_id) return;

    const payoutAmount = Math.round(order.delivery_fee * 0.8 * 100) / 100;

    db.prepare(`
      UPDATE driver_profiles
      SET today_earnings = today_earnings + ?,
          completed_deliveries = completed_deliveries + 1
      WHERE user_id = ?
    `).run(payoutAmount, order.driver_id);

    db.prepare(`
      INSERT INTO driver_payouts (id, driver_id, order_id, amount_ghs, payout_type, momo_reference, status)
      VALUES (?, ?, ?, ?, 'delivery_fee', ?, 'settled')
    `).run(
      `pay_${crypto.randomUUID()}`,
      order.driver_id,
      order.id,
      payoutAmount,
      `MOMO-GH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    );

    const redactedDriverId = `***${order.driver_id.slice(-4)}`;
    console.log(`[Payment] Settled GHS ${payoutAmount} to driver ${redactedDriverId} for order #${order.order_number}`);
  }
}
