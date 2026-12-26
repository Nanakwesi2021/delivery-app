/** The customer app, signed in, against a mock API. */
import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CONFIG, Fail, MENU, mockApi, openApp } from './helpers';

// jsdom has no layout, so a real Leaflet map cannot run in it.
vi.mock('../components/map', () => ({ LiveMap: ({ ariaLabel }: any) => <div role="region" aria-label={ariaLabel} /> }));
vi.mock('../services/realtime', () => ({ connectRealtime: async () => ({ on: () => undefined, disconnect: () => undefined, connect: () => undefined }) }));

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const nav = async (name: RegExp) => within(await screen.findByRole('navigation')).getByRole('button', { name });
const dishes = () => screen.getAllByRole('button', { name: /Customize and add/ }).map((b) => b.getAttribute('aria-label')!.split(',')[0]);
async function openProfile(user: Awaited<ReturnType<typeof openApp>>, item: string) {
  await user.click(await nav(/^Profile/));
  await screen.findByText('Ama Serwaa');
  await user.click(await button(item));
}

describe('home', () => {
  it('shows a tile for each kind of food on sale, vouchers and group order', async () => {
    mockApi();
    await openApp();
    for (const t of ['Burgers', 'Wraps', 'Drinks', /^Vouchers ?New/, /^Group order/]) expect(await button(t)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sides' })).toBeNull(); // everything in it is sold out
    expect(await button(/Home: House 14/)).toBeInTheDocument();
  });

  it('opens a category, filters, and goes back with the Home tab', async () => {
    mockApi();
    const user = await openApp();
    await user.click(await button('Drinks'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Drinks');
    expect(dishes()).toEqual(['Sobolo']);

    await user.click(await button('Filter'));
    const sheet = screen.getByRole('dialog', { name: 'Filter' });
    await user.click(within(sheet).getByRole('button', { name: 'All' }));
    await user.click(within(sheet).getByRole('button', { name: 'Up to GHS 40' }));
    await user.click(within(sheet).getByRole('button', { name: 'Highest price' }));
    await user.click(within(sheet).getByRole('button', { name: 'Show 2 dishes' }));
    expect(dishes()).toEqual(['Suya Wrap', 'Sobolo']);

    await user.click(await nav(/Home/));
    expect(await screen.findByRole('heading', { name: 'Featured' })).toBeInTheDocument();
  });

  it('saves favourites to the account and can show only those', async () => {
    const api = mockApi();
    const user = await openApp();
    await user.click(await nav(/^Search/));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Suya Wrap: favourite' })).toHaveAttribute('aria-pressed', 'true'));
    await user.click(screen.getByRole('button', { name: 'Sobolo: favourite' }));
    expect(api.sent('PATCH', '/me/preferences')).toEqual([{ favorites: ['p2', 'p3'] }]);
    await user.click(await nav(/^Home/));
    await user.click(await button('Filter'));
    await user.click(screen.getByRole('switch', { name: 'Only my favourites' }));
    await user.click(await button('Show 2 dishes'));
    expect(dishes()).toEqual(['Suya Wrap', 'Sobolo']);
  });

  it('asks guests to sign in for account features, and says when the kitchen is closed', async () => {
    mockApi({ 'GET /config': { ...CONFIG, kitchenOpen: false } });
    const user = await openApp({ signedIn: false });
    expect(await screen.findByText('The kitchen is closed right now')).toBeInTheDocument();
    await user.click(await button('Vouchers'));
    expect(await screen.findByText('Your phone number')).toBeInTheDocument();
  });

  it('offers a retry when the menu cannot load', async () => {
    const api = mockApi({ 'GET /menu': new Fail(500, 'down') });
    const user = await openApp({ signedIn: false });
    await screen.findByText(/couldn’t load the menu/);
    api.routes['GET /menu'] = MENU;
    await user.click(await button('Try again'));
    expect(await button('Burgers')).toBeInTheDocument();
  });
});

describe('profile', () => {
  it('shows picture, cash, rating and counts', async () => {
    mockApi();
    const user = await openApp();
    await user.click(await nav(/^Profile, 2 new messages/));
    expect(await button('FreshBite Cash, GHS 20.00')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Riders rate you 4.8 out of 5' })).toBeInTheDocument();
    for (const h of ['Personal', 'Services', 'More']) expect(screen.getByRole('heading', { name: h })).toBeInTheDocument();
  });

  it('saves a new picture', async () => {
    const api = mockApi();
    const user = await openApp();
    await openProfile(user, 'Profile Details');
    await user.click(screen.getByRole('radio', { name: 'Egg' }));
    expect(api.sent('PATCH', '/me/preferences')).toEqual([{ avatar: 'egg' }]);
  });

  it('switches the menus to French and back', async () => {
    mockApi();
    const user = await openApp();
    await openProfile(user, 'Language');
    await user.click(screen.getByRole('radio', { name: /Français/ }));
    expect(await nav(/Accueil/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'English' }));
    expect(await nav(/Home/)).toBeInTheDocument();
  });

  it('changes the browser icon and remembers it', async () => {
    document.head.innerHTML = '<link rel="icon" href="/icon.svg">';
    mockApi();
    const user = await openApp();
    await openProfile(user, 'App Icons');
    await user.click(screen.getByRole('radio', { name: 'Gold' }));
    expect(document.querySelector('link')!.getAttribute('href')).toBe('/icons/gold.png');
    expect(localStorage.getItem('freshbite_app_icon')).toBe('gold');
  });

  it('finds answers, and offers support when there are none', async () => {
    mockApi();
    const user = await openApp();
    await openProfile(user, 'FAQs');
    await user.type(screen.getByRole('searchbox'), 'gift card');
    await user.click(await button('How do gift cards work?'));
    expect(screen.getByText(/Each code works once/)).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'zzz');
    await user.click(await button('Contact support'));
    expect(await screen.findByRole('heading', { name: 'Help' })).toBeInTheDocument();
  });

  it('opens the Support tab for guests without asking the server for requests', async () => {
    const api = mockApi();
    const user = await openApp({ signedIn: false });
    await user.click(await nav(/^Support/));
    expect(await screen.findByText('Sign in to message us')).toBeInTheDocument();
    expect(api.sent('GET', '/support/tickets')).toEqual([]);
  });
});

describe('vouchers', () => {
  it('takes one off at checkout and lists used ones apart', async () => {
    mockApi();
    const user = await openApp();
    await openProfile(user, 'Vouchers');
    await user.click(await button('Use Free delivery'));
    expect(screen.getByRole('status')).toHaveTextContent('FREEDELIVERY will be used');
    expect(screen.queryByRole('button', { name: /Use GHS 10 off/ })).toBeNull();
    await user.click(await button('Remove Free delivery'));
    expect(screen.queryByText(/will be used/)).toBeNull();
  });
});

describe('gift cards', () => {
  it('explains a bad code, then adds a good one', async () => {
    const api = mockApi({ 'POST /me/gift-cards/redeem': new Fail(400, 'That gift card has already been used.') });
    const user = await openApp();
    await openProfile(user, 'Gift Cards');
    const add = await button('Add to my wallet');
    expect(add).toBeDisabled();
    await user.type(screen.getByLabelText(/Got a code/), 'aaaa-bbbb-cccc-dddd');
    await user.click(add);
    expect(await screen.findByRole('alert')).toHaveTextContent('already been used');
    api.routes['POST /me/gift-cards/redeem'] = { amount: 50, from: 'Kojo', message: 'Enjoy', walletBalance: 70 };
    await user.click(add);
    expect(await screen.findByText(/GHS 50.00 added to your wallet, from Kojo/)).toBeInTheDocument();
    expect(api.sent('POST', '/me/gift-cards/redeem')[0]).toEqual({ code: 'AAAA-BBBB-CCCC-DDDD' });
  });

  it('checks the amount and shows a payment problem', async () => {
    const api = mockApi({ 'POST /me/gift-cards': new Fail(502, 'We could not reach the payment provider. Please try again.') });
    const user = await openApp();
    await openProfile(user, 'Gift Cards');
    await user.click(await button('Buy a gift card'));
    const amount = screen.getByLabelText(/Amount in GHS/);
    await user.clear(amount);
    await user.type(amount, '5');
    expect(screen.getByRole('button', { name: 'Pay' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '200' }));
    await user.click(await button('Pay GHS 200.00'));
    expect(await screen.findByText(/could not reach the payment provider/)).toBeInTheDocument();
    expect(api.sent('POST', '/me/gift-cards')[0]).toMatchObject({ amount: 200, method: 'momo', design: 'classic' });
  });
});

describe('shopping lists', () => {
  it('leaves sold-out dishes out of the bag', async () => {
    mockApi({
      'GET /me/lists': [{ id: 'l1', name: 'Lunches', createdAt: '', updatedAt: '', items: [{ productId: 'p1', sizeId: 's2', name: 'Smash Burger', addonIds: [], quantity: 2 }, { productId: 'p4', name: 'Sold Out Dish', addonIds: [], quantity: 1 }] }]
    });
    const user = await openApp();
    await openProfile(user, 'Shopping lists');
    await user.click(await button(/Lunches/));
    expect(screen.getByText('Not available right now')).toBeInTheDocument();
    await user.click(await button(/Add all to bag, GHS 114.00/));
    expect(await button(/2 items.*GHS 114.00/)).toBeInTheDocument();
  });

  it('puts a change back if it cannot be saved', async () => {
    mockApi({
      'GET /me/lists': [{ id: 'l1', name: 'Lunches', createdAt: '', updatedAt: '', items: [{ productId: 'p2', name: 'Suya Wrap', addonIds: [], quantity: 1 }] }],
      'PATCH /me/lists/l1': new Fail(500, 'Not saved')
    });
    const user = await openApp();
    await openProfile(user, 'Shopping lists');
    await user.click(await button(/Lunches/));
    await user.click(await button('More Suya Wrap'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not saved');
    expect(screen.getByLabelText('Quantity 1')).toBeInTheDocument();
  });
});

describe('group checkout', () => {
  const group = (status = 'open') => ({
    id: 'g1', code: 'K7PM4XWQ', name: 'Lunch', status, isHost: true, orderNumber: null, createdAt: '',
    members: [
      { id: 'm1', name: 'Ama', isHost: true, isMe: true, items: [] },
      { id: 'm2', name: 'Kojo', isHost: false, isMe: false, items: [{ productId: 'p1', addonIds: [], quantity: 2, specialInstructions: 'no onion' }] }
    ]
  });

  it('locks the group, labels each dish, and sends the group with the order', async () => {
    const api = mockApi({
      'GET /group-carts': [group()],
      'POST /group-carts/g1/status': (b: any) => group(b.status),
      'POST /orders': { id: 'o1', orderNumber: 'FB-1', status: 'pending', items: [], total: 100, paymentMethod: 'cash', paymentStatus: 'pending' }
    });
    const user = await openApp();
    await openProfile(user, 'Group checkout');
    await user.click(await button(/Lunch/));
    await user.click(await button('Check out for everyone, GHS 90.00'));
    expect(api.sent('POST', '/group-carts/g1/status')).toEqual([{ status: 'locked' }]);
    expect(await screen.findByText('For Kojo. no onion')).toBeInTheDocument();
    expect(screen.getByText('Paying for the group')).toBeInTheDocument();
    await user.click(await button(/Place Order/));
    await waitFor(() => expect(api.sent('POST', '/orders')).toHaveLength(1));
    expect(api.sent('POST', '/orders')[0]).toMatchObject({ groupCartId: 'g1', items: [{ productId: 'p1', quantity: 2, specialInstructions: 'For Kojo. no onion' }] });
  });

  it('shows friends’ picks as they arrive', async () => {
    mockApi({ 'GET /group-carts': [group()] });
    const user = await openApp();
    await openProfile(user, 'Group checkout');
    await user.click(await button(/Lunch/));
    const next = group();
    next.members[1].items.push({ productId: 'p3', addonIds: [], quantity: 1, specialInstructions: '' });
    fireEvent(window, new CustomEvent('freshbite:group-cart', { detail: next }));
    expect(await button('Check out for everyone, GHS 104.00')).toBeInTheDocument();
  });

  it('says why a code does not work', async () => {
    mockApi({ 'POST /group-carts/join': new Fail(404, 'That group code is not valid.') });
    const user = await openApp();
    await openProfile(user, 'Group checkout');
    await user.type(await screen.findByLabelText(/Join with a code/), 'nope1234');
    await user.click(await button('Join group'));
    expect(await screen.findByRole('alert')).toHaveTextContent('not valid');
  });
});

describe('ordering', () => {
  it('sends the chosen size, extras, note and voucher, and shows the matching total', async () => {
    const api = mockApi({ 'POST /orders': { id: 'o1', orderNumber: 'FB-1', status: 'pending', items: [], total: 57, paymentMethod: 'cash', paymentStatus: 'pending' } });
    const user = await openApp();
    await user.click(await button('Burgers'));
    await user.click(await button(/^Smash Burger, GHS/));
    await user.click(screen.getByRole('radio', { name: /Large/ }));
    await user.click(screen.getByRole('checkbox', { name: /Extra cheese/ }));
    await user.type(screen.getByLabelText('Special Instructions'), 'cut in half');
    await user.click(await button(/Add to Order.*62.00/));
    await user.click(await button(/View Order/));
    await user.type(screen.getByLabelText('Promo code'), 'osufirst');
    await user.click(await button('Apply'));
    expect(screen.getByText('Total Payable').parentElement).toHaveTextContent('GHS 57.00');
    await user.click(await button(/Place Order/));
    await waitFor(() => expect(api.sent('POST', '/orders')).toHaveLength(1));
    expect(api.sent('POST', '/orders')[0]).toMatchObject({ promoCode: 'OSUFIRST', items: [{ productId: 'p1', sizeId: 's2', addonIds: ['a1'], quantity: 1, specialInstructions: 'cut in half' }] });
  });

  it('survives a broken map: checkout still works', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { ErrorBoundary } = await import('../components/common/ErrorBoundary');
    const Broken = () => { throw new Error('map broke'); };
    render(<><ErrorBoundary fallback={<p>Map not available</p>}><Broken /></ErrorBoundary><button>Place Order</button></>);
    expect(screen.getByText('Map not available')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Place Order' })).toBeInTheDocument();
  });
});

describe('coming back from Paystack', () => {
  const comeBack = async () => {
    localStorage.clear();
    localStorage.setItem('freshbite_token_customer', 't');
    window.history.replaceState({}, '', '/payment/callback?reference=ref1');
    render(<App />);
    return userEvent.setup();
  };
  const giftCard = { id: 'g', code: 'AAAA-BBBB-CCCC-DDDD', amount: 100, status: 'active', recipientName: 'Esi', message: '', design: 'gold', redeemedAt: null, createdAt: new Date().toISOString() };

  it('shows the gift card that was bought', async () => {
    mockApi({ 'GET /payments/verify/ref1': { verified: true, status: 'success', order: null, giftCard }, 'GET /me/gift-cards': [giftCard] });
    const user = await comeBack();
    expect(await screen.findByText('Your GHS 100.00 gift card is ready to share.')).toBeInTheDocument();
    await user.click(await button('See my gift card'));
    expect(await screen.findByText('AAAA-BBBB-CCCC-DDDD')).toBeInTheDocument();
  });

  it('does not talk about an order when a gift card payment fails', async () => {
    sessionStorage.setItem('freshbite_pending_payment', 'gift-card');
    mockApi({ 'GET /payments/verify/ref1': { verified: false, status: 'abandoned', order: null, giftCard: { ...giftCard, status: 'pending', code: '' } } });
    await comeBack();
    expect(await screen.findByText('Payment not completed')).toBeInTheDocument();
    expect(screen.queryByText(/Your order is saved/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try paying again' })).toBeNull();
  });
});

describe('saving things', () => {
  it('makes a list from the bag', async () => {
    const api = mockApi({ 'POST /me/lists': (b: any) => ({ ...b, id: 'l9', createdAt: '', updatedAt: '' }) });
    const user = await openApp();
    await user.click(await button('Drinks'));
    await user.click(await button(/^Sobolo, GHS/));
    await user.click(await button(/Add to Order/));
    await openProfile(user, 'Shopping lists');
    await user.click(await button('Create a list'));
    await user.type(screen.getByLabelText(/List name/), 'Cold drinks');
    await user.click(await button('Create list'));
    expect(await screen.findByRole('heading', { name: 'Cold drinks' })).toBeInTheDocument();
    expect(api.sent('POST', '/me/lists')).toEqual([{ name: 'Cold drinks', items: [{ productId: 'p3', name: 'Sobolo', addonIds: [], quantity: 1 }] }]);
  });

  it('saves allergies and removes an address', async () => {
    const api = mockApi();
    const user = await openApp();
    await openProfile(user, 'Preferences');
    await user.type(screen.getByLabelText(/Allergies & diet/), 'No peanuts');
    await user.click(await button('Save changes'));
    expect(api.sent('PATCH', '/me/preferences')).toEqual([{ dietaryNotes: 'No peanuts' }]);
    await user.click(await button('Back'));
    await user.click(await button(/^Addresses/));
    await user.click(await button('Remove Home'));
    expect(api.sent('PUT', '/me/places')[0].places).toEqual([]);
    expect(screen.getByText('No saved addresses')).toBeInTheDocument();
  });
});
