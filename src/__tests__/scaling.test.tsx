/** The website's side of running behind a CDN with several API servers. */
import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { readFileSync } from 'fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import { mockApi } from './helpers';

const socket = { connected: false, on: () => undefined, disconnect: () => undefined, connect: () => undefined };
vi.mock('../services/realtime', () => ({ connectRealtime: async () => socket }));

afterEach(() => vi.useRealTimers());

describe('vercel.json', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const rewrites = (path: string) => config.rewrites.some((r: { source: string }) => new RegExp(`^${r.source}$`).test(path));
  it('sends pages to the app, but never answers a missing script with a web page', () => {
    // That page would be kept for a year under the script's address.
    for (const page of ['/', '/payment/callback', '/anything']) expect(rewrites(page)).toBe(true);
    for (const file of ['/assets/index-OLD.js', '/icons/none.png']) expect(rewrites(file)).toBe(false);
  });
});

describe('when live updates are not getting through', () => {
  const Probe = () => <p>{useApp().authStatus}</p>;
  const start = async () => {
    localStorage.clear();
    localStorage.setItem('freshbite_token_customer', 't');
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    const api = mockApi();
    render(<AppProvider><Probe /></AppProvider>);
    await screen.findByText('signedIn');
    await waitFor(() => expect(api.sent('GET', '/orders').length).toBeGreaterThan(0));
    await act(async () => void (await new Promise((r) => setTimeout(r, 50))));
    return { api, before: api.sent('GET', '/orders').length };
  };
  it('asks for the orders every half minute', async () => {
    socket.connected = false;
    const { api, before } = await start();
    await act(async () => void (await vi.advanceTimersByTimeAsync(31_000)));
    expect(api.sent('GET', '/orders').length).toBe(before + 1);
  });
  it('and leaves the server alone when they are', async () => {
    socket.connected = true;
    const { api, before } = await start();
    await act(async () => void (await vi.advanceTimersByTimeAsync(31_000)));
    expect(api.sent('GET', '/orders').length).toBe(before);
  });
});

describe('a new version while the app is open', () => {
  it('reloads once when a part of the old version is gone, not for ever', async () => {
    const { reloadOnOldVersion } = await import('../services/newVersion');
    sessionStorage.clear();
    const reload = vi.fn();
    reloadOnOldVersion(reload);
    window.dispatchEvent(new Event('vite:preloadError'));
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
