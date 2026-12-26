/**
 * Connects the backup bucket. Asks for four values, proves they work by storing, listing,
 * reading and removing a small test file, and makes the encryption key.
 *
 *   npm run setup-backups
 *
 * Saved in server/.env.backup, which is not in git and which only the recovery commands read.
 * The dev server never does, so a laptop's test data cannot end up among the real backups.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { Writable } from 'stream';
import dotenv from 'dotenv';
import { backupStore } from '../backup/store';

const FILE = path.join(__dirname, '../../.env.backup');

let hidden = false;
const screen = new Writable({
  write(chunk, _enc, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  }
});
const rl = readline.createInterface({ input: process.stdin, output: screen, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();

async function ask(question: string, { secret = false, was = '' } = {}): Promise<string> {
  rl.setPrompt(`${question}${was ? ' [Enter keeps the saved one]' : ''}: `);
  rl.prompt();
  hidden = secret;
  const { value, done } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  if (done) throw new Error('Stopped before the end. Run it again: what was saved is kept.');
  return String(value).trim() || was;
}

async function main() {
  const saved = fs.existsSync(FILE) ? dotenv.parse(fs.readFileSync(FILE)) : {};
  console.log('\nIn Cloudflare: R2 > Create bucket (private), then R2 > Manage API tokens > Create,');
  console.log('with "Object Read & Write" on that bucket only. It shows these values once.\n');

  const endpoint = await ask('Endpoint (https://....r2.cloudflarestorage.com)', { was: saved.BACKUP_S3_ENDPOINT });
  const settings: Record<string, string> = {
    // People copy the address with the bucket on the end; only the host belongs here.
    BACKUP_S3_ENDPOINT: /^https:\/\//.test(endpoint) ? new URL(endpoint).origin : '',
    BACKUP_S3_BUCKET: await ask('Bucket name', { was: saved.BACKUP_S3_BUCKET }),
    BACKUP_S3_KEY_ID: await ask('Access Key ID', { was: saved.BACKUP_S3_KEY_ID }),
    BACKUP_S3_SECRET: await ask('Secret Access Key (not shown as you paste)', { secret: true, was: saved.BACKUP_S3_SECRET }),
    BACKUP_S3_REGION: saved.BACKUP_S3_REGION || 'auto',
    // Never replaced: older backups open only with the key they were made with.
    BACKUP_ENCRYPTION_KEY: saved.BACKUP_ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex')
  };
  const missing = Object.entries(settings).find(([, v]) => !v || /[\s'"]/.test(v));
  if (missing) throw new Error(`${missing[0]} is missing or not right. The endpoint starts with https://. Nothing was saved.`);

  Object.assign(process.env, settings);
  const store = backupStore()!;
  const name = `check/${crypto.randomUUID()}`;
  const data = crypto.randomBytes(64);
  process.stdout.write('\nTesting the bucket... ');
  await store.put(name, data);
  if (!(await store.list('check/')).includes(name)) throw new Error('The test file was stored but is not in the list.');
  if (!(await store.get(name))?.equals(data)) throw new Error('The test file did not come back the same.');
  await store.remove(name);
  if (await store.get(name)) throw new Error('The test file could not be removed.');
  console.log('works: stored, listed, read back and removed.');

  fs.writeFileSync(FILE, Object.entries(settings).map(([k, v]) => `${k}=${v}\n`).join(''), { mode: 0o600 });
  fs.chmodSync(FILE, 0o600);
  console.log(`Saved in ${FILE}\n`);

  console.log('ENCRYPTION KEY. Copy it into your password manager now, as "FreshBite backup key":\n');
  console.log(`  ${settings.BACKUP_ENCRYPTION_KEY}\n`);
  console.log('Without it no backup can ever be opened, by anyone.');
  for (;;) {
    const typed = await ask('Paste it back from the password manager, to be sure it is there', { secret: true });
    if (typed === settings.BACKUP_ENCRYPTION_KEY) break;
    console.log('That is not the same key. Try again.');
  }
  console.log('\nDone. Last step: copy every line of that file into the settings of the host that runs the API.');
  console.log('The first backup is taken a minute after it starts. Admin > Settings shows it.');
}

main()
  .catch((err) => {
    console.error(`\n${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
