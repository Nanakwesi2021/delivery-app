import crypto from 'crypto';
import { insert, many, one, orderRow, patch, tx } from '../database/db';
import { emit } from '../realtime';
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

const at = () => new Date().toISOString();
const ticketRow = (id: string) => one('SELECT * FROM support_tickets WHERE id = $1', [id]);

export class SupportService {
  static create(
    user: { id: string; name: string; phone: string },
    data: { category: SupportCategory; subject: string; message: string; orderId?: string }
  ) {
    return tx(async () => {
      let orderNumber: string | null = null;
      if (data.orderId) {
        const order = await orderRow(data.orderId);
        if (!order || order.customer_id !== user.id) throw new AccountError('Order not found.', 404);
        orderNumber = order.order_number;
      }
      const { open } = await one(`SELECT count(*) AS open FROM support_tickets WHERE user_id = $1 AND status <> 'closed'`, [user.id]);
      if (open >= 10) throw new AccountError('You have 10 open requests. Please wait for a reply before sending more.', 429);

      const now = at();
      const ticket = toTicket(
        await insert('support_tickets', {
          id: `tkt_${crypto.randomUUID()}`,
          reference: `HELP-${crypto.randomInt(1000000, 10000000)}`,
          user_id: user.id,
          user_name: user.name,
          user_phone: user.phone,
          category: data.category,
          subject: data.subject.trim(),
          order_id: data.orderId || null,
          order_number: orderNumber,
          status: 'open',
          messages: [{ from: 'customer', body: data.message.trim(), at: now }],
          created_at: now,
          updated_at: now
        })
      );
      emit('room:admin', 'SUPPORT_TICKET', ticket);
      return ticket;
    });
  }

  static async listForUser(userId: string) {
    return (await many('SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY updated_at DESC', [userId])).map(toTicket);
  }

  /** Everything still open, plus the latest 300 closed. */
  static async listAll(status?: string) {
    return (
      await many(
        `SELECT * FROM support_tickets
         WHERE ($1::text IS NULL OR status = $1::text)
           AND (status <> 'closed' OR id IN (SELECT id FROM support_tickets WHERE status = 'closed' ORDER BY updated_at DESC LIMIT 300))
         ORDER BY updated_at DESC`,
        [status ?? null]
      )
    ).map(toTicket);
  }

  static addCustomerMessage(userId: string, ticketId: string, body: string) {
    return tx(async () => {
      const t = await ticketRow(ticketId);
      if (!t || t.user_id !== userId) throw new AccountError('Request not found.', 404);
      const now = at();
      const ticket = toTicket(
        await patch('support_tickets', ticketId, {
          messages: [...(t.messages || []), { from: 'customer', body: body.trim(), at: now }],
          status: 'open',
          updated_at: now
        })
      );
      emit('room:admin', 'SUPPORT_TICKET', ticket);
      return ticket;
    });
  }

  static reply(ticketId: string, staff: { name: string }, body: string, close = false) {
    return tx(async () => {
      const t = await ticketRow(ticketId);
      if (!t) throw new AccountError('Request not found.', 404);
      const now = at();
      const row = await patch('support_tickets', ticketId, {
        messages: [...(t.messages || []), { from: 'support', name: staff.name, body: body.trim(), at: now }],
        status: close ? 'closed' : 'answered',
        updated_at: now
      });
      await notify(t.user_id, {
        kind: 'support',
        title: `Reply on ${t.reference}`,
        body: body.trim().slice(0, 240)
      });
      const ticket = toTicket(row);
      emit(`room:customer_${t.user_id}`, 'SUPPORT_TICKET', ticket);
      return ticket;
    });
  }

  static async setStatus(ticketId: string, status: 'open' | 'closed', byUserId?: string) {
    const row = await one(
      'UPDATE support_tickets SET status = $2, updated_at = now() WHERE id = $1 AND ($3::text IS NULL OR user_id = $3::text) RETURNING *',
      [ticketId, status, byUserId ?? null]
    );
    if (!row) throw new AccountError('Request not found.', 404);
    return toTicket(row);
  }
}
