import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests: the built site in a real browser.
 *   npm run test:e2e            everything
 *   npm run test:e2e -- --ui    watch it happen
 * The API is a mock (e2e/mockApi.ts), so no server, SMS or Paystack account is needed.
 */
const PORT = 4190;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Each worker is a whole Chrome. Eight at once slowed a laptop so much that single taps took 15 seconds.
  workers: process.env.CI ? 2 : 3,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // On a developer's Mac use the installed Chrome; CI installs Chromium.
    channel: process.env.CI ? undefined : 'chrome'
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] }, testIgnore: /staff/ },
    { name: 'small phone', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 640 } }, testMatch: /layout/ },
    { name: 'tablet and desktop', use: { ...devices['Desktop Chrome'] }, testMatch: /staff/ }
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
