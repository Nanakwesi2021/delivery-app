import crypto from 'crypto';
import { one, run, tx } from '../database/db';
import { getJwtSecret } from './AuthService';

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 30;

// Every SMS costs money and every code is a chance to guess, so both are capped.
const HOUR = 60 * 60_000;
const MAX_CODES_PER_HOUR = 5;
const MAX_CODES_PER_DAY = 10;
const MAX_WRONG_PER_HOUR = 15;
const dailySmsCap = () => {
  const n = Number(process.env.OTP_DAILY_SMS_CAP);
  return Number.isFinite(n) && n > 0 ? n : 1000;
};

/** Codes may be printed to the log only where NODE_ENV says so, never by default. */
const isLocal = () => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';

/** Six digits are quickly tried one by one, so the hash is keyed with our own secret. */
const hashCode = (phone: string, code: string) => crypto.createHmac('sha256', getJwtSecret()).update(`otp:${phone}:${code}`).digest('hex');

const iso = (ms: number) => new Date(ms).toISOString();
const forgetCode = (phone: string) => run('DELETE FROM otp_codes WHERE phone = $1', [phone]);
const note = (phone: string, kind: 'sent' | 'wrong', now: number) => run('INSERT INTO otp_events (phone, kind, at) VALUES ($1, $2, $3)', [phone, kind, iso(now)]);
const wrongThisHour = async (phone: string, now: number) =>
  (await one(`SELECT count(*) AS n FROM otp_events WHERE phone = $1 AND kind = 'wrong' AND at > $2`, [phone, iso(now - HOUR)])).n;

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
    return !process.env.ARKESEL_API_KEY && isLocal();
  }

  /** Checks the limits and saves a new code, all at once. Returns the code, or why not. */
  private static reserve(phone: string): Promise<{ code: string } | { message: string; retryAfter?: number }> {
    return tx(async () => {
      const now = Date.now();
      const existing = await one('SELECT sent_at FROM otp_codes WHERE phone = $1', [phone]);
      const wait = existing ? Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - (now - Date.parse(existing.sent_at))) / 1000) : 0;
      if (wait > 0) return { message: `Please wait ${wait}s before requesting another code.`, retryAfter: wait };

      const sent = await one(
        `SELECT count(*) FILTER (WHERE at > $2) AS hour, count(*) AS day FROM otp_events WHERE phone = $1 AND kind = 'sent' AND at > $3`,
        [phone, iso(now - HOUR), iso(now - 24 * HOUR)]
      );
      if (sent.hour >= MAX_CODES_PER_HOUR || sent.day >= MAX_CODES_PER_DAY || (await wrongThisHour(phone, now)) >= MAX_WRONG_PER_HOUR) {
        return { message: 'Too many codes for this number. Please try again later.', retryAfter: 3600 };
      }
      const today = await one(`SELECT count(*) AS n FROM otp_events WHERE kind = 'sent' AND at >= $1`, [`${iso(now).slice(0, 10)}T00:00:00.000Z`]);
      if (today.n >= dailySmsCap()) {
        console.error('[OTP] Daily SMS cap reached. Raise OTP_DAILY_SMS_CAP if this is real traffic.');
        return { message: 'SMS verification is temporarily unavailable.' };
      }

      const code = this.generateCode();
      await note(phone, 'sent', now);
      await run(
        `INSERT INTO otp_codes (phone, code_hash, attempts, sent_at, expires_at) VALUES ($1, $2, 0, $3, $4)
         ON CONFLICT (phone) DO UPDATE SET code_hash = excluded.code_hash, attempts = 0, sent_at = excluded.sent_at, expires_at = excluded.expires_at`,
        [phone, hashCode(phone, code), iso(now), iso(now + OTP_EXPIRY_MINUTES * 60_000)]
      );
      return { code };
    });
  }

  static async sendOtp(phone: string): Promise<{ success: boolean; message: string; retryAfter?: number }> {
    const reserved = await this.reserve(phone);
    if (!('code' in reserved)) return { success: false, ...reserved };
    const { code } = reserved;

    const apiKey = process.env.ARKESEL_API_KEY;
    if (!apiKey) {
      if (!isLocal()) {
        console.error('[OTP] ARKESEL_API_KEY is not set; cannot send SMS.');
        await forgetCode(phone);
        return { success: false, message: 'SMS verification is temporarily unavailable.' };
      }
      console.log(`[OTP-DEV] Code for ${phone}: ${code}`);
      return { success: true, message: 'OTP sent successfully.' };
    }

    try {
      const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
        method: 'POST',
        signal: AbortSignal.timeout(15_000),
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: process.env.ARKESEL_SENDER || 'FreshBite',
          recipients: [phone.replace('+', '')],
          message: `Your FreshBite verification code is ${code}. Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this code.`
        })
      });

      if (!res.ok) {
        console.error(`[OTP] Arkesel API error: ${res.status}`);
        await forgetCode(phone);
        return { success: false, message: 'Failed to send verification code.' };
      }

      return { success: true, message: 'OTP sent successfully.' };
    } catch (err) {
      console.error('[OTP] Failed to send SMS:', err);
      await forgetCode(phone);
      return { success: false, message: 'Failed to send verification code.' };
    }
  }

  static verifyOtp(phone: string, code: string): Promise<{ valid: boolean; message: string }> {
    return tx(async () => {
      const now = Date.now();
      const record = await one('SELECT * FROM otp_codes WHERE phone = $1', [phone]);
      if (!record) return { valid: false, message: 'No verification code found. Request a new one.' };

      if (Date.parse(record.expires_at) < now) {
        await forgetCode(phone);
        return { valid: false, message: 'Verification code has expired. Request a new one.' };
      }

      if (!safeEqual(record.code_hash, hashCode(phone, String(code)))) {
        await note(phone, 'wrong', now);
        if (record.attempts + 1 >= MAX_ATTEMPTS || (await wrongThisHour(phone, now)) >= MAX_WRONG_PER_HOUR) {
          await forgetCode(phone);
          return { valid: false, message: 'Too many wrong attempts. Request a new code.' };
        }
        await run('UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = $1', [phone]);
        return { valid: false, message: 'Invalid verification code.' };
      }

      await forgetCode(phone);
      return { valid: true, message: 'Phone verified successfully.' };
    });
  }

  /** Test helper. */
  static async _reset() {
    await run('DELETE FROM otp_codes');
    await run('DELETE FROM otp_events');
  }
}
