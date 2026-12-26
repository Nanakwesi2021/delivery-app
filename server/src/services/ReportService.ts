import { many, one } from '../database/db';

/** Real sales figures for the admin Analytics tab, over the last 30 days. */
export async function analytics(at = Date.now()) {
  const since = new Date(at - 30 * 86400_000).toISOString();
  const t = await one(
    `SELECT count(*) FILTER (WHERE status = 'delivered') AS delivered,
            count(*) FILTER (WHERE status = 'cancelled') AS cancelled,
            coalesce(sum(total) FILTER (WHERE status = 'delivered'), 0) AS revenue,
            round(coalesce(avg(total) FILTER (WHERE status = 'delivered'), 0), 2) AS average,
            round((avg(extract(epoch FROM delivered_at - created_at)) FILTER (WHERE status = 'delivered') / 60)::numeric) AS minutes,
            count(*) FILTER (WHERE status = 'delivered' AND payment_method = 'momo') AS momo,
            count(*) FILTER (WHERE status = 'delivered' AND payment_method = 'card') AS card,
            count(*) FILTER (WHERE status = 'delivered' AND payment_method = 'cash') AS cash
     FROM orders WHERE created_at >= $1`,
    [since]
  );
  const topItems = await many(
    `SELECT i -> 'product' ->> 'name' AS name, sum((i ->> 'quantity')::int) AS sold
     FROM orders, jsonb_array_elements(items_json) AS i
     WHERE created_at >= $1 AND status = 'delivered'
     GROUP BY 1 ORDER BY sold DESC, name LIMIT 5`,
    [since]
  );
  const share = (n: number) => (t.delivered ? Math.round((n / t.delivered) * 1000) / 10 : 0);
  return {
    days: 30,
    delivered: t.delivered,
    cancelled: t.cancelled,
    revenue: t.revenue,
    averageOrder: t.average,
    averageMinutes: t.minutes,
    topItems,
    paymentShare: { momo: share(t.momo), card: share(t.card), cash: share(t.cash) }
  };
}

/** Totals for the admin overview. */
export async function overview() {
  return one(
    `SELECT count(*) AS "totalOrders",
            coalesce(sum(total) FILTER (WHERE status = 'delivered'), 0) AS "totalRevenue",
            count(*) FILTER (WHERE status NOT IN ('delivered', 'cancelled')) AS "activeOrders",
            (SELECT count(*) FROM driver_profiles WHERE is_online) AS "onlineDrivers"
     FROM orders`
  );
}

/** Customers for the admin directory, most recent order first. */
export async function customerDirectory(query: string) {
  const { total } = await one(`SELECT count(*) AS total FROM users WHERE role = 'customer'`);
  const customers = await many(
    `SELECT u.id, u.name, u.phone, u.created_at AS "joinedAt",
            coalesce(o.orders, 0) AS orders, coalesce(o.spent, 0) AS spent, o.last AS "lastOrderAt"
     FROM users u
     LEFT JOIN (
       SELECT customer_id, count(*) AS orders, sum(total) FILTER (WHERE status = 'delivered') AS spent, max(created_at) AS last
       FROM orders WHERE status <> 'cancelled' GROUP BY customer_id
     ) o ON o.customer_id = u.id
     WHERE u.role = 'customer' AND ($1::text = '' OR strpos(lower(u.name), $1::text) > 0 OR strpos(u.phone, $1::text) > 0)
     ORDER BY o.last DESC NULLS LAST, u.created_at DESC
     LIMIT 200`,
    [query.trim().toLowerCase()]
  );
  return { total, customers };
}
