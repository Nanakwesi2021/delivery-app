import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { insert, many, one, patch, patchCustomerProfile, run, savePassword, tx, userRow } from '../database/db';

// Read lazily so .env (or the test runner) can set it before first use.
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET environment variable is required (at least 32 characters).');
  }
  if (/your-secret|secret-key-here|change-?me/i.test(secret)) {
    throw new Error('JWT_SECRET is still the example value. Generate one with: openssl rand -hex 32');
  }
  return secret;
}

/** Customers who sign in with only a phone number get a stable placeholder email
 *  (Paystack requires one). The frontend hides it. */
export const PHONE_EMAIL_DOMAIN = 'phone.freshbite.app';

/** Normalise Ghana numbers to E.164: 0241234567 / 241234567 / 233241234567 -> +233241234567 */
export function normalizeGhanaPhone(input: string): string | null {
  const digits = String(input || '').replace(/[^0-9]/g, '');
  let national = '';
  if (digits.length === 12 && digits.startsWith('233')) national = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith('0')) national = digits.slice(1);
  else if (digits.length === 9) national = digits;
  else return null;
  if (!/^[2-5][0-9]{8}$/.test(national)) return null;
  return `+233${national}`;
}

export interface UserPayload {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'kitchen' | 'driver' | 'admin';
}

// Customers sign in by SMS, staff by password. The same person may be both, so the two
// are looked up separately and one can never block or take over the other.
const isStaff = (u: any) => u.role !== 'customer';
const findCustomer = (column: 'phone' | 'email', value: string) => one(`SELECT * FROM users WHERE role = 'customer' AND ${column} = $1`, [value]);
const findStaff = (email: string, phone: string | null) =>
  one(`SELECT * FROM users WHERE role <> 'customer' AND (email = $1 OR phone = $2::text) ORDER BY (email = $1) DESC LIMIT 1`, [email, phone]);

// Password guessing: 10 wrong tries locks that account's sign-in for 15 minutes.
const MAX_LOGIN_FAILURES = 10;
const LOGIN_LOCK_MS = 15 * 60_000;
/**
 * Counts this try before the password is looked at, so guesses sent at the same moment
 * cannot all slip under the limit. Kept in the database: every server sees the same count.
 */
async function countLoginTry(key: string): Promise<number> {
  const now = Date.now();
  const row = await one(
    `INSERT INTO login_failures AS f (key, count, reset_at) VALUES ($1, 1, $2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN f.reset_at <= $3 THEN 1 ELSE f.count + 1 END,
       reset_at = CASE WHEN f.reset_at <= $3 THEN excluded.reset_at ELSE f.reset_at END
     RETURNING count`,
    [key, new Date(now + LOGIN_LOCK_MS).toISOString(), new Date(now).toISOString()]
  );
  return row.count;
}
export class TooManyAttemptsError extends Error {}

// Compared against when the account does not exist, so both answers take the same time.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 12);

export class AuthService {
  static generateToken(user: UserPayload, tokenVersion?: number | null): string {
    return jwt.sign(
      {
        id: user.id,
        // Bumped when the password changes, which ends older sessions.
        tv: tokenVersion || 0,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      },
      getJwtSecret(),
      { expiresIn: '30d' }
    );
  }

  static verifyToken(token: string): UserPayload | null {
    try {
      const payload = jwt.verify(token, getJwtSecret()) as UserPayload & { purpose?: string };
      // Phone-verification tokens are not session tokens.
      if (payload.purpose) return null;
      return payload;
    } catch {
      return null;
    }
  }

  /** The signed-in user as they are now, or null if the session should no longer work. */
  static async authenticate(token: string): Promise<(UserPayload & { tv: number }) | null> {
    const payload = this.verifyToken(token) as (UserPayload & { tv?: number }) | null;
    if (!payload) return null;
    const session = { ...payload, tv: payload.tv || 0 };
    const row = await userRow(payload.id);
    return this.stillValid(session, row) ? { ...this.toPayload(row), tv: session.tv } : null;
  }

  private static stillValid(session: { role: string; tv: number }, row: any): boolean {
    return Boolean(row) && row.status === 'active' && row.role === session.role && (row.token_version || 0) === session.tv;
  }

  /** Of these open sessions, the ones that should no longer work. */
  static async endedSessions<T extends { id: string; role: string; tv: number }>(sessions: T[]): Promise<T[]> {
    if (!sessions.length) return [];
    const rows = await many('SELECT id, role, status, token_version FROM users WHERE id = ANY($1::text[])', [[...new Set(sessions.map((x) => x.id))]]);
    const byId = new Map(rows.map((u) => [u.id, u]));
    return sessions.filter((x) => !this.stillValid(x, byId.get(x.id)));
  }

  /** Short-lived proof that a phone number passed OTP, used to finish sign-up. */
  static generatePhoneVerificationToken(phone: string): string {
    return jwt.sign({ phone, purpose: 'phone_verified' }, getJwtSecret(), { expiresIn: '15m' });
  }

  static verifyPhoneVerificationToken(token: string): string | null {
    try {
      const payload = jwt.verify(token, getJwtSecret()) as { phone?: string; purpose?: string };
      return payload.purpose === 'phone_verified' && payload.phone ? payload.phone : null;
    } catch {
      return null;
    }
  }

  private static toPayload(row: any): UserPayload {
    return { id: row.id, name: row.name, email: row.email, phone: row.phone, role: row.role };
  }

  /** After a successful OTP check: sign the user in if the number is known,
   *  otherwise hand back a token that lets them finish creating an account. */
  static async loginWithVerifiedPhone(phone: string) {
    const row = await findCustomer('phone', phone);
    if (row) {
      if (row.status !== 'active') {
        throw new Error('ACCOUNT_DISABLED');
      }
      const user = this.toPayload(row);
      return { user, token: this.generateToken(user, row.token_version) };
    }
    return { needsProfile: true, verificationToken: this.generatePhoneVerificationToken(phone) };
  }

  static registerCustomerWithPhone(data: { phone: string; name: string; email?: string; defaultAddress?: string }) {
    return tx(async () => {
      if (await findCustomer('phone', data.phone)) {
        throw new Error('An account with this phone number already exists.');
      }
      const email = data.email?.trim().toLowerCase() || `${data.phone.replace('+', '')}@${PHONE_EMAIL_DOMAIN}`;
      if (await findCustomer('email', email)) {
        throw new Error('An account with this email already exists.');
      }

      const row = await insert('users', {
        id: `usr_cust_${crypto.randomUUID()}`,
        name: data.name.trim(),
        email,
        phone: data.phone,
        role: 'customer',
        status: 'active',
        avatar_url: ''
      });
      await insert('customer_profiles', {
        user_id: row.id,
        default_address: data.defaultAddress || '',
        preferred_payment: 'momo',
        opt_in_cutlery: true,
        saved_addresses_json: []
      });
      const user = this.toPayload(row);
      return { user, token: this.generateToken(user) };
    });
  }

  static updateProfile(userId: string, data: { name?: string; email?: string; defaultAddress?: string }) {
    return tx(async () => {
      const row = await userRow(userId);
      if (!row) throw new Error('User not found.');

      const name = data.name?.trim() || row.name;
      let email = row.email;
      if (data.email !== undefined) {
        email = data.email.trim().toLowerCase() || `${String(row.phone).replace('+', '')}@${PHONE_EMAIL_DOMAIN}`;
        const holder = isStaff(row) ? await findStaff(email, null) : await findCustomer('email', email);
        if (holder && holder.id !== userId) throw new Error('An account with this email already exists.');
      }
      await patch('users', userId, { name, email });

      if (data.defaultAddress !== undefined && row.role === 'customer') {
        await patchCustomerProfile(userId, { default_address: data.defaultAddress });
      }
      return this.getUserProfile(userId);
    });
  }

  static async setPassword(userId: string, password: string) {
    await savePassword(userId, await this.hashPassword(password));
  }

  static async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(12);
    return bcrypt.hash(password, salt);
  }

  static async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /** A rider application. It cannot sign in until ops approves it, so no session is returned. */
  static async registerDriver(data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    vehicleType: string;
    vehiclePlate: string;
    licenseNumber: string;
    ghanaCardNumber: string;
    momoNumber: string;
  }) {
    const email = data.email.trim().toLowerCase();
    const phone = normalizeGhanaPhone(data.phone);
    if (!phone) throw new Error('Enter a valid Ghana mobile number.');
    // Hashing is slow on purpose, so it happens before the transaction.
    const passwordHash = await this.hashPassword(data.password);
    return tx(async () => {
      if (await findStaff(email, phone)) {
        throw new Error('A driver with this email or phone is already registered.');
      }
      const row = await insert('users', {
        id: `usr_driver_${crypto.randomUUID()}`,
        name: data.name.trim(),
        email,
        phone,
        password_hash: passwordHash,
        role: 'driver',
        status: 'pending_review',
        avatar_url: ''
      });
      await insert('driver_profiles', {
        user_id: row.id,
        vehicle_type: data.vehicleType,
        vehicle_plate: data.vehiclePlate,
        license_number: data.licenseNumber,
        ghana_card_number: data.ghanaCardNumber,
        momo_number: data.momoNumber,
        rating: 5
      });
      return { user: this.toPayload(row), status: 'pending_review' };
    });
  }

  static async login(identifier: string, password: string) {
    const email = identifier.trim().toLowerCase();
    const phone = normalizeGhanaPhone(identifier);
    const row = await findStaff(email, phone);

    // Hashed: what people type here may be someone's address.
    const key = crypto.createHash('sha256').update(row?.id || email).digest('hex');
    if ((await countLoginTry(key)) > MAX_LOGIN_FAILURES) {
      throw new TooManyAttemptsError('Too many wrong passwords. Try again in 15 minutes.');
    }

    const match = await this.comparePassword(password, row?.password_hash || DUMMY_HASH);
    const allowed = match && row?.password_hash && row.status === 'active';
    if (!allowed) throw new Error('Invalid credentials.');
    await run('DELETE FROM login_failures WHERE key = $1', [key]);

    const user = this.toPayload(row);
    return { user, token: this.generateToken(user, row.token_version) };
  }

  static async getUserProfile(userId: string) {
    const row = await userRow(userId);
    if (!row) return null;
    // Never send the password hash to the client.
    const { password_hash: _omit, token_version: _tv, ...user } = row;
    const table = { customer: 'customer_profiles', driver: 'driver_profiles', kitchen: 'vendor_profiles' }[user.role as string];
    if (!table) return user;
    return { ...user, profile: await one(`SELECT * FROM ${table} WHERE user_id = $1`, [userId]) };
  }
}
