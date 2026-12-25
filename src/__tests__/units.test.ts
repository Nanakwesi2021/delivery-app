import { describe, expect, it } from 'vitest';
import { mapOrder, mapProduct } from '../services/api';
import { formatGhanaPhone, normalizeGhanaPhone } from '../services/account';
import { buildLine, isGroupLine, optionsText, toPick } from '../utils/cart';
import { FAQ } from '../components/customer/account/faq';
import { PUBLIC_VIEWS } from '../components/customer/account/types';
import { MENU } from './helpers';

const menu = MENU.map(mapProduct);

describe('buildLine', () => {
  it("uses today's price for the size and extras", () => {
    const line = buildLine(menu, { productId: 'p1', sizeId: 's2', addonIds: ['a1'], quantity: 2 })!;
    expect(line).toMatchObject({ unitPrice: 62, lineTotal: 124, quantity: 2 });
    expect(optionsText(line)).toBe('Large, Extra cheese');
  });
  it('accepts a size by name, and falls back to the first size', () => {
    expect(buildLine(menu, { productId: 'p1', sizeId: 'Large', addonIds: [], quantity: 1 })!.unitPrice).toBe(57);
    expect(buildLine(menu, { productId: 'p1', addonIds: [], quantity: 1 })!.unitPrice).toBe(45);
    expect(buildLine(menu, { productId: 'p2', addonIds: [], quantity: 1 })!.selectedSize.name).toBe('Regular');
  });
  it('is null when the dish, size or extra is no longer sold', () => {
    expect(buildLine(menu, { productId: 'gone', addonIds: [], quantity: 1 })).toBeNull();
    expect(buildLine(menu, { productId: 'p4', addonIds: [], quantity: 1 })).toBeNull();
    expect(buildLine(menu, { productId: 'p1', sizeId: 'Huge', addonIds: [], quantity: 1 })).toBeNull();
    expect(buildLine(menu, { productId: 'p1', addonIds: ['gone'], quantity: 1 })).toBeNull();
  });
  it('survives a round trip through toPick', () => {
    const pick = { productId: 'p1', sizeId: 's2', addonIds: ['a1'], quantity: 3, specialInstructions: 'no onion' };
    expect(toPick(buildLine(menu, pick)!)).toEqual(pick);
    expect(toPick(buildLine(menu, { productId: 'p2', addonIds: [], quantity: 1 })!).sizeId).toBeUndefined();
  });
  it('marks group lines', () => {
    const pick = { productId: 'p2', addonIds: [], quantity: 1 };
    expect(isGroupLine(buildLine(menu, pick, 'group')!)).toBe(true);
    expect(isGroupLine(buildLine(menu, pick)!)).toBe(false);
  });
});

describe('phone numbers', () => {
  it.each([['0244 111 222', '+233244111222'], ['+233 24 411 1222', '+233244111222'], ['244111222', '+233244111222'], ['123', null], ['0144111222', null]])('%s', (input, out) => {
    expect(normalizeGhanaPhone(input)).toBe(out);
  });
  it('formats for reading', () => expect(formatGhanaPhone('+233244111222')).toBe('024 411 1222'));
});

describe('mapOrder', () => {
  it('fills in what the server leaves out', () => {
    const o = mapOrder({ id: 'o', orderNumber: 'FB-1', status: 'cancelled', items: [{ product: { id: 'p', name: 'x' }, quantity: 1 }], createdAt: '2026-12-25T10:00:00Z' });
    expect(o.status).toBe('declined');
    expect(o.items[0].selectedSize.name).toBe('Regular');
    expect(o.driver).toBeUndefined();
  });
});

describe('content', () => {
  it('has no repeated questions', () => expect(new Set(FAQ.map((f) => f.q)).size).toBe(FAQ.length));
  it('keeps money and personal pages behind sign-in', () => {
    for (const v of ['wallet', 'gift_cards', 'details', 'addresses', 'lists', 'group_checkout'] as const) expect(PUBLIC_VIEWS).not.toContain(v);
  });
});
