import crypto from 'crypto';
import { db } from '../database/db';
import { DispatchService } from './DispatchService';
import { PaymentService } from './PaymentService';
import { io } from '../index';

const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['picked_up'],
  picked_up: ['delivered'],
  delivered: [],
  cancelled: []
};

export interface CreateOrderInput {
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: Array<{
    product: any;
    selectedSize: any;
    selectedAddons: any[];
    quantity: number;
    specialInstructions?: string;
  }>;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount?: number;
  total: number;
  paymentMethod: 'momo' | 'card' | 'cash';
  deliveryAddress: {
    street: string;
    city: string;
    landmark?: string;
    lat?: number;
    lng?: number;
  };
  specialInstructions?: string;
}

export class OrderService {
  static createOrder(input: CreateOrderInput) {
    const orderId = `ord_${crypto.randomUUID()}`;
    const orderNumber = Math.floor(1000 + Math.random() * 9000).toString();

    const itemPrepList = input.items.map((i) => ({
      name: i.product.name,
      size: i.selectedSize?.name || 'Regular',
      addons: i.selectedAddons?.map((a: any) => a.name) || [],
      quantity: i.quantity,
      isCompleted: false
    }));

    const insertOrder = db.prepare(`
      INSERT INTO orders (
        id, order_number, customer_id, customer_name, customer_phone,
        items_json, subtotal, delivery_fee, tax, discount, total,
        payment_method, payment_status, delivery_address_json,
        special_instructions, status, item_prep_list_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `);

    insertOrder.run(
      orderId,
      orderNumber,
      input.customerId,
      input.customerName,
      input.customerPhone,
      JSON.stringify(input.items),
      input.subtotal,
      input.deliveryFee,
      input.tax,
      input.discount || 0.0,
      input.total,
      input.paymentMethod,
      'pending',
      JSON.stringify(input.deliveryAddress),
      input.specialInstructions || '',
      JSON.stringify(itemPrepList)
    );

    db.prepare(`
      INSERT INTO order_events (id, order_id, status, triggered_by, metadata_json)
      VALUES (?, ?, 'pending', ?, ?)
    `).run(`evt_${crypto.randomUUID()}`, orderId, input.customerId, JSON.stringify({ total: input.total }));

    const order = this.getOrderById(orderId);

    if (io) {
      io.to('room:kitchen').emit('NEW_ORDER_ALERT', order);
      io.to('room:admin').emit('SYNC_ORDERS', this.getAllOrders());
      io.to(`room:customer_${input.customerId}`).emit('ORDER_UPDATED', order);
    }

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
          lat: dRow.current_lat,
          lng: dRow.current_lng
        };
      }
    }

    return {
      id: row.id,
      orderNumber: row.order_number,
      customerId: row.customer_id,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      items: JSON.parse(row.items_json || '[]'),
      subtotal: row.subtotal,
      deliveryFee: row.delivery_fee,
      tax: row.tax,
      discount: row.discount,
      total: row.total,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      deliveryAddress: JSON.parse(row.delivery_address_json || '{}'),
      specialInstructions: row.special_instructions,
      status: row.status,
      driver,
      prepSecondsElapsed: row.prep_seconds_elapsed,
      itemPrepList: JSON.parse(row.item_prep_list_json || '[]'),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  static getAllOrders() {
    const rows = db.prepare('SELECT id FROM orders ORDER BY created_at DESC').all() as { id: string }[];
    return rows.map((r) => this.getOrderById(r.id)).filter(Boolean);
  }

  static updateOrderStatus(orderId: string, newStatus: string, triggeredBy = 'system') {
    const currentOrder = this.getOrderById(orderId);
    if (!currentOrder) throw new Error('Order not found.');

    const allowed = VALID_TRANSITIONS[currentOrder.status];
    if (!allowed || !allowed.includes(newStatus)) {
      throw new Error(`Cannot transition from '${currentOrder.status}' to '${newStatus}'.`);
    }

    db.prepare(`
      UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(newStatus, orderId);

    db.prepare(`
      INSERT INTO order_events (id, order_id, status, triggered_by)
      VALUES (?, ?, ?, ?)
    `).run(`evt_${crypto.randomUUID()}`, orderId, newStatus, triggeredBy);

    if (newStatus === 'preparing' || newStatus === 'ready') {
      if (!currentOrder.driver) {
        DispatchService.triggerDriverSearch(orderId);
      }
    }

    if (newStatus === 'delivered') {
      PaymentService.settleDeliveryPayout(orderId);
    }

    const updated = this.getOrderById(orderId);

    if (io && updated) {
      io.to('room:kitchen').emit('ORDER_UPDATED', updated);
      io.to('room:admin').emit('SYNC_ORDERS', this.getAllOrders());
      io.to(`room:customer_${updated.customerId}`).emit('ORDER_UPDATED', updated);
      if (updated.driver) {
        io.to(`room:driver_${updated.driver.id}`).emit('ORDER_UPDATED', updated);
      }
    }

    return updated;
  }

  static toggleItemPrepChecklist(orderId: string, itemIndex: number) {
    const order = this.getOrderById(orderId);
    if (!order) return null;

    const list = order.itemPrepList;
    if (list[itemIndex]) {
      list[itemIndex].isCompleted = !list[itemIndex].isCompleted;
    }

    db.prepare('UPDATE orders SET item_prep_list_json = ? WHERE id = ?').run(JSON.stringify(list), orderId);

    const updated = this.getOrderById(orderId);
    if (io && updated) {
      io.to('room:kitchen').emit('ORDER_UPDATED', updated);
    }
    return updated;
  }
}
