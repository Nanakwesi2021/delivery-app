import os from 'os';
import path from 'path';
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
      ARKESEL_API_KEY: '',
      DATA_DIR: path.join(os.tmpdir(), `freshbite-test-${process.pid}`)
    }
  }
});
