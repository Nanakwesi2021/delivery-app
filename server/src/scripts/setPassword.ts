/**
 * Set a staff member's password (kitchen, driver or admin) and activate the account.
 *
 *   npm run set-password -- kwaku@freshbite.com
 *
 * The password is read from the STAFF_PASSWORD environment variable, or asked for
 * on the terminal, so it never lands in shell history. Works while the server runs;
 * anyone signed in with the old password is signed out.
 */
import 'dotenv/config';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { closeDatabase, initDatabase, one, savePassword } from '../database/db';

async function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a); }));
}

async function main() {
  const identifier = process.argv[2];
  if (!identifier) throw new Error('Usage: npm run set-password -- <email or phone>');
  await initDatabase();
  const user = await one(`SELECT * FROM users WHERE role <> 'customer' AND (email = $1 OR phone = $2)`, [identifier.toLowerCase(), identifier]);
  if (!user) throw new Error(`No staff account found for ${identifier}.`);
  const password = process.env.STAFF_PASSWORD || (await ask(`New password for ${user.name} (${user.role}): `));
  if (!password || password.length < 10) throw new Error('Password must be at least 10 characters.');
  await savePassword(user.id, await bcrypt.hash(password, 12), 'active');
  console.log(`Password saved for ${user.name} (${user.role}).`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
