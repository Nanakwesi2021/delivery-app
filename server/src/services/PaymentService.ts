import { db } from '../database/db';

export class PaymentService {
  // Settle delivery payout and credit driver wallet
  static settleDeliveryPayout(orderId: string) {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!order || !order.driver_id) return;

    // Driver gets 80% delivery fee + tips (e.g. GHS 24.50)
    const payoutAmount = 24.50;

    // Credit driver profile earnings
    db.prepare(`
      UPDATE driver_profiles
      SET today_earnings = today_earnings + ?,
          completed_deliveries = completed_deliveries + 1
      WHERE user_id = ?
    `).run(payoutAmount, order.driver_id);

    // Record payout record in database
    db.prepare(`
      INSERT INTO driver_payouts (id, driver_id, order_id, amount_ghs, payout_type, momo_reference, status)
      VALUES (?, ?, ?, ?, 'delivery_fee', ?, 'settled')
    `).run(
      `pay_${Date.now()}`,
      order.driver_id,
      order.id,
      payoutAmount,
      `MOMO-GH-${Math.floor(100000 + Math.random() * 900000)}`
    );

    console.log(`[Payment] Settle GHS ${payoutAmount} to Driver ${order.driver_id} for order #${order.order_number}`);
  }
}
