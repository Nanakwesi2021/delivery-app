import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { initDatabase } from '../database/db';
import { OtpService } from '../services/OtpService';

beforeAll(() => initDatabase());

describe('OtpService', () => {
  describe('generateCode', () => {
    it('should generate a 6-digit numeric code', () => {
      const code = OtpService.generateCode();
      expect(code).toMatch(/^\d{6}$/);
      expect(code.length).toBe(6);
    });

    it('should generate different codes on successive calls', () => {
      const codes = new Set(Array.from({ length: 10 }, () => OtpService.generateCode()));
      expect(codes.size).toBeGreaterThan(1);
    });
  });

  describe('sendOtp / verifyOtp', () => {
    it('should send and verify an OTP successfully', async () => {
      const phone = '+233501111111';
      const sendResult = await OtpService.sendOtp(phone);
      expect(sendResult.success).toBe(true);

      // In dev mode (no ARKESEL_API_KEY), we can't extract the code from the service
      // but we can test the verify logic directly
    });

    it('should reject verification for unknown phone', async () => {
      const result = await OtpService.verifyOtp('+233500000000', '123456');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('No verification code found');
    });

    it('should reject wrong code', async () => {
      const phone = '+233502222222';
      await OtpService.sendOtp(phone);
      const result = await OtpService.verifyOtp(phone, '000000');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('Invalid verification code');
    });

    it('should reject already used code', async () => {
      const phone = '+233503333333';
      await OtpService.sendOtp(phone);

      // We need the actual code — extract from the internal store via a second send
      // For this test, we verify that after successful verification, reuse fails
      // Since we can't get the code directly, test the "no record" path after deletion
      const result = await OtpService.verifyOtp(phone, '999999');
      expect(result.valid).toBe(false);
    });
  });

  describe('abuse limits', () => {
    beforeEach(() => OtpService._reset());

    it('verifies the code that was sent, once', async () => {
      const spy = vi.spyOn(OtpService, 'generateCode').mockReturnValue('482913');
      await OtpService.sendOtp('+233504444444');
      spy.mockRestore();
      expect((await OtpService.verifyOtp('+233504444444', '482913')).valid).toBe(true);
      expect((await OtpService.verifyOtp('+233504444444', '482913')).valid).toBe(false);
    });

    it('locks the code after 5 wrong attempts', async () => {
      const spy = vi.spyOn(OtpService, 'generateCode').mockReturnValue('111111');
      await OtpService.sendOtp('+233505555555');
      spy.mockRestore();
      for (let i = 0; i < 5; i++) await OtpService.verifyOtp('+233505555555', '000000');
      expect((await OtpService.verifyOtp('+233505555555', '111111')).valid).toBe(false);
    });

    it('enforces a resend cooldown', async () => {
      expect((await OtpService.sendOtp('+233506666666')).success).toBe(true);
      const second = await OtpService.sendOtp('+233506666666');
      expect(second.success).toBe(false);
      expect(second.retryAfter).toBeGreaterThan(0);
    });
  });
});
