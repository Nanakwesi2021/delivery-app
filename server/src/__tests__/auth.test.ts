import { describe, it, expect, beforeEach } from 'vitest';

process.env.JWT_SECRET = 'test-secret-key-for-unit-tests-minimum-32-chars';

import { AuthService } from '../services/AuthService';

describe('AuthService', () => {
  describe('hashPassword / comparePassword', () => {
    it('should hash and verify a password', async () => {
      const password = 'SecurePass123!';
      const hash = await AuthService.hashPassword(password);
      expect(hash).not.toBe(password);
      expect(await AuthService.comparePassword(password, hash)).toBe(true);
      expect(await AuthService.comparePassword('wrong', hash)).toBe(false);
    });
  });

  describe('generateToken / verifyToken', () => {
    it('should generate a valid JWT and verify it', () => {
      const user = {
        id: 'usr_test_1',
        name: 'Test User',
        email: 'test@freshbite.com',
        phone: '+233501234567',
        role: 'customer' as const
      };

      const token = AuthService.generateToken(user);
      expect(token).toBeTruthy();
      expect(typeof token).toBe('string');

      const payload = AuthService.verifyToken(token);
      expect(payload).not.toBeNull();
      expect(payload!.id).toBe(user.id);
      expect(payload!.email).toBe(user.email);
      expect(payload!.role).toBe('customer');
    });

    it('should reject an invalid token', () => {
      const payload = AuthService.verifyToken('invalid.token.here');
      expect(payload).toBeNull();
    });

    it('should reject an empty token', () => {
      const payload = AuthService.verifyToken('');
      expect(payload).toBeNull();
    });
  });
});
