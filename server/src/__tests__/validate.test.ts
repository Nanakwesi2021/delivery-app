import { describe, it, expect } from 'vitest';
import { driverSignupSchema, loginSchema, createOrderSchema, updateOrderStatusSchema } from '../middleware/validate';

const rider = { vehiclePlate: 'GW-1-24', licenseNumber: 'LIC1', ghanaCardNumber: 'GHA-1', momoNumber: '0241234567' };

describe('Validation Schemas', () => {
  describe('driverSignupSchema', () => {
    it('should accept valid rider application', () => {
      const result = driverSignupSchema.safeParse({
        name: 'Barnabas Eshun',
        email: 'barnabas@freshbite.com',
        ...rider,
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(true);
    });

    it('should reject missing password', () => {
      const result = driverSignupSchema.safeParse({
        name: 'Barnabas Eshun',
        email: 'barnabas@freshbite.com',
        ...rider
      });
      expect(result.success).toBe(false);
    });

    it('should reject short password', () => {
      const result = driverSignupSchema.safeParse({
        name: 'Barnabas Eshun',
        email: 'barnabas@freshbite.com',
        ...rider,
        password: '123'
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid email', () => {
      const result = driverSignupSchema.safeParse({
        name: 'Barnabas',
        email: 'not-an-email',
        ...rider,
        password: 'SecurePass123!'
      });
      expect(result.success).toBe(false);
    });

    it('should reject an invalid payout number', () => {
      const result = driverSignupSchema.safeParse({
        name: 'Barnabas',
        email: 'barnabas@freshbite.com',
        ...rider,
        momoNumber: 'abc',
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
