import { describe, it, expect } from 'vitest';
import { customerSignupSchema, loginSchema, createOrderSchema, updateOrderStatusSchema } from '../middleware/validate';

describe('Validation Schemas', () => {
  describe('customerSignupSchema', () => {
    it('should accept valid customer signup data', () => {
      const result = customerSignupSchema.safeParse({
        name: 'Barnabas Eshun',
        email: 'barnabas@freshbite.com',
        phone: '+233501234567',
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(true);
    });

    it('should reject missing password', () => {
      const result = customerSignupSchema.safeParse({
        name: 'Barnabas Eshun',
        email: 'barnabas@freshbite.com',
        phone: '+233501234567'
      });
      expect(result.success).toBe(false);
    });

    it('should reject short password', () => {
      const result = customerSignupSchema.safeParse({
        name: 'Barnabas Eshun',
        email: 'barnabas@freshbite.com',
        phone: '+233501234567',
        password: '123'
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid email', () => {
      const result = customerSignupSchema.safeParse({
        name: 'Barnabas',
        email: 'not-an-email',
        phone: '+233501234567',
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid phone', () => {
      const result = customerSignupSchema.safeParse({
        name: 'Barnabas',
        email: 'barnabas@freshbite.com',
        phone: 'abc',
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(false);
    });
  });

  describe('loginSchema', () => {
    it('should accept valid login data', () => {
      const result = loginSchema.safeParse({
        identifier: 'barnabas@freshbite.com',
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(true);
    });

    it('should reject empty password', () => {
      const result = loginSchema.safeParse({
        identifier: 'barnabas@freshbite.com',
        password: ''
      });
      expect(result.success).toBe(false);
    });

    it('should reject missing identifier', () => {
      const result = loginSchema.safeParse({
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(false);
    });
  });

  describe('updateOrderStatusSchema', () => {
    it('should accept valid status transitions', () => {
      const validStatuses = ['accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled'];
      for (const status of validStatuses) {
        const result = updateOrderStatusSchema.safeParse({ status });
        expect(result.success).toBe(true);
      }
    });

    it('should reject invalid status', () => {
      const result = updateOrderStatusSchema.safeParse({ status: 'invalid_status' });
      expect(result.success).toBe(false);
    });
  });
});
