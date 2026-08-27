import { Request, Response } from 'express';
import { AuthService } from '../services/AuthService';
import { OtpService } from '../services/OtpService';
import { AuthenticatedRequest } from '../middleware/auth';

export class AuthController {
  static async signupCustomer(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, phone, password, defaultAddress } = req.body;
      const result = await AuthService.registerCustomer({ name, email, phone, password, defaultAddress });
      res.status(201).json(result);
    } catch (err: any) {
      const message = err.message?.includes('already exists') ? err.message : 'Registration failed.';
      res.status(400).json({ error: message });
    }
  }

  static async signupDriver(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, phone, password, vehicleType, vehiclePlate, licenseNumber, ghanaCardNumber, momoNumber } = req.body;
      const result = await AuthService.registerDriver({
        name,
        email,
        phone,
        password,
        vehicleType: vehicleType || 'Motorbike (150cc)',
        vehiclePlate,
        licenseNumber,
        ghanaCardNumber,
        momoNumber
      });
      res.status(201).json(result);
    } catch (err: any) {
      const message = err.message?.includes('already registered') ? err.message : 'Driver onboarding failed.';
      res.status(400).json({ error: message });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { identifier, password } = req.body;
      const result = await AuthService.login(identifier, password);
      res.json(result);
    } catch {
      res.status(401).json({ error: 'Invalid credentials.' });
    }
  }

  static async sendOtp(req: Request, res: Response): Promise<void> {
    try {
      const { phone } = req.body;
      if (!phone) {
        res.status(400).json({ error: 'Phone number is required.' });
        return;
      }
      const result = await OtpService.sendOtp(phone);
      if (!result.success) {
        res.status(500).json({ error: result.message });
        return;
      }
      res.json({ success: true, message: result.message });
    } catch {
      res.status(500).json({ error: 'Failed to send verification code.' });
    }
  }

  static async verifyOtp(req: Request, res: Response): Promise<void> {
    try {
      const { phone, code } = req.body;
      const result = OtpService.verifyOtp(phone, code);
      if (!result.valid) {
        res.status(400).json({ error: result.message });
        return;
      }
      res.json({ success: true, message: result.message });
    } catch {
      res.status(400).json({ error: 'OTP verification failed.' });
    }
  }

  static async getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const userProfile = AuthService.getUserProfile(req.user.id);
      if (!userProfile) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json(userProfile);
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }
}
