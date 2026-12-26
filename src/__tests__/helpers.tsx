import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { vi } from 'vitest';

export const MENU = [
  { id: 'p1', name: 'Smash Burger', description: 'Beef and cheese', basePrice: 45, category: 'Burgers', imageUrl: '/b.jpg', isAvailable: true, sizes: [{ id: 's1', name: 'Regular', priceModifier: 0 }, { id: 's2', name: 'Large', priceModifier: 12 }], addons: [{ id: 'a1', name: 'Extra cheese', price: 5 }] },
  { id: 'p2', name: 'Suya Wrap', description: 'Spiced chicken', basePrice: 38, category: 'Wraps', imageUrl: '/w.jpg', isAvailable: true, sizes: [], addons: [] },
  { id: 'p3', name: 'Sobolo', description: 'Hibiscus drink', basePrice: 14, category: 'Drinks', imageUrl: '/s.jpg', isAvailable: true, sizes: [], addons: [] },
  { id: 'p4', name: 'Sold Out Dish', description: '', basePrice: 10, category: 'Sides', imageUrl: '/x.jpg', isAvailable: false, sizes: [], addons: [] }
];
const USER = { id: 'c1', name: 'Ama Serwaa', email: 'ama@example.com', phone: '+233241234567', role: 'customer' };
const PLACE = { id: 'pl1', label: 'Home', address: 'House 14, Oxford Street, Osu', lat: 5.556, lng: -0.182 };
export const OVERVIEW = {
  preferences: { dietaryNotes: '', cutleryPreference: false, favoritePayment: 'cash', marketingOptIn: false, orderUpdates: true, simpleMode: false, privacyCheckupAt: null, avatar: 'pepper', favorites: ['p2'] },
  savedPlaces: [PLACE],
  defaultAddress: PLACE.address,
  defaultLocation: { lat: PLACE.lat, lng: PLACE.lng },
  business: null,
  walletBalance: 20,
  unreadCount: 2,
  referral: { code: 'AMA1', link: null, friendGhs: 15, referrerGhs: 25, joined: 0, completed: 0, earned: 0, canRedeem: true, redeemedCode: null },
  peopleCount: 0,
  groupCount: 0,
  rating: { average: 4.8, count: 5 }
};
export const CONFIG = { kitchenOpen: true, deliveryFeeGhs: 10, onlinePayments: true, paymentsTestMode: true, promoCodes: [], maxDeliveryKm: 12, kitchen: { name: 'K', address: 'Osu', lat: 5.55, lng: -0.18 } };
export const VOUCHERS = [
  { code: 'OSUFIRST', type: 'amount', value: 15, title: 'GHS 15 off your order', body: '', used: false },
  { code: 'FREEDELIVERY', type: 'free_delivery', value: 0, title: 'Free delivery', body: '', used: false },
  { code: 'FRESHBITE10', type: 'amount', value: 10, title: 'GHS 10 off your order', body: '', used: true }
];

type Reply = unknown | ((body: any, url: string) => unknown);
export class Fail {
  constructor(public status: number, public error: string) {}
}

/** Mock of the FreshBite API: answers by "METHOD /path" and records every call. */
export function mockApi(routes: Record<string, Reply> = {}) {
  const calls: { method: string; path: string; body: any }[] = [];
  const all: Record<string, Reply> = {
    'GET /menu': MENU,
    'GET /config': CONFIG,
    'GET /auth/me': { ...USER, profile: {} },
    'GET /me/account': OVERVIEW,
    'GET /orders': [],
    'GET /me/vouchers': VOUCHERS,
    'GET /me/gift-cards': [],
    'GET /group-carts': [],
    'GET /me/lists': [],
    'GET /support/tickets': [],
    'GET /me/contacts': [],
    'PATCH /me/preferences': {},
    'PUT /me/places': { places: [] },
    ...routes
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method || 'GET';
      const path = String(url).split('/api')[1].split('?')[0];
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body });
      const reply = all[`${method} ${path}`];
      const value = typeof reply === 'function' ? (reply as any)(body, path) : reply;
      if (value === undefined) return new Response(JSON.stringify({ error: `No mock for ${method} ${path}` }), { status: 404 });
      if (value instanceof Fail) return new Response(JSON.stringify({ error: value.error }), { status: value.status });
      return new Response(JSON.stringify(value), { status: 200 });
    })
  );
  return { calls, sent: (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path).map((c) => c.body), routes: all };
}

export async function openApp({ app = 'customer', signedIn = true }: { app?: string; signedIn?: boolean } = {}) {
  sessionStorage.clear();
  if (!localStorage.getItem('freshbite_demo_mode')) localStorage.clear();
  if (signedIn && app === 'customer') localStorage.setItem('freshbite_token_customer', 'test-token');
  window.history.replaceState({}, '', `/?app=${app}`);
  const { default: App } = await import('../App');
  render(React.createElement(App));
  return userEvent.setup();
}
