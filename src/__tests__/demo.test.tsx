/** The investor demo: no server at all. Any network call is a failure. */
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openApp } from './helpers';

// jsdom has no layout, so a real Leaflet map cannot run in it.
vi.mock('../components/map', () => ({ LiveMap: ({ ariaLabel }: any) => <div role="region" aria-label={ariaLabel} /> }));
vi.hoisted(() => localStorage.setItem('freshbite_demo_mode', '1'));
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('freshbite_demo_mode', '1');
  localStorage.setItem('freshbite_device_frame', 'off');
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('The demo must not use the network'); }));
});
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const nav = async (name: RegExp) => within(await screen.findByRole('navigation')).getByRole('button', { name });

describe('demo', () => {
  it('buys and redeems a gift card on the device', async () => {
    const user = await openApp();
    await user.click(await nav(/^Profile/));
    await user.click(await button('Gift Cards'));
    await user.click(await button('Buy a gift card'));
    await user.click(await button('Pay GHS 100.00'));
    const code = (await screen.findByText(/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/)).textContent!;
    await user.type(screen.getByLabelText(/Got a code/), code);
    await user.click(await button('Add to my wallet'));
    expect(await screen.findByText(/GHS 100.00 added to your wallet/)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('orders for a group and closes it', async () => {
    const user = await openApp();
    await user.click(await button(/^Group order/));
    await user.click(await button('Start a group'));
    await user.type(screen.getByLabelText('Group name'), 'Party');
    await user.click(await button('Start group'));
    await user.click(await button(/Check out for everyone/));
    await user.click(await screen.findByRole('radio', { name: /Cash on Delivery/ }));
    await user.click(await button(/Place Order/));
    await waitFor(() => expect(screen.getByText(/Order #FB-/)).toBeInTheDocument(), { timeout: 4000 });
    const saved = JSON.parse(localStorage.getItem('freshbite_demo_account_v1')!).groupCarts[0];
    expect(saved).toMatchObject({ name: 'Party', status: 'ordered' });
  });

  it('keeps the chosen picture after a restart', async () => {
    const user = await openApp();
    await user.click(await nav(/^Profile/));
    await user.click(await button('Profile Details'));
    await user.click(screen.getByRole('radio', { name: 'Coconut' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('freshbite_demo_account_v1')!).prefs.avatar).toBe('coconut'));
  });

  it('takes a rider from offer to delivered', async () => {
    const user = await openApp({ app: 'driver' });
    await user.click(await button('Simulate a delivery offer'));
    await user.click(await button('Accept'));
    await user.click(await button(/picked up the food/));
    await user.click(await button(/Start the trip/));
    await user.click(await button(/Handed over/));
    await user.click(await button('5 stars'));
    expect(await screen.findByText('You’re online')).toBeInTheDocument();
  });
});
