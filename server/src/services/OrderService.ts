import crypto from 'crypto';
import { db, getSetting } from '../database/db';
import { DispatchService } from './DispatchService';
import { PaymentService } from './PaymentService';
import { priceOrder, OrderItemRequest } from './PricingService';
import { io } from '../realtime';

export const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['picked_up'],
  picked_up: ['delivered'],
  delivered: [],
  cancelled: []
};

/** Which target statuses each role may set. Drivers are further limited to their own orders. */
const ROLE_STATUS_PERMISSIONS: Record<string, string[]> = {
  kitchen: ['accepted', 'preparing', 'ready', 'cancelled'],
  driver: ['picked_up', 'delivered'],
  admin: ['accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled'],
  customer: ['cancelled']
};

export interface Actor {
  id: string;
  role: string;
}

export class OrderError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface CreateOrderInput {
  items: OrderItemRequest[];
  paymentMethod: 'momo' | 'card' | 'cash';
  promoCode?: string;
  deliveryAddress: { street: string; city?: string; landmark?: string; lat?: number; lng?: number };
  specialInstructions?: string;
}

const toMs = (iso?: string | null) => (iso ? new Date(iso).getTime() : undefined);

/** Card/MoMo orders reach the kitchen only once paid; cash orders go straight through. */
export function isReleasedToKitchen(row: { payment_method: string; payment_status: string }) {
  return row.payment_method === 'cash' || row.payment_status === 'paid';
}

export class OrderService {
  static isKitchenOpen(): boolean {
    return getSetting<boolean>('kitchen_open', true);
  }

  static createOrder(customer: { id: string; name: string; phone: string }, input: CreateOrderInput) {
    if (!this.isKitchenOpen()) {
      throw new OrderError('The kitchen is not taking orders right now. Please try again later.', 409);
    }

    const priced = priceOrder(input.items, input.promoCode);
    const orderId = `ord_${crypto.randomUUID()}`;
    const orderNumber = `FB-${crypto.randomInt(1000, 10000)}`;

    const itemPrepList = priced.lineItems.map((i, itemIndex) => ({
      itemIndex,
      name: i.product.name,
      size: i.selectedSize?.name || 'Regular',
      addons: i.selectedAddons.map((a) => a.name),
      quantity: i.quantity,
      isCompleted: false
    }));

    db.prepare(`
      INSERT INTO orders (
        id, order_number, customer_id, customer_name, customer_phone,
        items_json, subtotal, delivery_fee, tax, discount, total,
        payment_method, payment_status, delivery_address_json,
        special_instructions, status, item_prep_list_json, promo_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    `).run(
      orderId,
      orderNumber,
      customer.id,
      customer.name,
      customer.phone,
      JSON.stringify(priced.lineItems),
      priced.subtotal,
      priced.deliveryFee,
      priced.tax,
      priced.discount,
      priced.total,
      input.paymentMethod,
      'pending',
      JSON.stringify({ city: 'Accra', ...input.deliveryAddress }),
      input.specialInstructions || '',
      JSON.stringify(itemPrepList),
      priced.promoCode || null
    );

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;

    db.prepare(`
      INSERT INTO order_events (id, order_id, status, triggered_by, metadata_json)
      VALUES (?, ?, ?, ?, ?)
    `).run(`evt_${crypto.randomUUID()}`, orderId, 'pending', customer.id, JSON.stringify({ total: priced.total }));

    const order = this.getOrderById(orderId)!;
    this.broadcast(order, { newForKitchen: isReleasedToKitchen(row) });
    return order;
  }

  static getOrderById(orderId: string) {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!row) return null;

    let driver = null;
    if (row.driver_id) {
      const dRow = db.prepare(`
        SELECT u.id, u.name, u.phone, u.avatar_url, dp.vehicle_type, dp.vehicle_plate, dp.rating, dp.current_lat, dp.current_lng
        FROM users u JOIN driver_profiles dp ON u.id = dp.user_id WHERE u.id = ?
      `).get(row.driver_id) as any;

      if (dRow) {
        driver = {
          id: dRow.id,
          name: dRow.name,
          phone: dRow.phone,
          avatarUrl: dRow.avatar_url,
          vehicle: dRow.vehicle_type,
          vehiclePlate: dRow.vehicle_plate,
          rating: dRow.rating,
          lat: dRow.current_lat ?? null,
          lng: dRow.current_lng ?? null,
          locationUpdatedAt: dRow.location_updated_at ? Date.parse(dRow.location_updated_at) : null
        };
      }
    }

    const acceptedAt = toMs(row.accepted_at);
    const readyAt = toMs(row.ready_at);
    const prepEnd = readyAt || (['accepted', 'preparing'].includes(row.status) ? Date.now() : undefined);

    return {
      id: row.id,
      orderNumber: String(row.order_number).startsWith('FB-') ? row.order_number : `FB-${row.order_number}`,
      customerId: row.customer_id,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      items: JSON.parse(row.items_json || '[]'),
      subtotal: row.subtotal,
      deliveryFee: row.delivery_fee,
      tax: row.tax,
      discount: row.discount,
      total: row.total,
      promoCode: row.promo_code || undefined,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status === 'paid' ? 'paid' : row.payment_status === 'failed' ? 'failed' : 'pending',
      deliveryAddress: JSON.parse(row.delivery_address_json || '{}'),
      specialInstructions: row.special_instructions,
      status: row.status,
      driver,
      prepSecondsElapsed: acceptedAt && prepEnd ? Math.max(0, Math.round((prepEnd - acceptedAt) / 1000)) : 0,
      itemPrepList: JSON.parse(row.item_prep_list_json || '[]'),
      createdAt: row.created_at,
      acceptedAt,
      readyAt,
      pickedUpAt: toMs(row.picked_up_at),
      deliveredAt: toMs(row.delivered_at),
      updatedAt: row.updated_at
    };
  }

  static getAllOrders() {
    const rows = db.prepare('SELECT id FROM orders ORDER BY created_at DESC').all() as { id: string }[];
    return rows.map((r) => this.getOrderById(r.id)).filter(Boolean) as NonNullable<ReturnType<typeof OrderService.getOrderById>>[];
  }

  /** Orders the given user is allowed to see. */
  static getOrdersFor(actor: Actor) {
    if (actor.role === 'admin') return this.getAllOrders();

    let rows: any[] = [];
    if (actor.role === 'customer') {
      rows = db.prepare('SELECT * FROM orders WHERE customer_id = ?').all(actor.id) as any[];
    } else if (actor.role === 'driver') {
      rows = db.prepare('SELECT * FROM orders WHERE driver_id = ?').all(actor.id) as any[];
    } else if (actor.role === 'kitchen') {
      rows = (db.prepare('SELECT * FROM orders').all() as any[]).filter(isReleasedToKitchen);
    }
    return rows
      .slice()
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((r) => this.getOrderById(r.id))
      .filter(Boolean);
  }

  static canView(actor: Actor, order: NonNullable<ReturnType<typeof OrderService.getOrderById>>, row?: any) {
    if (actor.role === 'admin') return true;
    if (actor.role === 'customer') return order.customerId === actor.id;
    if (actor.role === 'driver') return order.driver?.id === actor.id;
    if (actor.role === 'kitchen') {
      const r = row || db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
      return isReleasedToKitchen(r);
    }
    return false;
  }

  static updateOrderStatus(orderId: string, newStatus: string, actor: Actor) {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    const currentOrder = this.getOrderById(orderId);
    if (!row || !currentOrder) throw new OrderError('Order not found.', 404);

    const permitted = ROLE_STATUS_PERMISSIONS[actor.role] || [];
    if (!permitted.includes(newStatus)) {
      throw new OrderError('You cannot set this order status.', 403);
    }
    if (actor.role === 'driver' && row.driver_id !== actor.id) {
      throw new OrderError('This delivery is not assigned to you.', 403);
    }
    if (actor.role === 'customer' && (row.customer_id !== actor.id || row.status !== 'pending')) {
      throw new OrderError('This order can no longer be cancelled.', 403);
    }
    if (actor.role === 'kitchen' && !isReleasedToKitchen(row)) {
      throw new OrderError('This order has not been paid yet.', 409);
    }

    const allowed = VALID_TRANSITIONS[currentOrder.status];
    if (!allowed || !allowed.includes(newStatus)) {
      throw new OrderError(`Cannot transition from '${currentOrder.status}' to '${newStatus}'.`);
    }

    db.prepare(`
      UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(newStatus, orderId);

    db.prepare(`
      INSERT INTO order_events (id, order_id, status, triggered_by)
      VALUES (?, ?, ?, ?)
    `).run(`evt_${crypto.randomUUID()}`, orderId, newStatus, actor.id);

    if ((newStatus === 'preparing' || newStatus === 'ready') && !currentOrder.driver) {
      DispatchService.triggerDriverSearch(orderId);
    }

    if (newStatus === 'delivered') {
      PaymentService.settleDeliveryPayout(orderId);
    }

    const updated = this.getOrderById(orderId)!;
    this.broadcast(updated);
    return updated;
  }

  /** Idempotent. Returns true when this call is what marked the order paid. */
  static markPaid(orderId: string, reference: string): boolean {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!row || row.payment_status === 'paid') return false;

    db.prepare('UPDATE orders SET payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run('paid', orderId);
    db.prepare(`
      INSERT INTO order_events (id, order_id, status, triggered_by, metadata_json)
      VALUES (?, ?, ?, ?, ?)
    `).run(`evt_${crypto.randomUUID()}`, orderId, 'paid', 'paystack', JSON.stringify({ reference }));

    const order = this.getOrderById(orderId)!;
    this.broadcast(order, { newForKitchen: row.status === 'pending' });
    if (io) io.to('room:admin').emit('PAYMENT_CONFIRMED', { orderId, reference });
    return true;
  }

  static toggleItemPrepChecklist(orderId: string, itemIndex: number) {
    const order = this.getOrderById(orderId);
    if (!order) return null;

    const list = order.itemPrepList;
    if (list[itemIndex]) {
      list[itemIndex].isCompleted = !list[itemIndex].isCompleted;
    }

    db.prepare('UPDATE orders SET item_prep_list_json = ? WHERE id = ?').run(JSON.stringify(list), orderId);

    const updated = this.getOrderById(orderId)!;
    this.broadcast(updated);
    return updated;
  }

  /** Push an order to everyone allowed to see it. */
  static broadcast(order: NonNullable<ReturnType<typeof OrderService.getOrderById>>, opts: { newForKitchen?: boolean } = {}) {
    if (!io) return;
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as any;
    if (row && isReleasedToKitchen(row)) {
      io.to('room:kitchen').emit('ORDER_UPDATED', order);
      if (opts.newForKitchen) io.to('room:kitchen').emit('NEW_ORDER_ALERT', order);
    }
    io.to('room:admin').emit('ORDER_UPDATED', order);
    io.to(`room:customer_${order.customerId}`).emit('ORDER_UPDATED', order);
    if (order.driver) {
      io.to(`room:driver_${order.driver.id}`).emit('ORDER_UPDATED', order);
    }
  }
}
