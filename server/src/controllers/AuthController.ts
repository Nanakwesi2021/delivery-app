import { Request, Response } from 'express';
import { AuthService } from '../services/AuthService';

export class AuthController {
  static async signupCustomer(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, phone, password, defaultAddress } = req.body;
      if (!name || !email || !phone) {
        res.status(400).json({ error: 'Name, email, and phone are required.' });
        return;
      }
      const result = await AuthService.registerCustomer({ name, email, phone, password, defaultAddress });
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Registration failed.' });
    }
  }

  static async signupDriver(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, phone, password, vehicleType, vehiclePlate, licenseNumber, ghanaCardNumber, momoNumber } = req.body;
      if (!name || !email || !phone || !vehiclePlate || !momoNumber) {
        res.status(400).json({ error: 'All driver registration fields are required.' });
        return;
      }
      const result = await AuthService.registerDriver({
        name,
        email,
        phone,
        password,
        vehicleType: vehicleType || 'Motorbike (150cc)',
        vehiclePlate,
        licenseNumber: licenseNumber || 'DVLA-GH-PENDING',
        ghanaCardNumber: ghanaCardNumber || 'GHA-PENDING',
        momoNumber
      });
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Driver onboarding failed.' });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { identifier, password } = req.body;
      if (!identifier) {
        res.status(400).json({ error: 'Email or phone number is required.' });
        return;
      }
      const result = await AuthService.login(identifier, password);
      res.json(result);
    } catch (err: any) {
      res.status(401).json({ error: err.message || 'Login failed.' });
    }
  }

  static async verifyOtp(req: Request, res: Response): Promise<void> {
    try {
      const { phone, code } = req.body;
      // In production / sandbox demo, accept any 4-digit code or '1234'
      if (code && code.length === 4) {
        res.json({ success: true, message: 'Phone verified successfully.' });
      } else {
        res.status(400).json({ error: 'Invalid verification code.' });
      }
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  static async getMe(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing authorization token.' });
        return;
      }
      const token = authHeader.split(' ')[1];
      const payload = AuthService.verifyToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Invalid or expired token.' });
        return;
      }
      const userProfile = AuthService.getUserProfile(payload.id);
      res.json(userProfile);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}
