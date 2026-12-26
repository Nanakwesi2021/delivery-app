import { expect, test } from '@playwright/test';
import { expectAccessible, mockApi, order, staffSignIn } from './mockApi';

const rider = { id: 'd1', name: 'Kwame Mensah', phone: '+233509876543', vehicle: 'Motorbike', vehiclePlate: 'GE-1', rating: 4.9 };

test('kitchen accepts and finishes an order', async ({ page }) => {
  const api = await mockApi(page, 'kitchen', {
    'GET /orders': [order('1', 'pending')],
    'PATCH /orders/1/status': (b: any) => order('1', b.status),
    'POST /orders/1/prep-checklist': order('1', 'preparing', { itemPrepList: [{ name: 'Smash Burger', size: 'Regular', addons: [], quantity: 2, isCompleted: true }] })
  });
  await staffSignIn(page, 'kitchen');
  await expect(page.getByRole('note')).toContainText('No peanuts');
  await expectAccessible(page);
  await page.getByRole('button', { name: /Accept and start cooking/ }).click();
  await page.getByRole('button', { name: /^Cooking/ }).click();
  await page.getByRole('checkbox', { name: /Smash Burger/ }).click();
  await page.getByRole('button', { name: /All done, ready for the rider/ }).click();
  await expect.poll(() => api.sent('PATCH /orders/1/status').map((b) => b.status)).toEqual(['accepted', 'preparing', 'ready']);
});

test('rider delivers and rates, on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const mine = (status: string) => order('7', status, { driver: rider });
  const api = await mockApi(page, 'driver', { 'GET /orders': [mine('ready')], 'PATCH /orders/7/status': (b: any) => mine(b.status), 'POST /orders/7/rate-customer': { success: true } });
  await staffSignIn(page, 'driver');
  await expect(page.getByText('Blue gate')).toBeVisible();
  // The map credit is a licence condition; the sheet must not cover it.
  const credit = page.locator('.leaflet-control-attribution');
  await expect(credit).toBeVisible();
  expect(await credit.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })).toBe(true);
  await expectAccessible(page);
  await page.getByRole('button', { name: /picked up the food/ }).click();
  await page.getByRole('button', { name: /Start the trip/ }).click();
  await page.getByRole('button', { name: /Handed over/ }).click();
  await page.getByRole('button', { name: '5 stars' }).click();
  await expect.poll(() => api.sent('POST /orders/7/rate-customer')).toEqual([{ stars: 5 }]);
});

test('admin overview', async ({ page }) => {
  await mockApi(page, 'admin', { 'GET /orders': [order('1', 'pending'), order('2', 'preparing')] });
  await staffSignIn(page, 'admin');
  await expect(page.getByText('Recent Orders (2)')).toBeVisible();
  await expectAccessible(page);
});
