import crypto from 'crypto';

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 30;

interface OtpRecord {
  phone: string;
  codeHash: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
}

// In-memory: codes live for 5 minutes, so losing them on restart is acceptable.
const otpStore = new Map<string, OtpRecord>();

const hashCode = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export class OtpService {
  static generateCode(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  /** True when SMS is not configured and codes are only printed to the server log. */
  static isDevMode(): boolean {
    return !process.env.ARKESEL_API_KEY;
  }

  static async sendOtp(phone: string): Promise<{ success: boolean; message: string; retryAfter?: number }> {
    const existing = otpStore.get(phone);
    const now = Date.now();
    if (existing && now - existing.sentAt < RESEND_COOLDOWN_SECONDS * 1000) {
      const retryAfter = Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - (now - existing.sentAt)) / 1000);
      return { success: false, message: `Please wait ${retryAfter}s before requesting another code.`, retryAfter };
    }

    const code = this.generateCode();
    otpStore.set(phone, {
      phone,
      codeHash: hashCode(code),
      expiresAt: now + OTP_EXPIRY_MINUTES * 60 * 1000,
      sentAt: now,
      attempts: 0
    });

    const apiKey = process.env.ARKESEL_API_KEY;
    if (!apiKey) {
      if (process.env.NODE_ENV === 'production') {
        console.error('[OTP] ARKESEL_API_KEY is not set; cannot send SMS in production.');
        otpStore.delete(phone);
        return { success: false, message: 'SMS verification is temporarily unavailable.' };
      }
      console.log(`[OTP-DEV] Code for ${phone}: ${code}`);
      return { success: true, message: 'OTP sent successfully.' };
    }

    try {
      const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: process.env.ARKESEL_SENDER || 'FreshBite',
          recipients: [phone.replace('+', '')],
          message: `Your FreshBite verification code is ${code}. Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this code.`
        })
      });

      if (!res.ok) {
        console.error(`[OTP] Arkesel API error: ${res.status}`);
        otpStore.delete(phone);
        return { success: false, message: 'Failed to send verification code.' };
      }

      return { success: true, message: 'OTP sent successfully.' };
    } catch (err) {
      console.error('[OTP] Failed to send SMS:', err);
      otpStore.delete(phone);
      return { success: false, message: 'Failed to send verification code.' };
    }
  }

  static verifyOtp(phone: string, code: string): { valid: boolean; message: string } {
    const record = otpStore.get(phone);

    if (!record) {
      return { valid: false, message: 'No verification code found. Request a new one.' };
    }

    if (record.expiresAt < Date.now()) {
      otpStore.delete(phone);
      return { valid: false, message: 'Verification code has expired. Request a new one.' };
    }

    if (!safeEqual(record.codeHash, hashCode(String(code)))) {
      record.attempts += 1;
      if (record.attempts >= MAX_ATTEMPTS) {
        otpStore.delete(phone);
        return { valid: false, message: 'Too many wrong attempts. Request a new code.' };
      }
      return { valid: false, message: 'Invalid verification code.' };
    }

    otpStore.delete(phone);
    return { valid: true, message: 'Phone verified successfully.' };
  }

  /** Test helper. */
  static _reset() {
    otpStore.clear();
  }
}
