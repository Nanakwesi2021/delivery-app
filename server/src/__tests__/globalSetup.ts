import fs from 'fs';
import os from 'os';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';

/** Creating an empty database takes seconds, so it is done once and every test file loads a copy. */
export default async function setup() {
  if (process.env.TEST_DATABASE_URL) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'freshbite-empty-db-'));
  const lite = await PGlite.create();
  const dump = await lite.dumpDataDir('none');
  await lite.close();
  process.env.TEST_EMPTY_DB = path.join(dir, 'empty.tar');
  fs.writeFileSync(process.env.TEST_EMPTY_DB, Buffer.from(await dump.arrayBuffer()));
  return () => fs.rmSync(dir, { recursive: true, force: true });
}
