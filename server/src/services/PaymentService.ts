import crypto from 'crypto';
import { insert, orderRow, run, tx } from '../database/db';

export class PaymentService {
  /** On delivery: what we owe the rider, and the cash they are now holding for us. */
  static settleDeliveryPayout(orderId: string) {
    return tx(async () => {
      const order = await orderRow(orderId);
      if (!order || !order.driver_id) return;

      const payoutAmount = Math.round(order.delivery_fee * 0.8 * 100) / 100;
      await run('UPDATE driver_profiles SET completed_deliveries = completed_deliveries + 1 WHERE user_id = $1', [order.driver_id]);

      // Owed until ops pays the rider and marks it paid in the admin app.
      await insert('driver_payouts', {
        id: `pay_${crypto.randomUUID()}`,
        driver_id: order.driver_id,
        order_id: order.id,
        amount_ghs: payoutAmount,
        cash_collected: order.payment_method === 'cash' ? order.total : 0,
        status: 'owed'
      });

      const redactedDriverId = `***${order.driver_id.slice(-4)}`;
      console.log(`[Payment] GHS ${payoutAmount} owed to driver ${redactedDriverId} for order #${order.order_number}`);
    });
  }
}
