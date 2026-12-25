/** Names, roles and structure on the main customer screens. Colour contrast needs a real browser: see e2e/. */
import axe from 'axe-core';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, openApp } from './helpers';

// jsdom has no layout, so a real Leaflet map cannot run in it.
vi.mock('../components/map', () => ({ LiveMap: ({ ariaLabel }: any) => <div role="region" aria-label={ariaLabel} /> }));
vi.mock('../services/realtime', () => ({ connectRealtime: async () => ({ on: () => undefined, disconnect: () => undefined, connect: () => undefined }) }));

async function problems() {
  const { violations } = await axe.run(document.body, { runOnly: ['wcag2a', 'wcag2aa'], rules: { 'color-contrast': { enabled: false } } });
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
}

describe('accessibility', () => {
  it('home, search, orders and support', async () => {
    mockApi();
    const user = await openApp();
    await screen.findByRole('heading', { name: 'Featured' });
    expect(await problems()).toEqual([]);
    for (const tab of [/^Search/, /^Orders/, /^Support/, /^Profile/]) {
      await user.click(within(screen.getByRole('navigation')).getByRole('button', { name: tab }));
      expect(await problems()).toEqual([]);
    }
  });
  it.each(['Profile Details', 'Addresses', 'Wallet', 'Vouchers', 'Gift Cards', 'Group checkout', 'Shopping lists', 'App Icons', 'How-Tos', 'Language', 'Preferences', 'FAQs', 'Legal'])('%s', async (page) => {
    mockApi({ 'GET /me/wallet': { balance: 20, transactions: [] } });
    const user = await openApp();
    await user.click(await screen.findByRole('button', { name: /^Profile/ }));
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${page}`) }));
    await screen.findByRole('heading', { name: page });
    expect(await problems()).toEqual([]);
  });
});
