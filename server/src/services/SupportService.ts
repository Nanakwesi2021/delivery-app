import crypto from 'crypto';
import { collections, db } from '../database/db';
import { io } from '../realtime';
import { AccountError, notify } from './AccountService';

export const SUPPORT_CATEGORIES = ['order', 'payment', 'safety', 'account', 'business', 'rider', 'other'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

const CATEGORY_LABEL: Record<SupportCategory, string> = {
  order: 'Order problem',
  payment: 'Payment',
  safety: 'Safety',
  account: 'Account',
  business: 'FreshBite for Business',
  rider: 'Rider',
  other: 'Other'
};

/** Where customers can reach a person. Each is optional; the app hides what is not set. */
export function supportContacts() {
  return {
    whatsapp: (process.env.SUPPORT_WHATSAPP || '').replace(/[^0-9]/g, '') || null,
    phone: process.env.SUPPORT_PHONE || null,
    email: process.env.SUPPORT_EMAIL || null
  };
}

function toTicket(t: any) {
  return {
    id: t.id,
    reference: t.reference,
    category: t.category,
    categoryLabel: CATEGORY_LABEL[t.category as SupportCategory] || 'Other',
    subject: t.subject,
    orderId: t.order_id || null,
    orderNumber: t.order_number || null,
    status: t.status,
    messages: t.messages || [],
    customer: { id: t.user_id, name: t.user_name, phone: t.user_phone },
    createdAt: t.created_at,
    updatedAt: t.updated_at
  };
}

export class SupportService {
  static create(
    user: { id: string; name: string; phone: string },
    data: { category: SupportCategory; subject: string; message: string; orderId?: string }
  ) {
    let orderNumber: string | null = null;
    if (data.orderId) {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(data.orderId) as any;
      if (!order || order.customer_id !== user.id) throw new AccountError('Order not found.', 404);
      orderNumber = order.order_number;
    }
    const open = collections.list<any>('support_tickets', (t) => t.user_id === user.id && t.status !== 'closed');
    if (open.length >= 10) throw new AccountError('You have 10 open requests. Please wait for a reply before sending more.', 429);

    const at = new Date().toISOString();
    const row = collections.insert('support_tickets', {
      id: `tkt_${crypto.randomUUID()}`,
      reference: `HELP-${crypto.randomInt(10000, 100000)}`,
      user_id: user.id,
      user_name: user.name,
      user_phone: user.phone,
      category: data.category,
      subject: data.subject.trim(),
      order_id: data.orderId || null,
      order_number: orderNumber,
      status: 'open',
      messages: [{ from: 'customer', body: data.message.trim(), at }],
      created_at: at,
      updated_at: at
    });
    const ticket = toTicket(row);
    if (io) io.to('room:admin').emit('SUPPORT_TICKET', ticket);
    return ticket;
  }

  static listForUser(userId: string) {
    return collections
      .list<any>('support_tickets', (t) => t.user_id === userId)
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
      .map(toTicket);
  }

  static listAll(status?: string) {
    return collections
      .list<any>('support_tickets', (t) => !status || t.status === status)
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
      .map(toTicket);
  }

  static addCustomerMessage(userId: string, ticketId: string, body: string) {
    const t = collections.find<any>('support_tickets', (x) => x.id === ticketId && x.user_id === userId);
    if (!t) throw new AccountError('Request not found.', 404);
    const at = new Date().toISOString();
    const row = collections.update<any>('support_tickets', ticketId, {
      messages: [...(t.messages || []), { from: 'customer', body: body.trim(), at }],
      status: 'open',
      updated_at: at
    });
    const ticket = toTicket(row);
    if (io) io.to('room:admin').emit('SUPPORT_TICKET', ticket);
    return ticket;
  }

  static reply(ticketId: string, staff: { name: string }, body: string, close = false) {
    const t = collections.find<any>('support_tickets', (x) => x.id === ticketId);
    if (!t) throw new AccountError('Request not found.', 404);
    const at = new Date().toISOString();
    const row = collections.update<any>('support_tickets', ticketId, {
      messages: [...(t.messages || []), { from: 'support', name: staff.name, body: body.trim(), at }],
      status: close ? 'closed' : 'answered',
      updated_at: at
    });
    notify(t.user_id, {
      kind: 'support',
      title: `Reply on ${t.reference}`,
      body: body.trim().slice(0, 240)
    });
    const ticket = toTicket(row);
    if (io) io.to(`room:customer_${t.user_id}`).emit('SUPPORT_TICKET', ticket);
    return ticket;
  }

  static setStatus(ticketId: string, status: 'open' | 'closed', byUserId?: string) {
    const t = collections.find<any>('support_tickets', (x) => x.id === ticketId && (!byUserId || x.user_id === byUserId));
    if (!t) throw new AccountError('Request not found.', 404);
    return toTicket(collections.update<any>('support_tickets', ticketId, { status, updated_at: new Date().toISOString() }));
  }
}
