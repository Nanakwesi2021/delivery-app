/** Kitchen, rider and admin apps, live, against a mock API. */
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CONFIG, Fail, MENU, mockApi, openApp } from './helpers';

vi.mock('../services/realtime', () => ({ connectRealtime: async () => ({ on: () => undefined, disconnect: () => undefined, connect: () => undefined }) }));
vi.mock('../components/map', () => ({ LiveMap: ({ children, ariaLabel }: any) => <div role="region" aria-label={ariaLabel}>{children}</div> }));
vi.mock('../utils/chime', () => ({ playChime: vi.fn() }));

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const order = (id: string, status: string, extra = {}) => ({
  id, orderNumber: `FB-${id}`, customerId: 'c1', customerName: 'Ama Serwaa', customerPhone: '+233241234567', status,
  items: [{ product: MENU[0], quantity: 2, selectedSize: { name: 'Regular' }, selectedAddons: [], unitPrice: 45, lineTotal: 90 }],
  itemPrepList: [{ name: 'Smash Burger', size: 'Regular', addons: [], quantity: 2, isCompleted: false }],
  subtotal: 90, deliveryFee: 10, discount: 0, total: 100, paymentMethod: 'momo', paymentStatus: 'paid',
  deliveryAddress: { street: '14 Oxford Street, Osu', landmark: 'Blue gate' }, specialInstructions: 'ALLERGIES/DIET: No peanuts', createdAt: new Date().toISOString(), ...extra
});
const RIDER = { id: 'd1', name: 'Kwame Mensah', phone: '+233509876543', vehicle: 'Motorbike', vehiclePlate: 'GE-1', rating: 4.9 };

async function signIn(role: 'kitchen' | 'driver' | 'admin', routes: Record<string, unknown> = {}) {
  const me = { id: role === 'driver' ? 'd1' : 's1', name: role === 'driver' ? 'Kwame Mensah' : 'Test Staff', email: 's@example.com', phone: '+233509876543', role, profile: {} };
  const api = mockApi({
    'POST /auth/login': { user: me, token: 't' },
    'GET /auth/me': me,
    'GET /drivers/me/offers': [],
    'GET /drivers/me/status': { isOnline: false, todayEarnings: 32, owedGhs: 32, cashHeldGhs: 45, momoNumber: '0509876543', licenseNumber: 'L1', completedDeliveries: 12 },
    'POST /drivers/online': { isOnline: true },
    'GET /admin/overview': { onlineDrivers: 1 },
    'GET /admin/fleet': { kitchen: CONFIG.kitchen, drivers: [] },
    ...routes
  });
  const user = await openApp({ app: role });
  await user.type(await screen.findByLabelText('Email or phone'), 'staff@example.com');
  await user.type(screen.getByLabelText('Password'), 'placeholder');
  await user.click(await button('Sign in'));
  return { api, user };
}

describe('staff sign-in', () => {
  it('turns away an account for another app', async () => {
    const customer = { id: 'c', name: 'C', email: '', phone: '', role: 'customer' };
    await signIn('kitchen', { 'POST /auth/login': { user: customer, token: 't' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('isn’t a kitchen account');
    expect(localStorage.getItem('freshbite_token_kitchen')).toBeNull();
  });
  it('shows a wrong password', async () => {
    await signIn('admin', { 'POST /auth/login': new Fail(401, 'Wrong email or password.') });
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.');
  });
});

describe('kitchen', () => {
  it('shows allergies, accepts an order, and ticks dishes with the keyboard', async () => {
    const { api, user } = await signIn('kitchen', {
      'GET /orders': [order('1', 'pending'), order('2', 'preparing')],
      'PATCH /orders/1/status': (b: any) => order('1', b.status),
      'POST /orders/2/prep-checklist': order('2', 'preparing', { itemPrepList: [{ name: 'Smash Burger', size: 'Regular', addons: [], quantity: 2, isCompleted: true }] })
    });
    expect(await screen.findByRole('note')).toHaveTextContent('No peanuts');
    await user.click(await button(/Accept and start cooking/));
    await waitFor(() => expect(api.sent('PATCH', '/orders/1/status')).toEqual([{ status: 'accepted' }, { status: 'preparing' }]));

    await user.click(await button(/Cooking/));
    const box = (await screen.findAllByRole('checkbox', { name: '2 Smash Burger, Regular' })).pop()!;
    box.focus();
    await user.keyboard(' ');
    expect(api.sent('POST', '/orders/2/prep-checklist')).toEqual([{ itemIndex: 0 }]);
    expect(await button(/All done, ready for the rider/)).toBeInTheDocument();
  });
  it('asks before cancelling a ticket', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { api, user } = await signIn('kitchen', { 'GET /orders': [order('1', 'pending')] });
    await user.click(await button("Can't make it"));
    expect(confirm.mock.calls[0][0]).toContain('operations refund them');
    expect(api.sent('PATCH', '/orders/1/status')).toEqual([]);
  });
});

describe('rider', () => {
  it('goes online and sees what is owed', async () => {
    const { api, user } = await signIn('driver');
    expect(await screen.findByText('GHS 32.00 to be paid')).toBeInTheDocument();
    expect(screen.getByText('GHS 45.00')).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'Online for deliveries' }));
    expect(api.sent('POST', '/drivers/online')).toEqual([{ isOnline: true }]);
    expect(await screen.findByText('You’re online')).toBeInTheDocument();
  });

  it('delivers an order, then rates the customer', async () => {
    const mine = (status: string) => order('7', status, { driver: RIDER });
    const { api, user } = await signIn('driver', {
      'GET /orders': [mine('ready')],
      'PATCH /orders/7/status': (b: any) => mine(b.status),
      'POST /orders/7/rate-customer': { success: true }
    });
    expect(await screen.findByText('Blue gate')).toBeInTheDocument();
    await user.click(await button(/picked up the food/));
    await user.click(await button(/Start the trip/));
    await user.click(await button(/Handed over/));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '4 stars' }));
    expect(api.sent('PATCH', '/orders/7/status')).toEqual([{ status: 'picked_up' }, { status: 'delivered' }]);
    expect(api.sent('POST', '/orders/7/rate-customer')).toEqual([{ stars: 4 }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('cannot pick up before the food is ready', async () => {
    await signIn('driver', { 'GET /orders': [order('8', 'preparing', { driver: RIDER })] });
    expect(await screen.findByText(/still cooking/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /picked up/ })).toBeNull();
  });
});

describe('admin', () => {
  it('shows each order status and searches orders', async () => {
    const { user } = await signIn('admin', { 'GET /orders': [order('1', 'pending'), order('2', 'preparing', { customerName: 'Kojo' }), order('3', 'cancelled')] });
    for (const s of ['New', 'Preparing', 'Cancelled']) expect(await screen.findByText(s)).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'kojo');
    expect(screen.getByText('Recent Orders (1)')).toBeInTheDocument();
  });
  it('shows real figures in Analytics', async () => {
    const { user } = await signIn('admin', {
      'GET /admin/analytics': { delivered: 120, cancelled: 4, revenue: 8200, averageOrder: 68.3, averageMinutes: 31, topItems: [], paymentShare: { momo: 70, card: 20, cash: 10 } }
    });
    await user.click((await screen.findAllByRole('button', { name: 'Analytics' }))[0]);
    expect(await screen.findByText('GHS 8200.00')).toBeInTheDocument();
  });
  it.each([
    [{ state: 'off', lastGoodAt: null, everyHours: 0, error: null }, /everything is lost/],
    [{ state: 'failing', lastGoodAt: null, everyHours: 6, error: 'Backup storage answered 403' }, /Failing.*403/],
    [{ state: 'ok', lastGoodAt: '2026-12-26T10:00:00Z', everyHours: 6, error: null }, /Every 6 hours. Last good one: 26 Dec 2026/]
  ])('says how backups are doing: %o', async (backup, text) => {
    const { user } = await signIn('admin', {
      'GET /admin/settings': { deliveryFeeGhs: 10, maxDeliveryKm: 12, payments: 'test', sms: 'log', storage: { ok: true, engine: 'postgres', sizeMb: 12, responseMs: 3 }, backup }
    });
    await user.click((await screen.findAllByRole('button', { name: 'Settings' }))[0]);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });
});
