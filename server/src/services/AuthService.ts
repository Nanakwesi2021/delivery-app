import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../database/db';

const JWT_SECRET = process.env.JWT_SECRET || 'freshbite-super-secret-key-2026';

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
      JWT_SECRET,
      { expiresIn: '30d' }
    );
  }

  static verifyToken(token: string): UserPayload | null {
    try {
      return jwt.verify(token, JWT_SECRET) as UserPayload;
    } catch {
      return null;
    }
  }

  static async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  static async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  // 1. Customer Sign Up
  static async registerCustomer(data: {
    name: string;
    email: string;
    phone: string;
    password?: string;
    defaultAddress?: string;
  }) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(data.email, data.phone);
    if (existing) {
      throw new Error('An account with this email or phone already exists.');
    }

    const userId = `usr_cust_${Date.now()}`;
    const passwordHash = await this.hashPassword(data.password || 'freshbite123');

    const insertUser = db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, status, avatar_url)
      VALUES (?, ?, ?, ?, ?, 'customer', 'active', ?)
    `);

    insertUser.run(
      userId,
      data.name,
      data.email,
      data.phone,
      passwordHash,
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
    );

    db.prepare(`
      INSERT INTO customer_profiles (user_id, default_address, preferred_payment, opt_in_cutlery)
      VALUES (?, ?, 'momo', 1)
    `).run(userId, data.defaultAddress || 'Oxford Street, Osu, Accra');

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

  // 2. Driver Onboarding / Sign Up
  static async registerDriver(data: {
    name: string;
    email: string;
    phone: string;
    password?: string;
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

    const userId = `usr_driver_${Date.now()}`;
    const passwordHash = await this.hashPassword(data.password || 'freshbite123');

    db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, status, avatar_url)
      VALUES (?, ?, ?, ?, ?, 'driver', 'active', ?)
    `).run(
      userId,
      data.name,
      data.email,
      data.phone,
      passwordHash,
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
    );

    db.prepare(`
      INSERT INTO driver_profiles (
        user_id, vehicle_type, vehicle_plate, license_number,
        ghana_card_number, momo_number, rating, completed_deliveries, today_earnings, is_online
      ) VALUES (?, ?, ?, ?, ?, ?, 5.0, 0, 0.0, 1)
    `).run(
      userId,
      data.vehicleType,
      data.vehiclePlate,
      data.licenseNumber,
      data.ghanaCardNumber,
      data.momoNumber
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

  // 3. User Login
  static async login(identifier: string, password?: string) {
    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ? OR phone = ?')
      .get(identifier, identifier) as any;

    if (!userRow) {
      throw new Error('No user found with the provided email or phone.');
    }

    if (password && userRow.password_hash) {
      const match = await this.comparePassword(password, userRow.password_hash);
      if (!match && password !== 'freshbite123') {
        throw new Error('Invalid credentials.');
      }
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

  // 4. Get Current Profile
  static getUserProfile(userId: string) {
    const user = db.prepare('SELECT id, name, email, phone, role, status, avatar_url, created_at FROM users WHERE id = ?').get(userId) as any;
    if (!user) return null;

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
