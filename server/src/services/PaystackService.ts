import crypto from 'crypto';

const secretKey = () => process.env.PAYSTACK_SECRET_KEY || '';
const PAYSTACK_BASE_URL = 'https://api.paystack.co';

export interface PaystackInitResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

export interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data: {
    status: string;
    reference: string;
    amount: number;
    currency: string;
    channel: string;
    paid_at: string;
    customer: { email: string };
    metadata: Record<string, any>;
  };
}

export interface PaystackChargeResponse {
  status: boolean;
  message: string;
  data: {
    reference: string;
    status: string;
    display_text?: string;
  };
}

// Local development only: lets the full checkout flow run without Paystack keys.
// Refused unless NODE_ENV is explicitly 'development', so it can never be on in production.
const mockPayments = new Map<string, { amount: number; metadata: Record<string, any> }>();

export class PaystackService {
  static isMockMode(): boolean {
    return process.env.PAYSTACK_MOCK === 'true' && process.env.NODE_ENV === 'development';
  }

  static isConfigured(): boolean {
    return this.isMockMode() || Boolean(secretKey());
  }

  private static headers() {
    return {
      Authorization: `Bearer ${secretKey()}`,
      'Content-Type': 'application/json'
    };
  }

  static generateReference(): string {
    return `fb_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }

  static async initializeTransaction(params: {
    email: string;
    amount: number;
    reference: string;
    callbackUrl?: string;
    metadata?: Record<string, any>;
    channels?: string[];
  }): Promise<PaystackInitResponse> {
    if (this.isMockMode()) {
      mockPayments.set(params.reference, { amount: Math.round(params.amount * 100), metadata: params.metadata || {} });
      const callback = new URL(params.callbackUrl || process.env.PAYSTACK_CALLBACK_URL || 'http://localhost:5180/payment/callback');
      callback.searchParams.set('reference', params.reference);
      callback.searchParams.set('mock', '1');
      return {
        status: true,
        message: 'Mock authorization URL created',
        data: { authorization_url: callback.toString(), access_code: 'mock', reference: params.reference }
      };
    }
    if (!secretKey()) throw new Error('Paystack is not configured.');

    const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        email: params.email,
        amount: Math.round(params.amount * 100),
        reference: params.reference,
        callback_url: params.callbackUrl || process.env.PAYSTACK_CALLBACK_URL,
        currency: 'GHS',
        channels: params.channels || ['mobile_money', 'card'],
        metadata: params.metadata || {}
      })
    });

    if (!res.ok) {
      throw new Error('Failed to initialize payment.');
    }

    return res.json();
  }

  static async chargeMobileMoney(params: {
    email: string;
    amount: number;
    reference: string;
    momoProvider: string;
    momoNumber: string;
    metadata?: Record<string, any>;
  }): Promise<PaystackChargeResponse> {
    const res = await fetch(`${PAYSTACK_BASE_URL}/charge`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        email: params.email,
        amount: Math.round(params.amount * 100),
        reference: params.reference,
        currency: 'GHS',
        mobile_money: {
          phone: params.momoNumber,
          provider: params.momoProvider
        },
        metadata: params.metadata || {}
      })
    });

    if (!res.ok) {
      throw new Error('Failed to initiate mobile money charge.');
    }

    return res.json();
  }

  static async verifyTransaction(reference: string): Promise<PaystackVerifyResponse> {
    if (this.isMockMode()) {
      const mock = mockPayments.get(reference);
      return {
        status: true,
        message: 'Mock verification',
        data: {
          status: mock ? 'success' : 'failed',
          reference,
          amount: mock?.amount || 0,
          currency: 'GHS',
          channel: 'mock',
          paid_at: new Date().toISOString(),
          customer: { email: '' },
          metadata: mock?.metadata || {}
        }
      };
    }
    if (!secretKey()) throw new Error('Paystack is not configured.');

    const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`, {
      method: 'GET',
      headers: this.headers()
    });

    if (!res.ok) {
      throw new Error('Failed to verify payment.');
    }

    return res.json();
  }

  static verifyWebhookSignature(body: string | Buffer, signature: string | undefined): boolean {
    const key = secretKey();
    if (!key || !signature) return false;
    const expected = Buffer.from(crypto.createHmac('sha512', key).update(body).digest('hex'));
    const given = Buffer.from(String(signature));
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
  }
}
