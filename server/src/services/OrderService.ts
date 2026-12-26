import crypto from 'crypto';
import { customerProfileRow, getSetting, insert, many, one, orderRow, patchOrder, run, tx } from '../database/db';
import { DispatchService } from './DispatchService';
import { PaymentService } from './PaymentService';
import { priceOrder, OrderItemRequest, PricingError } from './PricingService';
import { PaystackService } from './PaystackService';
import { KITCHEN, MAX_DELIVERY_KM, distanceKm, isLatLng } from './GeoService';
import { emit } from '../realtime';
import { normalizeGhanaPhone } from './AuthService';
import {
  addWalletEntry,
  getBusiness,
  getPreferences,
  hasRedeemed,
  notify,
  notifyOrderStatus,
  recordRedemption,
  releaseRedemption,
  refundWalletForOrder,
  rewardReferrerIfDue,
  walletBalance
} from './AccountService';
import { groupOrderCancelled, groupOrderConfirmed, markGroupOrdered } from './GroupCartService';

export const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['picked_up', 'cancelled'],
  picked_up: ['delivered', 'cancelled'],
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

/** Unpaid card/MoMo orders are dropped after this, so wallet credit is not locked up. */
const UNPAID_EXPIRY_MS = 60 * 60_000;
const SYSTEM: Actor = { id: 'system', role: 'admin' };

/** One successful charge. `refund` is set only on money we should give back. */
interface PaymentRecord {
  reference: string;
  amount: number;
  at: string;
  refund?: 'due' | 'requested' | 'done';
}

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
  /** Pay part or all of the order from FreshBite Cash. */
  useWalletCredit?: boolean;
  /** Put the business profile on the receipt. */
  billToBusiness?: boolean;
  /** Someone else receives the food; the rider calls them. */
  recipient?: { name: string; phone: string };
  /** Made by the app once per checkout, so a retry returns the same order. */
  clientRequestId?: string;
  /** The group checkout this order pays for. */
  groupCartId?: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Kitchen notes from the customer's saved allergies and cutlery choice. */
async function kitchenNotes(customerId: string, typed?: string): Promise<string> {
  const parts: string[] = [];
  if (await customerProfileRow(customerId)) {
    const prefs = await getPreferences(customerId);
    if (prefs.dietaryNotes.trim()) parts.push(`ALLERGIES/DIET: ${prefs.dietaryNotes.trim()}`);
    parts.push(prefs.cutleryPreference ? 'Include cutlery & napkins.' : 'No cutlery.');
  }
  if (typed?.trim()) parts.push(typed.trim());
  return parts.join(' • ');
}

const toMs = (iso?: string | null) => (iso ? new Date(iso).getTime() : undefined);

const paymentsOf = (row: any): PaymentRecord[] => row.payments_json || [];

/** Money owed back to the customer on this order, or null. */
function refundOf(row: any): { status: 'due' | 'requested' | 'done'; amount: number } | null {
  const rows = paymentsOf(row).filter((p) => p.refund);
  if (!rows.length) return null;
  const status = rows.some((p) => p.refund === 'due') ? 'due' : rows.some((p) => p.refund === 'requested') ? 'requested' : 'done';
  return { status, amount: round2(rows.reduce((sum, p) => sum + p.amount, 0)) };
}

async function newOrderNumber(): Promise<string> {
  let n: string;
  do n = `FB-${crypto.randomInt(100000, 1000000)}`;
  while (await one('SELECT id FROM orders WHERE order_number = $1', [n]));
  return n;
}

/** Card/MoMo orders reach the kitchen only once paid; cash orders go straight through. */
export function isReleasedToKitchen(row: { payment_method: string; payment_status: string }) {
  return row.payment_method === 'cash' || row.payment_status === 'paid';
}

/** Rider details for a set of orders, fetched together. */
async function driversFor(rows: any[]): Promise<Map<string, any>> {
  const ids = [...new Set(rows.map((r) => r.driver_id).filter(Boolean))];
  if (!ids.length) return new Map();
  const drivers = await many(
    `SELECT u.id, u.name, u.phone, u.avatar_url, dp.vehicle_type, dp.vehicle_plate, dp.rating, dp.current_lat, dp.current_lng, dp.location_updated_at
     FROM users u LEFT JOIN driver_profiles dp ON u.id = dp.user_id WHERE u.id = ANY($1::text[])`,
    [ids]
  );
  return new Map(
    drivers.map((d) => [
      d.id,
      {
        id: d.id,
        name: d.name,
        phone: d.phone,
        avatarUrl: d.avatar_url,
        vehicle: d.vehicle_type || 'Motorbike (150cc)',
        vehiclePlate: d.vehicle_plate || '',
        rating: d.rating || 5,
        lat: d.location_updated_at ? d.current_lat : null,
        lng: d.location_updated_at ? d.current_lng : null,
        locationUpdatedAt: toMs(d.location_updated_at) ?? null
      }
    ])
  );
}

function toOrder(row: any, driver: any) {
  const acceptedAt = toMs(row.accepted_at);
  const readyAt = toMs(row.ready_at);
  const prepEnd = readyAt || (['accepted', 'preparing'].includes(row.status) ? Date.now() : undefined);
  
  return {
    id: row.id,
    orderNumber: String(row.order_number).startsWith('FB-') ? row.order_number : `FB-${row.order_number}`,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    items: row.items_json || [],
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    tax: row.tax,
    discount: row.discount,
    total: row.total,
    walletApplied: Number(row.wallet_applied) || 0,
    recipient: row.recipient_json || null,
    business: row.business_json || null,
    promoCode: row.promo_code || undefined,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status === 'paid' ? 'paid' : row.payment_status === 'failed' ? 'failed' : 'pending',
    refund: refundOf(row),
    deliveryAddress: row.delivery_address_json || {},
    specialInstructions: row.special_instructions,
    status: row.status,
    driver,
    prepSecondsElapsed: acceptedAt && prepEnd ? Math.max(0, Math.round((prepEnd - acceptedAt) / 1000)) : 0,
    itemPrepList: row.item_prep_list_json || [],
    createdAt: row.created_at,
    acceptedAt,
    readyAt,
    pickedUpAt: toMs(row.picked_up_at),
    deliveredAt: toMs(row.delivered_at),
    updatedAt: row.updated_at
  };
}

export type Order = ReturnType<typeof toOrder>;

export class OrderService {
  static isKitchenOpen(): Promise<boolean> {
    return getSetting<boolean>('kitchen_open', true);
  }

  /** Each promo code works once per customer. */
  static async checkPromo(customerId: string, promoCode?: string) {
    if (promoCode && (await hasRedeemed(customerId, `promo:${promoCode}`))) {
      throw new PricingError(`You have already used the promo code ${promoCode}.`);
    }
  }

  static createOrder(customer: { id: string; name: string; phone: string }, input: CreateOrderInput): Promise<Order> {
    return tx(async () => {
      if (input.clientRequestId) {
        const same = await one('SELECT id FROM orders WHERE customer_id = $1 AND client_request_id = $2', [customer.id, input.clientRequestId]);
        if (same) return (await this.getOrderById(same.id))!;
      }

      if (!(await this.isKitchenOpen())) {
        throw new OrderError('The kitchen is not taking orders right now. Please try again later.', 409);
      }

      if (isLatLng(input.deliveryAddress) && distanceKm(input.deliveryAddress, KITCHEN) > MAX_DELIVERY_KM) {
        throw new OrderError(`Sorry, we only deliver within ${MAX_DELIVERY_KM} km of the kitchen.`);
      }

      const priced = await priceOrder(input.items, input.promoCode);
      await this.checkPromo(customer.id, priced.promoCode);

      let recipient: { name: string; phone: string } | null = null;
      if (input.recipient) {
        const phone = normalizeGhanaPhone(input.recipient.phone);
        if (!phone) throw new OrderError('Enter a valid Ghana number for the person receiving the food.');
        recipient = { name: input.recipient.name.trim(), phone };
      }

      const profile = await customerProfileRow(customer.id);
      let business: { companyName: string; tin: string } | null = null;
      if (input.billToBusiness) {
        const b = profile ? await getBusiness(customer.id) : null;
        if (!b) throw new OrderError('Set up your business profile before billing an order to it.');
        business = { companyName: b.companyName, tin: b.tin };
      }

      const walletApplied = input.useWalletCredit && profile ? round2(Math.min(await walletBalance(customer.id), priced.total)) : 0;
      const total = round2(priced.total - walletApplied);

      const orderId = `ord_${crypto.randomUUID()}`;
      const orderNumber = await newOrderNumber();
      const row = await insert('orders', {
        id: orderId,
        order_number: orderNumber,
        customer_id: customer.id,
        customer_name: customer.name,
        customer_phone: customer.phone,
        items_json: priced.lineItems,
        subtotal: priced.subtotal,
        delivery_fee: priced.deliveryFee,
        tax: priced.tax,
        discount: priced.discount,
        total,
        wallet_applied: walletApplied,
        promo_code: priced.promoCode || null,
        payment_method: input.paymentMethod,
        // Fully covered by FreshBite Cash: nothing left to collect.
        payment_status: total <= 0 ? 'paid' : 'pending',
        delivery_address_json: { city: 'Accra', ...input.deliveryAddress },
        special_instructions: await kitchenNotes(customer.id, input.specialInstructions),
        recipient_json: recipient,
        business_json: business,
        client_request_id: input.clientRequestId || null,
        item_prep_list_json: priced.lineItems.map((i, itemIndex) => ({
          itemIndex,
          name: i.product.name,
          size: i.selectedSize?.name || 'Regular',
          addons: i.selectedAddons.map((a) => a.name),
          quantity: i.quantity,
          isCompleted: false
        }))
      });

      if (priced.promoCode) await recordRedemption(customer.id, `promo:${priced.promoCode}`, orderId);
      if (walletApplied > 0) {
        await addWalletEntry(customer.id, -walletApplied, 'order_payment', `Used on order ${orderNumber}`, orderId);
      }
      if (input.groupCartId) {
        await markGroupOrdered(input.groupCartId, customer.id, orderNumber);
        if (isReleasedToKitchen(row)) await groupOrderConfirmed(orderNumber);
      }
      await this.logEvent(orderId, 'pending', customer.id, { total, walletApplied });

      const order = (await this.format([row]))[0];
      this.broadcast(order, row, { newForKitchen: isReleasedToKitchen(row) });
      return order;
    });
  }

  static async getOrderById(orderId: string): Promise<Order | null> {
    const row = await orderRow(orderId);
    return row ? (await this.format([row]))[0] : null;
  }

  /** Database rows -> what the apps receive. */
  static async format(rows: any[]): Promise<Order[]> {
    const drivers = await driversFor(rows);
    return rows.map((row) => toOrder(row, drivers.get(row.driver_id) || null));
  }

  /** Orders the given user is allowed to see, newest first. Staff get everything open plus recent history. */
  static async getOrdersFor(actor: Actor) {
    if (actor.role === 'customer') {
      return this.format(await many('SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 100', [actor.id]));
    }
    const closed = `status IN ('delivered', 'cancelled')`;
    const open = `status NOT IN ('delivered', 'cancelled')`;
    const mine = actor.role === 'driver' ? 'driver_id = $1' : actor.role === 'admin' ? '$1::text IS NOT NULL' : `$1::text IS NOT NULL AND (payment_method = 'cash' OR payment_status = 'paid')`;
    const rows = await many(
      `SELECT * FROM orders WHERE id IN (
         SELECT id FROM orders WHERE ${mine} AND ${open}
         ${actor.role === 'admin' ? `UNION SELECT id FROM orders WHERE payments_json @> '[{"refund":"due"}]'` : ''}
         UNION (SELECT id FROM orders WHERE ${mine} AND ${closed} ORDER BY created_at DESC LIMIT 300)
       ) ORDER BY created_at DESC`,
      [actor.id]
    );
    return this.format(rows);
  }

  static canView(actor: Actor, order: Order) {
    if (actor.role === 'admin') return true;
    if (actor.role === 'customer') return order.customerId === actor.id;
    if (actor.role === 'driver') return order.driver?.id === actor.id;
    if (actor.role === 'kitchen') return isReleasedToKitchen({ payment_method: order.paymentMethod, payment_status: order.paymentStatus });
    return false;
  }

  static updateOrderStatus(orderId: string, newStatus: string, actor: Actor): Promise<Order> {
    return tx(async () => {
      const row = await orderRow(orderId);
      if (!row) throw new OrderError('Order not found.', 404);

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
      if (!VALID_TRANSITIONS[row.status]?.includes(newStatus)) {
        throw new OrderError(`Cannot transition from '${row.status}' to '${newStatus}'.`);
      }

      const at = new Date().toISOString();
      await patchOrder(orderId, {
        status: newStatus,
        [`${newStatus}_at`]: at,
        // Handing over a cash order means the rider was paid.
        ...(newStatus === 'delivered' && row.payment_method === 'cash' ? { payment_status: 'paid' } : {})
      });
      await this.logEvent(orderId, newStatus, actor.id);

      if ((newStatus === 'preparing' || newStatus === 'ready') && !row.driver_id) {
        await DispatchService.triggerDriverSearch(orderId);
      }

      if (newStatus === 'delivered') {
        await PaymentService.settleDeliveryPayout(orderId);
        await rewardReferrerIfDue(row.customer_id);
      }

      let refundNote = '';
      if (newStatus === 'cancelled') {
        const refunded = await refundWalletForOrder(row.customer_id, orderId, row.order_number);
        if (refunded > 0) refundNote = `GHS ${refunded.toFixed(2)} FreshBite Cash is back in your wallet.`;
        await releaseRedemption(orderId);
        await groupOrderCancelled(row.order_number);
        const due = await this.markRefundDue(row);
        if (due > 0) refundNote += ` We're arranging your refund of GHS ${due.toFixed(2)}.`;
      }

      const updated = await this.changed(orderId);
      // Customers cancelling themselves don't need telling.
      if (!(newStatus === 'cancelled' && actor.role === 'customer')) {
        await notifyOrderStatus(updated, newStatus, refundNote);
      }
      return updated;
    });
  }

  /**
   * Records a successful charge. Safe to call again for the same reference. Money that
   * arrives for a cancelled or already-paid order is kept on record as a refund to make.
   * Returns true when this call is what marked the order paid.
   */
  static markPaid(orderId: string, reference: string, amount?: number): Promise<boolean> {
    return tx(async () => {
      const row = await orderRow(orderId);
      if (!row) return false;
      const payments = paymentsOf(row);
      if (payments.some((p) => p.reference === reference)) return false;

      const alreadyPaid = row.payment_status === 'paid';
      // Orders paid before charges were recorded: we cannot tell a repeat from a second charge.
      if (alreadyPaid && !payments.length) return false;

      const unwanted = alreadyPaid || row.status === 'cancelled';
      const record: PaymentRecord = { reference, amount: amount ?? row.total, at: new Date().toISOString(), ...(unwanted ? { refund: 'due' as const } : {}) };
      await patchOrder(orderId, { payments_json: [...payments, record], payment_status: 'paid' });
      await this.logEvent(orderId, unwanted ? 'refund_due' : 'paid', 'paystack', { reference });

      const order = await this.changed(orderId, { newForKitchen: !unwanted && row.status === 'pending' });
      if (unwanted) {
        console.error(`[Payment] ${order.orderNumber}: charge ${reference} must be refunded (GHS ${record.amount}).`);
        if (await customerProfileRow(row.customer_id)) {
          await notify(row.customer_id, {
            kind: 'order',
            title: 'Refund on its way',
            body: `We received GHS ${record.amount.toFixed(2)} for ${order.orderNumber} that we don't need. We're arranging your refund.`,
            orderId
          });
        }
        return false;
      }
      await groupOrderConfirmed(row.order_number);
      emit('room:admin', 'PAYMENT_CONFIRMED', { orderId, reference });
      return true;
    });
  }

  /** On cancellation: every charge we kept becomes a refund. Returns the amount. */
  private static async markRefundDue(row: any): Promise<number> {
    let payments = paymentsOf(row);
    // Paid before charges were recorded: ops can still see and settle it.
    if (!payments.length && row.payment_status === 'paid' && row.payment_method !== 'cash' && row.total > 0) {
      payments = [{ reference: '', amount: row.total, at: row.updated_at }];
    }
    const due = payments.filter((p) => !p.refund);
    if (!due.length) return 0;
    await patchOrder(row.id, { payments_json: payments.map((p) => (p.refund ? p : { ...p, refund: 'due' })) });
    return round2(due.reduce((sum, p) => sum + p.amount, 0));
  }

  /** Moves one charge along (due -> requested -> done). False if someone else already did. */
  private static moveRefund(orderId: string, reference: string, from: PaymentRecord['refund'], to: PaymentRecord['refund']): Promise<boolean> {
    return tx(async () => {
      const payments = paymentsOf(await orderRow(orderId));
      if (!payments.some((p) => p.reference === reference && p.refund === from)) return false;
      await patchOrder(orderId, { payments_json: payments.map((p) => (p.reference === reference ? { ...p, refund: to } : p)) });
      return true;
    });
  }

  /** Ops sends the money back: through Paystack, or by hand (then `manual`). */
  static async refund(orderId: string, manual: boolean, actor: Actor) {
    const row = await orderRow(orderId);
    if (!row) throw new OrderError('Order not found.', 404);
    if (refundOf(row)?.status !== 'due') throw new OrderError('There is nothing to refund on this order.', 409);

    // Not one transaction: Paystack is called in between, and that can take seconds.
    for (const p of paymentsOf(row).filter((x) => x.refund === 'due')) {
      if (!manual && !p.reference) {
        throw new OrderError('This payment has no Paystack reference. Refund it in the Paystack dashboard, then mark it refunded.');
      }
      // Claimed and saved first, so a double click cannot send the money twice.
      if (!(await this.moveRefund(orderId, p.reference, 'due', manual ? 'done' : 'requested'))) {
        throw new OrderError('This refund is already being handled.', 409);
      }
      if (!manual) {
        try {
          await PaystackService.refund(p.reference, p.amount);
        } catch (err: any) {
          await this.moveRefund(orderId, p.reference, 'requested', 'due');
          throw new OrderError(`Refund failed: ${err?.message || 'Paystack did not answer'}`, 502);
        }
      }
      await this.logEvent(orderId, manual ? 'refunded' : 'refund_requested', actor.id, { reference: p.reference, amount: p.amount });
    }
    const order = await this.changed(orderId);
    if (await customerProfileRow(order.customerId)) {
      await notify(order.customerId, {
        kind: 'order',
        title: manual ? 'Refund sent' : 'Refund requested',
        body: `GHS ${order.refund!.amount.toFixed(2)} for ${order.orderNumber} ${manual ? 'has been sent back to you.' : 'is on its way back to how you paid. This can take a few working days.'}`,
        orderId
      });
    }
    return order;
  }

  /** The rider rates the customer once, after handing over the food. */
  static async rateCustomer(orderId: string, driverId: string, stars: number) {
    const done = await run(
      `UPDATE orders SET customer_rating = $3 WHERE id = $1 AND driver_id = $2 AND status = 'delivered' AND customer_rating IS NULL`,
      [orderId, driverId, stars]
    );
    if (!done) throw new OrderError('You can rate a customer once, after delivering their order.', 409);
  }

  /** Takes the order back from a rider who cannot finish it and looks for another. */
  static unassignRider(orderId: string, actor: Actor) {
    return tx(async () => {
      const row = await orderRow(orderId);
      if (!row) throw new OrderError('Order not found.', 404);
      if (!row.driver_id || ['delivered', 'cancelled'].includes(row.status)) throw new OrderError('This order has no rider to remove.', 409);
      await patchOrder(orderId, { driver_id: null, ...(row.status === 'picked_up' ? { status: 'ready', picked_up_at: null } : {}) });
      await this.logEvent(orderId, 'rider_removed', actor.id, { driverId: row.driver_id });
      const order = await this.changed(orderId);
      emit(`room:driver_${row.driver_id}`, 'ORDER_REMOVED', { orderId });
      await DispatchService.triggerDriverSearch(orderId);
      return order;
    });
  }

  /** Run on a timer. */
  static async expireUnpaid() {
    const cutoff = new Date(Date.now() - UNPAID_EXPIRY_MS).toISOString();
    const late = `status = 'pending' AND payment_method <> 'cash' AND payment_status <> 'paid' AND created_at < $1`;
    for (const { id } of await many(`SELECT id FROM orders WHERE ${late}`, [cutoff])) {
      await tx(async () => {
        // Looked at again inside the transaction: the payment may have just arrived.
        if (await one(`SELECT id FROM orders WHERE ${late} AND id = $2`, [cutoff, id])) await this.updateOrderStatus(id, 'cancelled', SYSTEM);
      });
    }
  }

  private static async logEvent(orderId: string, status: string, by: string, meta?: unknown) {
    await insert('order_events', { id: `evt_${crypto.randomUUID()}`, order_id: orderId, status, triggered_by: by, metadata_json: meta ?? null });
  }

  static toggleItemPrepChecklist(orderId: string, itemIndex: number) {
    return tx(async () => {
      const row = await orderRow(orderId);
      if (!row) return null;
      const list = row.item_prep_list_json || [];
      if (list[itemIndex]) list[itemIndex].isCompleted = !list[itemIndex].isCompleted;
      await patchOrder(orderId, { item_prep_list_json: list });
      return this.changed(orderId);
    });
  }

  /** Reads an order after a change and pushes it to everyone allowed to see it. */
  static async changed(orderId: string, opts: { newForKitchen?: boolean } = {}): Promise<Order> {
    const row = await orderRow(orderId);
    const order = (await this.format([row]))[0];
    this.broadcast(order, row, opts);
    return order;
  }

  private static broadcast(order: Order, row: any, opts: { newForKitchen?: boolean } = {}) {
    if (isReleasedToKitchen(row)) {
      emit('room:kitchen', 'ORDER_UPDATED', order);
      if (opts.newForKitchen) emit('room:kitchen', 'NEW_ORDER_ALERT', order);
    }
    emit('room:admin', 'ORDER_UPDATED', order);
    emit(`room:customer_${order.customerId}`, 'ORDER_UPDATED', order);
    if (order.driver) emit(`room:driver_${order.driver.id}`, 'ORDER_UPDATED', order);
  }
}
