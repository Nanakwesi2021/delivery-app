/**
 * Set a staff member's password (kitchen, driver or admin) and activate the account.
 *
 *   npm run set-password -- kwaku@freshbite.com
 *
 * The password is read from the STAFF_PASSWORD environment variable, or asked for
 * on the terminal, so it never lands in shell history.
 */
import 'dotenv/config';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { db, initDatabase } from '../database/db';

async function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a); }));
}

async function main() {
  initDatabase();
  const identifier = process.argv[2];
  if (!identifier) {
    console.error('Usage: npm run set-password -- <email or phone>');
    process.exit(1);
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ? OR phone = ?').get(identifier.toLowerCase(), identifier) as any;
  if (!user) {
    console.error(`No user found for ${identifier}`);
    process.exit(1);
  }
  const password = process.env.STAFF_PASSWORD || (await ask(`New password for ${user.name} (${user.role}): `));
  if (!password || password.length < 10) {
    console.error('Password must be at least 10 characters.');
    process.exit(1);
  }
  user.password_hash = await bcrypt.hash(password, 12);
  user.status = 'active';
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(user.password_hash, user.id);
  console.log(`Password set for ${user.name} (${user.role}). Account is active.`);
}

main();
