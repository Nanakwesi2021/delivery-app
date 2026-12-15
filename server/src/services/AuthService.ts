import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../database/db';

// Read lazily so .env (or the test runner) can set it before first use.
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET environment variable is required (at least 32 characters).');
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

export class AuthService {
  static generateToken(user: UserPayload): string {
    return jwt.sign(
      {
        id: user.id,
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
  static loginWithVerifiedPhone(phone: string) {
    const row = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as any;
    if (row) {
      if (row.role !== 'customer') {
        // Staff sign in with their password, not SMS.
        throw new Error('STAFF_ACCOUNT');
      }
      if (row.status && row.status !== 'active') {
        throw new Error('ACCOUNT_DISABLED');
      }
      const user = this.toPayload(row);
      return { user, token: this.generateToken(user) };
    }
    return { needsProfile: true, verificationToken: this.generatePhoneVerificationToken(phone) };
  }

  static registerCustomerWithPhone(data: { phone: string; name: string; email?: string; defaultAddress?: string }) {
    const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(data.phone);
    if (existing) {
      throw new Error('An account with this phone number already exists.');
    }
    const email = data.email?.trim().toLowerCase() || `${data.phone.replace('+', '')}@${PHONE_EMAIL_DOMAIN}`;
    const emailTaken = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(email, data.phone);
    if (emailTaken) {
      throw new Error('An account with this email already exists.');
    }

    const userId = `usr_cust_${crypto.randomUUID()}`;
    db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, status, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, data.name.trim(), email, data.phone, null, 'customer', 'active', '');

    db.prepare(`
      INSERT INTO customer_profiles (user_id, default_address, preferred_payment, opt_in_cutlery)
      VALUES (?, ?, ?, ?)
    `).run(userId, data.defaultAddress || '', 'momo', 1);

    const user: UserPayload = { id: userId, name: data.name.trim(), email, phone: data.phone, role: 'customer' };
    return { user, token: this.generateToken(user) };
  }

  static updateProfile(userId: string, data: { name?: string; email?: string; defaultAddress?: string }) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    if (!row) throw new Error('User not found.');

    const name = data.name?.trim() || row.name;
    let email = row.email;
    if (data.email !== undefined) {
      const wanted = data.email.trim().toLowerCase();
      email = wanted || `${String(row.phone).replace('+', '')}@${PHONE_EMAIL_DOMAIN}`;
      const clash = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(email, '__none__') as any;
      if (clash && clash.id !== userId) throw new Error('An account with this email already exists.');
    }
    db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(name, email, userId);

    if (data.defaultAddress !== undefined && row.role === 'customer') {
      db.prepare('UPDATE customer_profiles SET default_address = ? WHERE user_id = ?').run(data.defaultAddress, userId);
    }
    return this.getUserProfile(userId);
  }

  static async setPassword(userId: string, password: string) {
    const hash = await this.hashPassword(password);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, userId);
  }

  static async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(12);
    return bcrypt.hash(password, salt);
  }

  static async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  static async registerCustomer(data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    defaultAddress?: string;
  }) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(data.email, data.phone);
    if (existing) {
      throw new Error('An account with this email or phone already exists.');
    }

    const userId = `usr_cust_${crypto.randomUUID()}`;
    const passwordHash = await this.hashPassword(data.password);

    const insertUser = db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, status, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertUser.run(
      userId,
      data.name,
      data.email,
      data.phone,
      passwordHash,
      'customer',
      'active',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
    );

    db.prepare(`
      INSERT INTO customer_profiles (user_id, default_address, preferred_payment, opt_in_cutlery)
      VALUES (?, ?, ?, ?)
    `).run(userId, data.defaultAddress || '', 'momo', 1);

    const user: UserPayload = {
      id: userId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      role: 'customer'
    };

    const token = this.generateToken(user);
    return { user, token };
  }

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
    const existing = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(data.email, data.phone);
    if (existing) {
      throw new Error('A driver with this email or phone is already registered.');
    }

    const userId = `usr_driver_${crypto.randomUUID()}`;
    const passwordHash = await this.hashPassword(data.password);

    db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, status, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      data.name,
      data.email,
      data.phone,
      passwordHash,
      'driver',
      'pending_review',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
    );

    db.prepare(`
      INSERT INTO driver_profiles (
        user_id, vehicle_type, vehicle_plate, license_number,
        ghana_card_number, momo_number, rating, completed_deliveries, today_earnings, is_online
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      data.vehicleType,
      data.vehiclePlate,
      data.licenseNumber,
      data.ghanaCardNumber,
      data.momoNumber,
      5.0,
      0,
      0.0,
      0
    );

    const user: UserPayload = {
      id: userId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      role: 'driver'
    };

    const token = this.generateToken(user);
    return { user, token };
  }

  static async login(identifier: string, password: string) {
    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ? OR phone = ?')
      .get(identifier.trim().toLowerCase(), normalizeGhanaPhone(identifier) || identifier.trim()) as any;

    if (!userRow) {
      throw new Error('Invalid credentials.');
    }

    if (userRow.status && userRow.status !== 'active') {
      throw new Error('Invalid credentials.');
    }

    if (!userRow.password_hash) {
      throw new Error('Invalid credentials.');
    }

    const match = await this.comparePassword(password, userRow.password_hash);
    if (!match) {
      throw new Error('Invalid credentials.');
    }

    const user: UserPayload = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      role: userRow.role
    };

    const token = this.generateToken(user);
    return { user, token };
  }

  static getUserProfile(userId: string) {
    const row = db.prepare('SELECT id, name, email, phone, role, status, avatar_url, created_at FROM users WHERE id = ?').get(userId) as any;
    if (!row) return null;
    // Never send the password hash to the client.
    const { password_hash: _omit, ...user } = row;

    if (user.role === 'customer') {
      const profile = db.prepare('SELECT * FROM customer_profiles WHERE user_id = ?').get(userId);
      return { ...user, profile };
    } else if (user.role === 'driver') {
      const profile = db.prepare('SELECT * FROM driver_profiles WHERE user_id = ?').get(userId);
      return { ...user, profile };
    } else if (user.role === 'kitchen') {
      const profile = db.prepare('SELECT * FROM vendor_profiles WHERE user_id = ?').get(userId);
      return { ...user, profile };
    }

    return user;
  }
}
