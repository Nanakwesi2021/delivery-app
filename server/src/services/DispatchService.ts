import crypto from 'crypto';
import { insert, many, one, orderRow, patchOrder, run, tx } from '../database/db';
import { emit, isConnected } from '../realtime';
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

const ONLINE_RIDERS = `
  SELECT u.id, u.name, u.phone, u.status, dp.current_lat, dp.current_lng, dp.location_updated_at, dp.seen_at, dp.vehicle_type, dp.vehicle_plate
  FROM users u JOIN driver_profiles dp ON u.id = dp.user_id
  WHERE u.role = 'driver' AND dp.is_online`;
const offerRow = (id: string) => one('SELECT * FROM driver_offers WHERE id = $1', [id]);

/** Something the rider should be told, as opposed to a fault on our side. */
export class OfferError extends Error {}

export class DispatchService {
  /** Shape sent to the driver app. */
  static formatOffer(offer: any, order: any) {
    const address = order.delivery_address_json || {};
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
      itemCount: (order.items_json || []).reduce((s: number, i: any) => s + (i.quantity || 1), 0),
      expiresAt: offer.expires_at,
      expiresInSeconds: Math.max(0, Math.round((new Date(offer.expires_at).getTime() - Date.now()) / 1000))
    };
  }

  static async getLiveOffersForDriver(driverId: string) {
    const offers = await many(`SELECT * FROM driver_offers WHERE driver_id = $1 AND status = 'pending' AND expires_at > now()`, [driverId]);
    const orders = await many('SELECT * FROM orders WHERE id = ANY($1::text[])', [offers.map((o) => o.order_id)]);
    return offers.flatMap((offer) => {
      const order = orders.find((o) => o.id === offer.order_id);
      return order && !order.driver_id && !['cancelled', 'delivered'].includes(order.status) ? [this.formatOffer(offer, order)] : [];
    });
  }

  static triggerDriverSearch(orderId: string): Promise<void> {
    return tx(() => this.searchForDriver(orderId));
  }

  private static async searchForDriver(orderId: string) {
    const order = await orderRow(orderId);
    if (!order || order.driver_id || !['preparing', 'ready'].includes(order.status)) return;

    const previous = await many('SELECT * FROM driver_offers WHERE order_id = $1', [orderId]);
    if (previous.some(isLive)) return; // someone is already looking at it
    const declined = new Set(previous.filter((o) => o.status === 'declined').map((o) => o.driver_id));

    // An offer lasts 45 seconds: skip riders whose app is closed.
    const drivers = (await many(ONLINE_RIDERS)).filter((d) => d.status === 'active' && !declined.has(d.id) && isConnected(d));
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

    const dropoff = order.delivery_address_json || {};
    const riderAt = freshPosition(candidateDriver);
    const stops: LatLng[] = [...(riderAt ? [riderAt] : []), KITCHEN, ...(isLatLng(dropoff) ? [{ lat: Number(dropoff.lat), lng: Number(dropoff.lng) }] : [])];
    const trip = stops.length >= 2 ? estimateTrip(stops) : { distanceKm: 3.5, minutes: 18 };

    const payoutGhs = Math.round(order.delivery_fee * 0.8 * 100) / 100;
    const offer = await insert('driver_offers', {
      id: `off_${crypto.randomUUID()}`,
      order_id: orderId,
      driver_id: candidateDriver.id,
      payout_ghs: payoutGhs,
      distance_km: trip.distanceKm,
      estimated_minutes: trip.minutes,
      expires_at: new Date(Date.now() + OFFER_TTL_SECONDS * 1000).toISOString()
    });
    emit(`room:driver_${candidateDriver.id}`, 'NEW_JOB_OFFER', this.formatOffer(offer, order));
  }

  /** Re-offer unassigned orders whose offers expired (run on a timer and when a driver comes online). */
  static async sweep() {
    for (const { id } of await many(`SELECT id FROM orders WHERE driver_id IS NULL AND status IN ('preparing', 'ready') ORDER BY created_at`)) {
      await this.triggerDriverSearch(id);
    }
  }

  static acceptOffer(offerId: string, driverId: string) {
    return tx(async () => {
      const offer = await offerRow(offerId);
      const order = offer && (await orderRow(offer.order_id));
      if (!order || offer.driver_id !== driverId || !isLive(offer) || order.driver_id || ['cancelled', 'delivered'].includes(order.status)) {
        throw new OfferError('Offer has expired or is no longer available.');
      }
      await run(`UPDATE driver_offers SET status = 'accepted' WHERE id = $1`, [offerId]);
      await patchOrder(offer.order_id, { driver_id: driverId });
      emit(`room:driver_${driverId}`, 'OFFER_ACCEPTED', { orderId: offer.order_id });
      return OrderService.changed(offer.order_id);
    });
  }

  static declineOffer(offerId: string, driverId: string) {
    return tx(async () => {
      const offer = await offerRow(offerId);
      if (!offer || offer.driver_id !== driverId) throw new OfferError('Offer not found.');
      // Too late once accepted: that would send the order to a second rider.
      if (offer.status !== 'pending') return;
      await run(`UPDATE driver_offers SET status = 'declined' WHERE id = $1`, [offerId]);
      await this.triggerDriverSearch(offer.order_id);
    });
  }

  /** Online riders and where they are, for the ops map. */
  static async getFleet() {
    const drivers = await many(ONLINE_RIDERS);
    const orders = await many(
      `SELECT id, order_number, status, driver_id FROM orders WHERE driver_id IS NOT NULL AND status IN ('accepted', 'preparing', 'ready', 'picked_up') ORDER BY created_at DESC`
    );
    return {
      kitchen: KITCHEN,
      // "Online" but with the app closed is not available, unless they are carrying an order.
      drivers: drivers.filter((d) => isConnected(d) || orders.some((o) => o.driver_id === d.id)).map((d) => {
        const job = orders.find((o) => o.driver_id === d.id);
        const pos = freshPosition(d);
        return {
          id: d.id,
          name: d.name,
          vehicle: d.vehicle_type || 'Motorbike (150cc)',
          vehiclePlate: d.vehicle_plate || '',
          lat: pos?.lat ?? null,
          lng: pos?.lng ?? null,
          locationUpdatedAt: d.location_updated_at ? Date.parse(d.location_updated_at) : null,
          activeOrder: job ? { id: job.id, orderNumber: job.order_number, status: job.status } : null
        };
      })
    };
  }

  static async updateDriverLocation(driverId: string, lat: number, lng: number) {
    const at = new Date().toISOString();
    await run('UPDATE driver_profiles SET current_lat = $2, current_lng = $3, location_updated_at = $4 WHERE user_id = $1', [driverId, lat, lng, at]);

    const payload = { driverId, lat, lng, at: Date.parse(at) };
    emit('room:admin', 'DRIVER_LOCATION_UPDATE', payload);
    // Customers whose order this rider has taken see them move, from acceptance to handover.
    const active = await many(
      `SELECT id, customer_id FROM orders WHERE driver_id = $1 AND status IN ('accepted', 'preparing', 'ready', 'picked_up')`,
      [driverId]
    );
    for (const o of active) emit(`room:customer_${o.customer_id}`, 'DRIVER_LOCATION_UPDATE', { ...payload, orderId: o.id });
  }
}
