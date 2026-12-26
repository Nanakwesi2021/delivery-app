import { Router, Response } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth';
import {
  validate,
  preferencesSchema,
  savedPlacesSchema,
  contactSchema,
  contactUpdateSchema,
  groupSchema,
  groupUpdateSchema,
  businessSchema,
  referralRedeemSchema,
  notificationsReadSchema,
  supportTicketSchema,
  supportMessageSchema,
  supportReplySchema,
  riderStatusSchema,
  giftCardSchema,
  giftCodeSchema,
  groupCartSchema,
  groupCartJoinSchema,
  groupCartPicksSchema,
  groupCartStatusSchema,
  shoppingListSchema,
  shoppingListUpdateSchema
} from '../middleware/validate';
import * as Account from '../services/AccountService';
import * as Gifts from '../services/GiftCardService';
import * as GroupCarts from '../services/GroupCartService';
import * as Lists from '../services/ShoppingListService';
import { PROMO_CODES, VOUCHER_TEXT } from '../services/PricingService';
import { PaymentController } from '../controllers/PaymentController';
import { SupportService } from '../services/SupportService';
import { many, run, settleDriver } from '../database/db';
import { disconnectUser } from '../realtime';

export const accountRouter = Router();

/** Runs a handler and turns AccountError into a clean 4xx. */
const handle =
  (fn: (req: AuthenticatedRequest, res: Response) => unknown) =>
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const out = await fn(req, res);
      if (out !== undefined && !res.headersSent) res.json(out);
    } catch (err: any) {
      if (err instanceof Account.AccountError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('[account]', err);
      res.status(500).json({ error: 'Something went wrong. Please try again.' });
    }
  };

const customer = [requireAuth, requireRole('customer')];
const uid = (req: AuthenticatedRequest) => req.user!.id;

// ---- Overview ----
accountRouter.get('/me/account', ...customer, handle((req) => Account.getAccountOverview(uid(req), req.user!.name)));

// ---- Preferences & places ----
accountRouter.patch('/me/preferences', ...customer, validate(preferencesSchema), handle((req) => Account.updatePreferences(uid(req), req.body)));

accountRouter.put('/me/places', ...customer, validate(savedPlacesSchema), handle(async (req) => {
  const places = await Account.setSavedPlaces(uid(req), req.body.places);
  if (req.body.defaultAddress !== undefined) {
    await Account.setDefaultPlace(uid(req), req.body.defaultAddress, req.body.defaultLocation ?? null);
  }
  return { places, defaultAddress: req.body.defaultAddress, defaultLocation: await Account.getDefaultLocation(uid(req)) };
}));

// ---- Wallet ----
accountRouter.get('/me/wallet', ...customer, handle(async (req) => ({
  balance: await Account.walletBalance(uid(req)),
  transactions: await Account.walletTransactions(uid(req), 200)
})));

// ---- Inbox ----
accountRouter.get('/me/notifications', ...customer, handle(async (req) => ({
  notifications: await Account.listNotifications(uid(req)),
  unread: await Account.unreadCount(uid(req))
})));
accountRouter.post('/me/notifications/read', ...customer, validate(notificationsReadSchema), handle(async (req) => ({
  unread: await Account.markNotificationsRead(uid(req), req.body.ids)
})));
accountRouter.delete('/me/notifications/:id', ...customer, handle(async (req) => {
  await Account.deleteNotification(uid(req), String(req.params.id));
  return { unread: await Account.unreadCount(uid(req)) };
}));

// ---- People ----
accountRouter.get('/me/contacts', ...customer, handle((req) => Account.listContacts(uid(req))));
accountRouter.post('/me/contacts', ...customer, validate(contactSchema), handle(async (req, res) => {
  res.status(201);
  return Account.addContact(uid(req), req.body);
}));
accountRouter.patch('/me/contacts/:id', ...customer, validate(contactUpdateSchema), handle((req) => Account.updateContact(uid(req), String(req.params.id), req.body)));
accountRouter.delete('/me/contacts/:id', ...customer, handle(async (req) => {
  await Account.removeContact(uid(req), String(req.params.id));
  return { success: true };
}));

// ---- Saved groups ----
accountRouter.get('/me/groups', ...customer, handle((req) => Account.listGroups(uid(req))));
accountRouter.post('/me/groups', ...customer, validate(groupSchema), handle(async (req, res) => {
  res.status(201);
  return Account.createGroup(uid(req), req.body);
}));
accountRouter.patch('/me/groups/:id', ...customer, validate(groupUpdateSchema), handle((req) => Account.updateGroup(uid(req), String(req.params.id), req.body)));
accountRouter.delete('/me/groups/:id', ...customer, handle(async (req) => {
  await Account.removeGroup(uid(req), String(req.params.id));
  return { success: true };
}));

// ---- Business profile ----
accountRouter.get('/me/business', ...customer, handle(async (req) => ({ business: await Account.getBusiness(uid(req)) })));
accountRouter.put('/me/business', ...customer, validate(businessSchema), handle(async (req) => ({ business: await Account.setBusiness(uid(req), req.body) })));
accountRouter.delete('/me/business', ...customer, handle(async (req) => {
  await Account.removeBusiness(uid(req));
  return { business: null };
}));

// ---- Referrals ----
accountRouter.get('/me/referral', ...customer, handle((req) => Account.getReferralSummary(uid(req), req.user!.name)));
accountRouter.post('/me/referral/redeem', ...customer, validate(referralRedeemSchema), handle(async (req) => {
  const result = await Account.redeemReferral(uid(req), req.body.code);
  return { ...result, walletBalance: await Account.walletBalance(uid(req)) };
}));

// ---- Vouchers ----
accountRouter.get('/me/vouchers', ...customer, handle((req) =>
  Promise.all(
    Object.entries(PROMO_CODES).map(async ([code, promo]) => ({
      code,
      ...promo,
      ...VOUCHER_TEXT[code],
      used: await Account.hasRedeemed(uid(req), `promo:${code}`)
    }))
  )
));

// ---- Gift cards ----
accountRouter.get('/me/gift-cards', ...customer, handle((req) => Gifts.listGiftCards(uid(req))));
accountRouter.post('/me/gift-cards', ...customer, validate(giftCardSchema), PaymentController.buyGiftCard);
accountRouter.post('/me/gift-cards/redeem', ...customer, validate(giftCodeSchema), handle((req) => Gifts.redeemGiftCard(req.user!, req.body.code)));

// ---- Group checkout ----
accountRouter.get('/group-carts', ...customer, handle((req) => GroupCarts.listGroupCarts(uid(req))));
accountRouter.post('/group-carts', ...customer, validate(groupCartSchema), handle((req, res) => {
  res.status(201);
  return GroupCarts.createGroupCart(req.user!, req.body.name);
}));
accountRouter.post('/group-carts/join', ...customer, validate(groupCartJoinSchema), handle((req) => GroupCarts.joinGroupCart(req.user!, req.body.code)));
accountRouter.put('/group-carts/:id/picks', ...customer, validate(groupCartPicksSchema), handle((req) =>
  GroupCarts.setPicks(uid(req), String(req.params.id), req.body.items)
));
accountRouter.post('/group-carts/:id/status', ...customer, validate(groupCartStatusSchema), handle((req) =>
  GroupCarts.setGroupStatus(uid(req), String(req.params.id), req.body.status)
));
accountRouter.post('/group-carts/:id/leave', ...customer, handle(async (req) => {
  await GroupCarts.leaveGroupCart(uid(req), String(req.params.id));
  return { success: true };
}));

// ---- Shopping lists ----
accountRouter.get('/me/lists', ...customer, handle((req) => Lists.listShoppingLists(uid(req))));
accountRouter.post('/me/lists', ...customer, validate(shoppingListSchema), handle((req, res) => {
  res.status(201);
  return Lists.createShoppingList(uid(req), req.body);
}));
accountRouter.patch('/me/lists/:id', ...customer, validate(shoppingListUpdateSchema), handle((req) =>
  Lists.updateShoppingList(uid(req), String(req.params.id), req.body)
));
accountRouter.delete('/me/lists/:id', ...customer, handle(async (req) => {
  await Lists.removeShoppingList(uid(req), String(req.params.id));
  return { success: true };
}));

// ---- Help & support (customers) ----
accountRouter.get('/support/tickets', ...customer, handle((req) => SupportService.listForUser(uid(req))));
accountRouter.post('/support/tickets', ...customer, validate(supportTicketSchema), handle(async (req, res) => {
  res.status(201);
  return SupportService.create(req.user!, req.body);
}));
accountRouter.post('/support/tickets/:id/messages', ...customer, validate(supportMessageSchema), handle((req) =>
  SupportService.addCustomerMessage(uid(req), String(req.params.id), req.body.body)
));
accountRouter.post('/support/tickets/:id/close', ...customer, handle((req) => SupportService.setStatus(String(req.params.id), 'closed', uid(req))));

// ---- Ops: support inbox ----
const admin = [requireAuth, requireRole('admin')];
accountRouter.get('/admin/support', ...admin, handle((req) => SupportService.listAll(req.query.status ? String(req.query.status) : undefined)));
accountRouter.post('/admin/support/:id/reply', ...admin, validate(supportReplySchema), handle((req) =>
  SupportService.reply(String(req.params.id), { name: req.user!.name }, req.body.body, req.body.close)
));
accountRouter.post('/admin/support/:id/close', ...admin, handle((req) => SupportService.setStatus(String(req.params.id), 'closed')));

// ---- Ops: rider applications ----
/** Riders with their profile and open money, applications first. */
async function riders(id?: string) {
  const rows = await many(
    `SELECT u.id, u.name, u.phone, u.email, u.status, u.created_at, p.*,
            coalesce(m.owed, 0) AS owed, coalesce(m.cash, 0) AS cash
     FROM users u
     LEFT JOIN driver_profiles p ON p.user_id = u.id
     LEFT JOIN (SELECT driver_id, sum(amount_ghs) AS owed, sum(cash_collected) AS cash FROM driver_payouts WHERE status = 'owed' GROUP BY driver_id) m
       ON m.driver_id = u.id
     WHERE u.role = 'driver' AND ($1::text IS NULL OR u.id = $1::text)
     ORDER BY (u.status = 'pending_review') DESC, u.name`,
    [id ?? null]
  );
  return rows.map((r) => ({
    owedGhs: r.owed,
    cashHeldGhs: r.cash,
    id: r.id,
    name: r.name,
    phone: r.phone,
    email: r.email,
    status: r.status,
    appliedAt: r.created_at,
    vehicleType: r.vehicle_type || '',
    vehiclePlate: r.vehicle_plate || '',
    licenseNumber: r.license_number || '',
    ghanaCardNumber: r.ghana_card_number || '',
    momoNumber: r.momo_number || '',
    isOnline: Boolean(r.is_online),
    rating: r.rating || null,
    completedDeliveries: r.completed_deliveries || 0
  }));
}

accountRouter.get('/admin/riders', ...admin, handle(() => riders()));

accountRouter.post('/admin/riders/:id/status', ...admin, validate(riderStatusSchema), handle(async (req) => {
  const id = String(req.params.id);
  if (!(await run(`UPDATE users SET status = $2 WHERE id = $1 AND role = 'driver'`, [id, req.body.status]))) {
    throw new Account.AccountError('Rider not found.', 404);
  }
  if (req.body.status !== 'active') disconnectUser(id);
  return (await riders(id))[0];
}));

/** The rider has been paid what they are owed and has handed over the cash they collected. */
accountRouter.post('/admin/riders/:id/settle', ...admin, handle(async (req) => {
  const id = String(req.params.id);
  if (!(await riders(id)).length) throw new Account.AccountError('Rider not found.', 404);
  await settleDriver(id, uid(req));
  return (await riders(id))[0];
}));
