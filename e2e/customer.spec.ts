import { expect, test } from '@playwright/test';
import { mockApi, order } from './mockApi';

const tab = (page: any, name: RegExp) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name });

test('orders a dish with a voucher and pays cash', async ({ page }) => {
  const api = await mockApi(page, 'customer', { 'POST /orders': order('100', 'pending', { subtotal: 45, discount: 15, total: 40 }) });
  await page.goto('/');
  await page.getByRole('button', { name: 'Burgers' }).click();
  await page.getByRole('button', { name: /^Smash Burger, GHS/ }).click();
  await page.getByRole('button', { name: /Add to Order/ }).click();
  await tab(page, /^Profile/).click();
  await page.getByRole('button', { name: 'Vouchers' }).click();
  await page.getByRole('button', { name: /^Use GHS 15/ }).click();
  await tab(page, /^Home/).click();
  await page.getByRole('button', { name: /View Order/ }).click();
  await expect(page.getByText('Total Payable').locator('..')).toContainText('GHS 40.00');
  await page.getByRole('radio', { name: /Cash on Delivery/ }).click();
  await page.getByRole('button', { name: /Place Order/ }).click();
  await expect(page.getByText(/FB-100/).first()).toBeVisible();
  expect(api.sent('POST /orders')[0]).toMatchObject({ promoCode: 'OSUFIRST', paymentMethod: 'cash', items: [{ productId: 'p1', quantity: 1 }] });
});

test('joins a group from a shared link', async ({ page }) => {
  const group = { id: 'g1', code: 'K7PM4XWQ', name: 'Friday lunch', status: 'open', isHost: false, orderNumber: null, createdAt: new Date().toISOString(), members: [{ id: 'm1', name: 'Kojo', isHost: true, isMe: false, items: [] }, { id: 'm2', name: 'Ama', isHost: false, isMe: true, items: [] }] };
  const api = await mockApi(page, 'customer', { 'POST /group-carts/join': group });
  await page.goto('/?group=k7pm4xwq');
  await expect(page.getByRole('heading', { name: 'Friday lunch' })).toBeVisible();
  expect(api.sent('POST /group-carts/join')).toEqual([{ code: 'K7PM4XWQ' }]);
  expect(page.url()).not.toContain('group=');
});

test('comes back from paying for a gift card', async ({ page }) => {
  const giftCard = { id: 'g', code: 'AAAA-BBBB-CCCC-DDDD', amount: 100, status: 'active', recipientName: 'Esi', message: '', design: 'gold', redeemedAt: null, createdAt: new Date().toISOString() };
  await mockApi(page, 'customer', { 'GET /payments/verify/ref1': { verified: true, status: 'success', order: null, giftCard }, 'GET /me/gift-cards': [giftCard] });
  await page.goto('/payment/callback?reference=ref1');
  await expect(page.getByText('Your GHS 100.00 gift card is ready to share.')).toBeVisible();
  await page.getByRole('button', { name: 'See my gift card' }).click();
  await expect(page.getByText('AAAA-BBBB-CCCC-DDDD')).toBeVisible();
});

test('remembers the language and app icon after a reload', async ({ page }) => {
  await mockApi(page, 'customer');
  await page.goto('/');
  await tab(page, /^Profile/).click();
  await page.getByRole('button', { name: 'App Icons' }).click();
  await page.getByRole('radio', { name: 'Gold' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Language' }).click();
  await page.getByRole('radio', { name: /Français/ }).click();
  await page.reload();
  await expect(tab(page, /Accueil/)).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/icons/gold.png');
});
