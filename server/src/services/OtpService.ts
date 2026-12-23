import crypto from 'crypto';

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

interface OtpRecord {
  phone: string;
  codeHash: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
}

// In-memory: codes live for 5 minutes, so losing them on restart is acceptable.
const otpStore = new Map<string, OtpRecord>();

/** Send and wrong-guess times per phone, kept across resends. */
const history = new Map<string, { sent: number[]; wrong: number[] }>();
let smsToday = { day: '', count: 0 };

function historyFor(phone: string, now: number) {
  const h = history.get(phone) || { sent: [], wrong: [] };
  h.sent = h.sent.filter((t) => now - t < 24 * HOUR);
  h.wrong = h.wrong.filter((t) => now - t < HOUR);
  history.set(phone, h);
  return h;
}

/** Forget expired codes and idle numbers. */
function prune(now: number) {
  for (const [p, r] of otpStore) if (r.expiresAt < now) otpStore.delete(p);
  for (const [p, h] of history) if (!h.sent.some((t) => now - t < 24 * HOUR)) history.delete(p);
}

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
    return !process.env.ARKESEL_API_KEY && isLocal();
  }

  static async sendOtp(phone: string): Promise<{ success: boolean; message: string; retryAfter?: number }> {
    const existing = otpStore.get(phone);
    const now = Date.now();
    if (existing && now - existing.sentAt < RESEND_COOLDOWN_SECONDS * 1000) {
      const retryAfter = Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - (now - existing.sentAt)) / 1000);
      return { success: false, message: `Please wait ${retryAfter}s before requesting another code.`, retryAfter };
    }

    prune(now);
    const h = historyFor(phone, now);
    const lastHour = h.sent.filter((t) => now - t < HOUR);
    if (lastHour.length >= MAX_CODES_PER_HOUR || h.sent.length >= MAX_CODES_PER_DAY || h.wrong.length >= MAX_WRONG_PER_HOUR) {
      return { success: false, message: 'Too many codes for this number. Please try again later.', retryAfter: 3600 };
    }
    const day = new Date(now).toISOString().slice(0, 10);
    if (smsToday.day !== day) smsToday = { day, count: 0 };
    if (smsToday.count >= dailySmsCap()) {
      console.error('[OTP] Daily SMS cap reached. Raise OTP_DAILY_SMS_CAP if this is real traffic.');
      return { success: false, message: 'SMS verification is temporarily unavailable.' };
    }
    smsToday.count += 1;
    h.sent.push(now);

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
      if (!isLocal()) {
        console.error('[OTP] ARKESEL_API_KEY is not set; cannot send SMS.');
        otpStore.delete(phone);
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
      const h = historyFor(phone, Date.now());
      h.wrong.push(Date.now());
      if (record.attempts >= MAX_ATTEMPTS || h.wrong.length >= MAX_WRONG_PER_HOUR) {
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
    history.clear();
  }
}
