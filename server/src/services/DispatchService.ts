import { db } from '../database/db';
import { io } from '../index';

export class DispatchService {
  // 1. Trigger driver search for an order
  static triggerDriverSearch(orderId: string) {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!order || order.driver_id) return;

    // Find available online drivers
    const drivers = db.prepare(`
      SELECT u.id, u.name, u.phone, dp.current_lat, dp.current_lng, dp.vehicle_type
      FROM users u
      JOIN driver_profiles dp ON u.id = dp.user_id
      WHERE u.role = 'driver' AND dp.is_online = 1
    `).all() as any[];

    if (drivers.length === 0) {
      console.log(`[Dispatch] No online drivers available for order #${order.order_number}`);
      return;
    }

    // Select candidate driver (first available)
    const candidateDriver = drivers[0];
    const offerId = `off_${Date.now()}`;
    const payoutGhs = 24.50; // Delivery fee + tip
    const expiresAt = new Date(Date.now() + 30 * 1000).toISOString(); // 30 seconds

    db.prepare(`
      INSERT INTO driver_offers (id, order_id, driver_id, payout_ghs, distance_km, estimated_minutes, status, expires_at)
      VALUES (?, ?, ?, ?, 3.2, 18, 'pending', ?)
    `).run(offerId, orderId, candidateDriver.id, payoutGhs, expiresAt);

    const offerPayload = {
      id: offerId,
      orderId: order.id,
      orderNumber: order.order_number,
      restaurantName: 'Osu Central Ghost Kitchen',
      restaurantAddress: 'Oxford Street, Osu, Accra',
      customerName: order.customer_name,
      deliveryAddress: JSON.parse(order.delivery_address_json || '{}').street || 'Osu, Accra',
      payoutGhs,
      distanceKm: 3.2,
      estimatedMinutes: 18,
      itemCount: JSON.parse(order.items_json || '[]').reduce((s: number, i: any) => s + (i.quantity || 1), 0),
      expiresAt
    };

    if (io) {
      io.to(`room:driver_${candidateDriver.id}`).emit('NEW_JOB_OFFER', offerPayload);
    }
  }

  // 2. Accept Job Offer
  static acceptOffer(offerId: string, driverId: string) {
    const offer = db.prepare('SELECT * FROM driver_offers WHERE id = ?').get(offerId) as any;
    if (!offer || offer.status !== 'pending') {
      throw new Error('Offer has expired or is no longer available.');
    }

    db.prepare('UPDATE driver_offers SET status = "accepted" WHERE id = ?').run(offerId);
    db.prepare('UPDATE orders SET driver_id = ?, status = "ready" WHERE id = ?').run(driverId, offer.order_id);

    const orderRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(offer.order_id) as any;

    if (io) {
      io.to(`room:driver_${driverId}`).emit('OFFER_ACCEPTED', { orderId: offer.order_id });
      io.to('room:kitchen').emit('ORDER_UPDATED', orderRow);
      io.to(`room:customer_${orderRow.customer_id}`).emit('ORDER_UPDATED', orderRow);
      io.to('room:admin').emit('SYNC_ORDERS', db.prepare('SELECT * FROM orders').all());
    }

    return orderRow;
  }

  // 3. Decline Job Offer
  static declineOffer(offerId: string, driverId: string) {
    db.prepare('UPDATE driver_offers SET status = "declined" WHERE id = ?').run(offerId);
    const offer = db.prepare('SELECT order_id FROM driver_offers WHERE id = ?').get(offerId) as any;

    if (offer) {
      // Find fallback driver
      console.log(`[Dispatch] Offer ${offerId} declined by driver ${driverId}. Finding fallback rider...`);
    }
  }

  // 4. Update Driver GPS Telemetry
  static updateDriverLocation(driverId: string, lat: number, lng: number) {
    db.prepare(`
      UPDATE driver_profiles SET current_lat = ?, current_lng = ? WHERE user_id = ?
    `).run(lat, lng, driverId);

    if (io) {
      io.to('room:admin').emit('DRIVER_LOCATION_UPDATE', { driverId, lat, lng });
    }
  }
}
