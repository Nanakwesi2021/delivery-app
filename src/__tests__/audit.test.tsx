/** Regressions found in the December 2026 redesign audit. Each failed before its fix. */
import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import { mapProduct } from '../services/api';
import { buildLine } from '../utils/cart';
import { MENU, mockApi } from './helpers';

vi.mock('../services/realtime', () => ({ connectRealtime: async () => ({ on: () => undefined, disconnect: () => undefined, connect: () => undefined }) }));

let app: ReturnType<typeof useApp>;
const Probe = () => {
  app = useApp();
  return <p>{app.authStatus}</p>;
};
const menu = MENU.map(mapProduct);
const line = (productId: string, quantity = 1, note?: string, prefix?: string) => buildLine(menu, { productId, addonIds: [], quantity, specialInstructions: note }, prefix)!;

let api: ReturnType<typeof mockApi>;
beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('freshbite_token_customer', 't');
  api = mockApi({ 'POST /orders': { id: 'o1', orderNumber: 'FB-1', status: 'pending', items: [], total: 1, paymentMethod: 'cash' } });
  render(<AppProvider><Probe /></AppProvider>);
  await screen.findByText('signedIn');
  await waitFor(() => expect(app.storeConfig).toBeTruthy());
});
const order = () => act(async () => void (await app.placeOrder({ paymentMethod: 'cash', deliveryStreet: 'House 14, Osu' })));

describe('the total shown is the total charged', () => {
  it('never takes a voucher off the delivery fee', () => {
    // The server takes at most the food's price off: 14 + 10 - 14 = 10.
    act(() => app.addToCart(line('p3')));
    act(() => void app.applyPromoCode('OSUFIRST'));
    expect(app.promoDiscount).toBe(14);
    expect(app.grandTotal).toBe(10);
  });
  it('counts free delivery once', () => {
    act(() => app.addToCart(line('p1')));
    act(() => void app.applyPromoCode('FREEDELIVERY'));
    expect(app.grandTotal).toBe(45);
  });
});

describe('basket', () => {
  it('adds up the same dish, but keeps different notes apart', () => {
    act(() => app.addLinesToCart([line('p1'), line('p1', 2), line('p1', 1, 'no onion')]));
    expect(app.cart.map((l) => [l.quantity, l.lineTotal])).toEqual([[3, 135], [1, 45]]);
  });
  it('never holds more of a dish than one order allows', () => {
    for (let i = 0; i < 4; i++) act(() => app.addLinesToCart([line('p1', 20)]));
    expect(app.cart[0]).toMatchObject({ quantity: 50, lineTotal: 2250 });
  });
});

describe('group orders', () => {
  it('are marked only while the group’s dishes are in the bag', async () => {
    act(() => {
      app.addLinesToCart([line('p1', 1, 'For Kojo', 'group')]);
      app.setGroupTask({ id: 'g1', name: 'Lunch', step: 'paying' });
    });
    await order();
    expect(api.sent('POST', '/orders')[0].groupCartId).toBe('g1');
    expect(app.groupTask).toBeNull();

    act(() => {
      app.addLinesToCart([line('p1', 1, 'For Kojo', 'group')]);
      app.setGroupTask({ id: 'g1', name: 'Lunch', step: 'paying' });
    });
    act(() => app.removeFromCart(app.cart[0].cartItemId));
    act(() => app.addToCart(line('p2')));
    await order();
    expect(api.sent('POST', '/orders')[1].groupCartId).toBeUndefined();
  });
});

describe('signing out on a shared phone', () => {
  it('leaves no voucher, bag, group or personal details behind', async () => {
    act(() => {
      app.addToCart(line('p1'));
      app.setGroupTask({ id: 'g1', name: 'Lunch', step: 'adding' });
      app.applyPromoCode('OSUFIRST');
    });
    act(() => app.signOut());
    expect(app).toMatchObject({ cart: [], groupTask: null, appliedPromo: '', promoDiscount: 0 });
    expect(app.customerProfile.name).toBe('');
    expect(localStorage.getItem('freshbite_live_customer_prefs')).toBeNull();
  });
});
