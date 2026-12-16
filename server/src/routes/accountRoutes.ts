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
  riderStatusSchema
} from '../middleware/validate';
import * as Account from '../services/AccountService';
import { SupportService } from '../services/SupportService';
import { allUsers, driverProfileRow, patchUser } from '../database/db';

export const accountRouter = Router();

/** Runs a handler and turns AccountError into a clean 4xx. */
const handle =
  (fn: (req: AuthenticatedRequest, res: Response) => unknown) =>
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const out = fn(req, res);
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

accountRouter.put('/me/places', ...customer, validate(savedPlacesSchema), handle((req) => {
  const places = Account.setSavedPlaces(uid(req), req.body.places);
  if (req.body.defaultAddress !== undefined) {
    Account.setDefaultPlace(uid(req), req.body.defaultAddress, req.body.defaultLocation ?? null);
  }
  return { places, defaultAddress: req.body.defaultAddress, defaultLocation: Account.getDefaultLocation(uid(req)) };
}));

// ---- Wallet ----
accountRouter.get('/me/wallet', ...customer, handle((req) => ({
  balance: Account.walletBalance(uid(req)),
  transactions: Account.walletTransactions(uid(req))
})));

// ---- Inbox ----
accountRouter.get('/me/notifications', ...customer, handle((req) => ({
  notifications: Account.listNotifications(uid(req)),
  unread: Account.unreadCount(uid(req))
})));
accountRouter.post('/me/notifications/read', ...customer, validate(notificationsReadSchema), handle((req) => ({
  unread: Account.markNotificationsRead(uid(req), req.body.ids)
})));
accountRouter.delete('/me/notifications/:id', ...customer, handle((req) => {
  Account.deleteNotification(uid(req), String(req.params.id));
  return { unread: Account.unreadCount(uid(req)) };
}));

// ---- People ----
accountRouter.get('/me/contacts', ...customer, handle((req) => Account.listContacts(uid(req))));
accountRouter.post('/me/contacts', ...customer, validate(contactSchema), handle((req, res) => {
  res.status(201);
  return Account.addContact(uid(req), req.body);
}));
accountRouter.patch('/me/contacts/:id', ...customer, validate(contactUpdateSchema), handle((req) => Account.updateContact(uid(req), String(req.params.id), req.body)));
accountRouter.delete('/me/contacts/:id', ...customer, handle((req) => {
  Account.removeContact(uid(req), String(req.params.id));
  return { success: true };
}));

// ---- Saved groups ----
accountRouter.get('/me/groups', ...customer, handle((req) => Account.listGroups(uid(req))));
accountRouter.post('/me/groups', ...customer, validate(groupSchema), handle((req, res) => {
  res.status(201);
  return Account.createGroup(uid(req), req.body);
}));
accountRouter.patch('/me/groups/:id', ...customer, validate(groupUpdateSchema), handle((req) => Account.updateGroup(uid(req), String(req.params.id), req.body)));
accountRouter.delete('/me/groups/:id', ...customer, handle((req) => {
  Account.removeGroup(uid(req), String(req.params.id));
  return { success: true };
}));

// ---- Business profile ----
accountRouter.get('/me/business', ...customer, handle((req) => ({ business: Account.getBusiness(uid(req)) })));
accountRouter.put('/me/business', ...customer, validate(businessSchema), handle((req) => ({ business: Account.setBusiness(uid(req), req.body) })));
accountRouter.delete('/me/business', ...customer, handle((req) => {
  Account.removeBusiness(uid(req));
  return { business: null };
}));

// ---- Referrals ----
accountRouter.get('/me/referral', ...customer, handle((req) => Account.getReferralSummary(uid(req), req.user!.name)));
accountRouter.post('/me/referral/redeem', ...customer, validate(referralRedeemSchema), handle((req) => {
  const result = Account.redeemReferral(uid(req), req.body.code);
  return { ...result, walletBalance: Account.walletBalance(uid(req)) };
}));

// ---- Help & support (customers) ----
accountRouter.get('/support/tickets', ...customer, handle((req) => SupportService.listForUser(uid(req))));
accountRouter.post('/support/tickets', ...customer, validate(supportTicketSchema), handle((req, res) => {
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
const toRider = (u: any) => {
  const p = driverProfileRow(u.id) || {};
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    status: u.status || 'active',
    appliedAt: u.created_at || null,
    vehicleType: p.vehicle_type || '',
    vehiclePlate: p.vehicle_plate || '',
    licenseNumber: p.license_number || '',
    ghanaCardNumber: p.ghana_card_number || '',
    momoNumber: p.momo_number || '',
    isOnline: Boolean(p.is_online),
    rating: Number(p.rating) || null,
    completedDeliveries: Number(p.completed_deliveries) || 0
  };
};

accountRouter.get('/admin/riders', ...admin, handle(() =>
  allUsers()
    .filter((u) => u.role === 'driver')
    .map(toRider)
    .sort((a, b) => (a.status === 'pending_review' ? -1 : 0) - (b.status === 'pending_review' ? -1 : 0) || a.name.localeCompare(b.name))
));

accountRouter.post('/admin/riders/:id/status', ...admin, validate(riderStatusSchema), handle((req) => {
  const u = allUsers().find((x) => x.id === String(req.params.id) && x.role === 'driver');
  if (!u) throw new Account.AccountError('Rider not found.', 404);
  patchUser(u.id, { status: req.body.status });
  return toRider(u);
}));
