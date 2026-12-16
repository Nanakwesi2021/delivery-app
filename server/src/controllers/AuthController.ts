import { Request, Response } from 'express';
import { AuthService, normalizeGhanaPhone, PHONE_EMAIL_DOMAIN } from '../services/AuthService';
import { OtpService } from '../services/OtpService';
import { AuthenticatedRequest } from '../middleware/auth';
import { notify, redeemReferral } from '../services/AccountService';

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
      const phone = normalizeGhanaPhone(req.body.phone);
      if (!phone) {
        res.status(400).json({ error: 'Enter a valid Ghana mobile number.' });
        return;
      }
      const result = await OtpService.sendOtp(phone);
      if (!result.success) {
        res.status(result.retryAfter ? 429 : 503).json({ error: result.message, retryAfter: result.retryAfter });
        return;
      }
      res.json({ success: true, phone, message: result.message, devMode: OtpService.isDevMode() && process.env.NODE_ENV !== 'production' });
    } catch {
      res.status(500).json({ error: 'Failed to send verification code.' });
    }
  }

  /** Checks the SMS code. Known customers get a session; new numbers get a token to finish sign-up. */
  static async verifyOtp(req: Request, res: Response): Promise<void> {
    try {
      const phone = normalizeGhanaPhone(req.body.phone);
      if (!phone) {
        res.status(400).json({ error: 'Enter a valid Ghana mobile number.' });
        return;
      }
      const result = OtpService.verifyOtp(phone, req.body.code);
      if (!result.valid) {
        res.status(400).json({ error: result.message });
        return;
      }
      res.json({ success: true, ...AuthService.loginWithVerifiedPhone(phone) });
    } catch (err: any) {
      if (err?.message === 'STAFF_ACCOUNT') {
        res.status(403).json({ error: 'This number belongs to a staff account. Sign in with your password in the staff app.' });
        return;
      }
      if (err?.message === 'ACCOUNT_DISABLED') {
        res.status(403).json({ error: 'This account has been disabled. Contact support.' });
        return;
      }
      res.status(400).json({ error: 'OTP verification failed.' });
    }
  }

  static async signupWithPhone(req: Request, res: Response): Promise<void> {
    try {
      const phone = AuthService.verifyPhoneVerificationToken(req.body.verificationToken);
      if (!phone) {
        res.status(401).json({ error: 'Your verification expired. Please request a new code.' });
        return;
      }
      const result = AuthService.registerCustomerWithPhone({
        phone,
        name: req.body.name,
        email: req.body.email || undefined,
        defaultAddress: req.body.defaultAddress
      });
      let referral: { applied: boolean; message?: string } | undefined;
      if (req.body.referralCode) {
        try {
          redeemReferral(result.user.id, req.body.referralCode);
          referral = { applied: true };
        } catch (err: any) {
          referral = { applied: false, message: err?.message };
        }
      }
      notify(result.user.id, {
        kind: 'account',
        title: 'Welcome to FreshBite',
        body: 'Your account is ready. Save your address and allergies in Account so every order arrives right.'
      });
      res.status(201).json({ ...result, referral });
    } catch (err: any) {
      const message = err?.message?.includes('already exists') ? err.message : 'Could not create your account.';
      res.status(400).json({ error: message });
    }
  }

  static async updateMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const profile = AuthService.updateProfile(req.user!.id, req.body);
      res.json(AuthController.publicProfile(profile));
    } catch (err: any) {
      const message = err?.message?.includes('already exists') ? err.message : 'Could not update your profile.';
      res.status(400).json({ error: message });
    }
  }

  /** Hide the placeholder email used for phone-only accounts. */
  static publicProfile(profile: any) {
    if (!profile) return profile;
    const hasEmail = profile.email && !String(profile.email).endsWith(`@${PHONE_EMAIL_DOMAIN}`);
    return { ...profile, email: hasEmail ? profile.email : '' };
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
      res.json(AuthController.publicProfile(userProfile));
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }
}
