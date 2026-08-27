import crypto from 'crypto';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';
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

export class PaystackService {
  private static headers() {
    return {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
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
    const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`, {
      method: 'GET',
      headers: this.headers()
    });

    if (!res.ok) {
      throw new Error('Failed to verify payment.');
    }

    return res.json();
  }

  static verifyWebhookSignature(body: string, signature: string): boolean {
    const hash = crypto
      .createHmac('sha512', PAYSTACK_SECRET_KEY)
      .update(body)
      .digest('hex');
    return hash === signature;
  }
}
