/**
 * Fill an empty database from the old data file or a backup from Admin > Settings.
 *
 *   npm run import-json -- path/to/file.json
 *
 * Backups hold no passwords: run `npm run set-password` for each staff member afterwards.
 */
import 'dotenv/config';
import { closeDatabase, openDatabase } from '../database/db';
import { importStore, readJsonStore } from '../database/importJson';

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: npm run import-json -- <file.json>');
  const store = readJsonStore(file);
  await openDatabase();
  const { summary } = await importStore(store);
  console.log(`Imported and checked: ${summary}`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
