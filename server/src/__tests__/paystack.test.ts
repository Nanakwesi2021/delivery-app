import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { PaystackService } from '../services/PaystackService';

describe('PaystackService', () => {
  describe('generateReference', () => {
    it('should generate a reference with fb_ prefix', () => {
      const ref = PaystackService.generateReference();
      expect(ref).toMatch(/^fb_[a-z0-9]{16}$/);
    });

    it('should generate unique references', () => {
      const refs = new Set(Array.from({ length: 20 }, () => PaystackService.generateReference()));
      expect(refs.size).toBe(20);
    });
  });

  describe('verifyWebhookSignature', () => {
    it('should verify a valid HMAC-SHA512 signature', () => {
      const secret = 'sk_test_example_key';
      const body = JSON.stringify({ event: 'charge.success', data: { reference: 'test' } });

      process.env.PAYSTACK_SECRET_KEY = secret;
      const expectedHash = crypto.createHmac('sha512', secret).update(body).digest('hex');

      expect(PaystackService.verifyWebhookSignature(body, expectedHash)).toBe(true);
    });

    it('should reject an invalid signature', () => {
      const body = JSON.stringify({ event: 'charge.success' });
      expect(PaystackService.verifyWebhookSignature(body, 'invalid-signature')).toBe(false);
    });
  });
});
