import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll } from 'vitest';
import { closeDatabase, run } from '../database/db';
import { engineKind } from '../database/engine';

// Every test file gets its own empty data folder and its own empty database: embedded
// Postgres by default, or a private schema on the server at TEST_DATABASE_URL.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'freshbite-test-'));
delete process.env.DATABASE_URL;
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.DB_SCHEMA = `test_${crypto.randomBytes(6).toString('hex')}`;
}

afterAll(async () => {
  if (engineKind() === 'postgres' && process.env.DB_SCHEMA) await run(`DROP SCHEMA IF EXISTS ${process.env.DB_SCHEMA} CASCADE`);
  await closeDatabase();
});
