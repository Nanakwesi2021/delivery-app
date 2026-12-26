import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
    // Tests never touch real data or real keys.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters',
      PAYSTACK_SECRET_KEY: 'sk_test_example_key',
      ARKESEL_API_KEY: ''
    },
    globalSetup: ['src/__tests__/globalSetup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/__tests__/**', 'src/scripts/**', 'src/index.ts'],
      reporter: ['text', 'html', 'json-summary'],
      // The floor. Raise it as coverage grows; never lower it to make a build pass.
      thresholds: { lines: 72, branches: 58, functions: 72 }
    },
    // Each file runs its own Postgres: a few at a time, and room to start.
    maxWorkers: 4,
    hookTimeout: 60_000,
    testTimeout: 20_000,
    // Gives every test file its own empty data folder and database; sharing one made them race.
    setupFiles: ['src/__tests__/setup.ts']
  }
});
