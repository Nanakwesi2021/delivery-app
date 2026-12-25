import { expect, test } from '@playwright/test';
import { expectAccessible, mockApi } from './mockApi';

/** On a normal and a very small phone: nothing runs off the side, and everyone can read it. */
const PAGES = ['Profile Details', 'Addresses', 'Vouchers', 'Gift Cards', 'Group checkout', 'Shopping lists', 'App Icons', 'Language', 'Preferences', 'FAQs'];

async function expectFits(page: any) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test('home', async ({ page }) => {
  await mockApi(page, 'customer');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Featured' })).toBeVisible();
  await expectFits(page);
  await expectAccessible(page);
});

for (const name of PAGES) {
  test(name, async ({ page }) => {
    await mockApi(page, 'customer');
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Profile/ }).click();
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expectFits(page);
    await expectAccessible(page);
  });
}
