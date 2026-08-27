import crypto from 'crypto';
import { db } from '../database/db';

const ARKESEL_API_KEY = process.env.ARKESEL_API_KEY || '';
const ARKESEL_SENDER = process.env.ARKESEL_SENDER || 'FreshBite';
const OTP_EXPIRY_MINUTES = 5;

interface OtpRecord {
  phone: string;
  code: string;
  expiresAt: string;
  verified: boolean;
}

const otpStore = new Map<string, OtpRecord>();

export class OtpService {
  static generateCode(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  static async sendOtp(phone: string): Promise<{ success: boolean; message: string }> {
    const code = this.generateCode();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();

    otpStore.set(phone, { phone, code, expiresAt, verified: false });

    if (!ARKESEL_API_KEY) {
      console.log(`[OTP-DEV] Code for ${phone}: ${code}`);
      return { success: true, message: 'OTP sent successfully.' };
    }

    try {
      const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
        method: 'POST',
        headers: {
          'api-key': ARKESEL_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sender: ARKESEL_SENDER,
          recipients: [phone],
          message: `Your FreshBite verification code is ${code}. Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this code.`
        })
      });

      if (!res.ok) {
        console.error(`[OTP] Arkesel API error: ${res.status}`);
        return { success: false, message: 'Failed to send verification code.' };
      }

      return { success: true, message: 'OTP sent successfully.' };
    } catch (err) {
      console.error('[OTP] Failed to send SMS:', err);
      return { success: false, message: 'Failed to send verification code.' };
    }
  }

  static verifyOtp(phone: string, code: string): { valid: boolean; message: string } {
    const record = otpStore.get(phone);

    if (!record) {
      return { valid: false, message: 'No verification code found. Request a new one.' };
    }

    if (new Date(record.expiresAt) < new Date()) {
      otpStore.delete(phone);
      return { valid: false, message: 'Verification code has expired. Request a new one.' };
    }

    if (record.verified) {
      return { valid: false, message: 'This code has already been used.' };
    }

    if (record.code !== code) {
      return { valid: false, message: 'Invalid verification code.' };
    }

    record.verified = true;
    otpStore.delete(phone);
    return { valid: true, message: 'Phone verified successfully.' };
  }
}
