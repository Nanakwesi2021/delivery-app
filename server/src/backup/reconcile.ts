import { many } from '../database/db';
import { PaystackService } from '../services/PaystackService';

/**
 * Payments Paystack took that our database knows nothing about. After a restore these are
 * people who paid between the last backup and the disaster: refund them or enter the order.
 */
export async function unmatchedPayments(since: Date) {
  const paid = await PaystackService.successfulSince(since);
  const references = paid.map((p) => p.reference);
  const known = new Set(
    (
      await many(
        `SELECT p ->> 'reference' AS reference FROM orders, jsonb_array_elements(coalesce(payments_json, '[]')) p WHERE p ->> 'reference' = ANY($1::text[])
         UNION SELECT payment_reference FROM gift_cards WHERE status <> 'pending' AND payment_reference = ANY($1::text[])`,
        [references]
      )
    ).map((r) => r.reference)
  );
  return paid.filter((p) => !known.has(p.reference));
}
