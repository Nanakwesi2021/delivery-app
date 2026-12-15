import crypto from 'crypto';
import { db } from '../database/db';
import { io } from '../realtime';
import { OrderService } from './OrderService';
import { KITCHEN, LOCATION_STALE_MS, LatLng, distanceKm, estimateTrip, isLatLng } from './GeoService';

const OFFER_TTL_SECONDS = 45;
const KITCHEN_NAME = KITCHEN.name;
const KITCHEN_ADDRESS = KITCHEN.address;

/** Where the rider is, if their phone reported recently. */
const freshPosition = (d: any): LatLng | null =>
  d?.location_updated_at && Date.now() - new Date(d.location_updated_at).getTime() < LOCATION_STALE_MS && isLatLng({ lat: d.current_lat, lng: d.current_lng })
    ? { lat: Number(d.current_lat), lng: Number(d.current_lng) }
    : null;

const isLive = (offer: any) => offer.status === 'pending' && new Date(offer.expires_at).getTime() > Date.now();

export class DispatchService {
  /** Shape sent to the driver app. */
  static formatOffer(offer: any, order: any) {
    const address = JSON.parse(order.delivery_address_json || '{}');
    return {
      id: offer.id,
      orderId: order.id,
      orderNumber: order.order_number,
      restaurantName: KITCHEN_NAME,
      restaurantAddress: KITCHEN_ADDRESS,
      kitchenLat: KITCHEN.lat,
      kitchenLng: KITCHEN.lng,
      dropoffLat: isLatLng(address) ? Number(address.lat) : null,
      dropoffLng: isLatLng(address) ? Number(address.lng) : null,
      customerName: order.customer_name,
      deliveryAddress: [address.street, address.landmark].filter(Boolean).join(' · ') || 'Accra',
      payoutGhs: offer.payout_ghs,
      distanceKm: offer.distance_km,
      estimatedMinutes: offer.estimated_minutes,
      itemCount: JSON.parse(order.items_json || '[]').reduce((s: number, i: any) => s + (i.quantity || 1), 0),
      expiresAt: offer.expires_at,
      expiresInSeconds: Math.max(0, Math.round((new Date(offer.expires_at).getTime() - Date.now()) / 1000))
    };
  }

  static getLiveOffersForDriver(driverId: string) {
    const offers = db.prepare(`SELECT * FROM driver_offers WHERE driver_id = ? AND status = 'pending'`).all(driverId) as any[];
    return offers
      .filter(isLive)
      .map((offer) => {
        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(offer.order_id) as any;
        return order && !order.driver_id && !['cancelled', 'delivered'].includes(order.status) ? this.formatOffer(offer, order) : null;
      })
      .filter(Boolean);
  }

  static triggerDriverSearch(orderId: string) {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!order || order.driver_id || !['preparing', 'ready'].includes(order.status)) return;

    const previous = db.prepare('SELECT * FROM driver_offers WHERE order_id = ?').all(orderId) as any[];
    if (previous.some(isLive)) return; // someone is already looking at it
    const declined = new Set(previous.filter((o) => o.status === 'declined').map((o) => o.driver_id));

    const drivers = (db.prepare(`
      SELECT u.id, u.name, u.phone, dp.current_lat, dp.current_lng, dp.vehicle_type
      FROM users u
      JOIN driver_profiles dp ON u.id = dp.user_id
      WHERE u.role = 'driver' AND dp.is_online = 1
    `).all() as any[]).filter((d) => {
      if (declined.has(d.id)) return false;
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(d.id) as any;
      return user && (!user.status || user.status === 'active');
    });

    if (drivers.length === 0) return;

    // Prefer riders offered this order the fewest times, then the one closest to the kitchen
    // (riders with no recent GPS go after those we can place).
    const offeredCount = (id: string) => previous.filter((o) => o.driver_id === id).length;
    const toKitchen = (d: any) => {
      const p = freshPosition(d);
      return p ? distanceKm(p, KITCHEN) : Number.POSITIVE_INFINITY;
    };
    const candidateDriver = drivers
      .slice()
      .sort((a, b) => offeredCount(a.id) - offeredCount(b.id) || toKitchen(a) - toKitchen(b))[0];

    const dropoff = JSON.parse(order.delivery_address_json || '{}');
    const riderAt = freshPosition(candidateDriver);
    const stops: LatLng[] = [...(riderAt ? [riderAt] : []), KITCHEN, ...(isLatLng(dropoff) ? [{ lat: Number(dropoff.lat), lng: Number(dropoff.lng) }] : [])];
    const trip = stops.length >= 2 ? estimateTrip(stops) : { distanceKm: 3.5, minutes: 18 };

    const offerId = `off_${crypto.randomUUID()}`;
    const payoutGhs = Math.round(order.delivery_fee * 0.8 * 100) / 100;
    const expiresAt = new Date(Date.now() + OFFER_TTL_SECONDS * 1000).toISOString();

    db.prepare(`
      INSERT INTO driver_offers (id, order_id, driver_id, payout_ghs, distance_km, estimated_minutes, status, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(offerId, orderId, candidateDriver.id, payoutGhs, trip.distanceKm, trip.minutes, expiresAt);

    const offer = db.prepare('SELECT * FROM driver_offers WHERE id = ?').get(offerId);
    if (io) {
      io.to(`room:driver_${candidateDriver.id}`).emit('NEW_JOB_OFFER', this.formatOffer(offer, order));
    }
  }

  /** Re-offer unassigned orders whose offers expired (run on a timer and when a driver comes online). */
  static sweep() {
    const rows = db.prepare('SELECT * FROM orders').all() as any[];
    for (const row of rows) {
      if (!row.driver_id && ['preparing', 'ready'].includes(row.status)) {
        this.triggerDriverSearch(row.id);
      }
    }
  }

  static acceptOffer(offerId: string, driverId: string) {
    const offer = db.prepare('SELECT * FROM driver_offers WHERE id = ?').get(offerId) as any;
    if (!offer || offer.driver_id !== driverId || !isLive(offer)) {
      throw new Error('Offer has expired or is no longer available.');
    }
    const orderRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(offer.order_id) as any;
    if (!orderRow || orderRow.driver_id || ['cancelled', 'delivered'].includes(orderRow.status)) {
      throw new Error('Offer has expired or is no longer available.');
    }

    db.prepare('UPDATE driver_offers SET status = "accepted" WHERE id = ?').run(offerId);
    db.prepare('UPDATE orders SET driver_id = ? WHERE id = ?').run(driverId, offer.order_id);

    const order = OrderService.getOrderById(offer.order_id)!;
    if (io) io.to(`room:driver_${driverId}`).emit('OFFER_ACCEPTED', { orderId: offer.order_id });
    OrderService.broadcast(order);
    return order;
  }

  static declineOffer(offerId: string, driverId: string) {
    const offer = db.prepare('SELECT * FROM driver_offers WHERE id = ?').get(offerId) as any;
    if (!offer || offer.driver_id !== driverId) throw new Error('Offer not found.');
    db.prepare('UPDATE driver_offers SET status = "declined" WHERE id = ?').run(offerId);
    this.triggerDriverSearch(offer.order_id);
  }

  /** Online riders and where they are, for the ops map. */
  static getFleet() {
    const drivers = db.prepare(`
      SELECT u.id, u.name, u.phone, dp.current_lat, dp.current_lng, dp.vehicle_type
      FROM users u
      JOIN driver_profiles dp ON u.id = dp.user_id
      WHERE u.role = 'driver' AND dp.is_online = 1
    `).all() as any[];
    const orders = (db.prepare('SELECT * FROM orders').all() as any[]).filter(
      (o) => o.driver_id && ['accepted', 'preparing', 'ready', 'picked_up'].includes(o.status)
    );
    return {
      kitchen: KITCHEN,
      drivers: drivers.map((d) => {
        const job = orders.find((o) => o.driver_id === d.id);
        const pos = freshPosition(d);
        return {
          id: d.id,
          name: d.name,
          vehicle: d.vehicle_type,
          vehiclePlate: d.vehicle_plate || '',
          lat: pos?.lat ?? null,
          lng: pos?.lng ?? null,
          locationUpdatedAt: d.location_updated_at ? Date.parse(d.location_updated_at) : null,
          activeOrder: job ? { id: job.id, orderNumber: job.order_number, status: job.status } : null
        };
      })
    };
  }

  static updateDriverLocation(driverId: string, lat: number, lng: number) {
    const at = new Date().toISOString();
    db.prepare(`
      UPDATE driver_profiles SET current_lat = ?, current_lng = ?, location_updated_at = ? WHERE user_id = ?
    `).run(lat, lng, at, driverId);

    if (io) {
      const payload = { driverId, lat, lng, at: Date.parse(at) };
      io.to('room:admin').emit('DRIVER_LOCATION_UPDATE', payload);
      // Customers whose order this rider has taken see them move, from acceptance to handover.
      const active = (db.prepare('SELECT * FROM orders WHERE driver_id = ?').all(driverId) as any[])
        .filter((o) => ['accepted', 'preparing', 'ready', 'picked_up'].includes(o.status));
      for (const o of active) {
        io.to(`room:customer_${o.customer_id}`).emit('DRIVER_LOCATION_UPDATE', { ...payload, orderId: o.id });
      }
    }
  }
}
