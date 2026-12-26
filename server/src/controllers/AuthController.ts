import { Request, Response } from 'express';
import { AuthService, TooManyAttemptsError, normalizeGhanaPhone, PHONE_EMAIL_DOMAIN } from '../services/AuthService';
import { OtpService } from '../services/OtpService';
import { AuthenticatedRequest } from '../middleware/auth';
import { notify, redeemReferral } from '../services/AccountService';

/** Told to the person as is; anything else is our fault, not theirs. */
const isWrongPassword = (err: any) => err?.message === 'Invalid credentials.';

export class AuthController {
  /** The applicant is signed in as a customer, so their phone number is already proven. */
  static async signupDriver(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { name, email, password, vehicleType, vehiclePlate, licenseNumber, ghanaCardNumber, momoNumber } = req.body;
      const result = await AuthService.registerDriver({
        name,
        email,
        phone: req.user!.phone,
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
    } catch (err) {
      if (err instanceof TooManyAttemptsError) {
        res.status(429).json({ error: err.message });
        return;
      }
      if (isWrongPassword(err)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      console.error('[Auth] Sign-in failed:', (err as Error)?.message);
      res.status(503).json({ error: 'Sign-in is not available right now. Please try again in a moment.' });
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
      res.json({ success: true, phone, message: result.message, devMode: OtpService.isDevMode() });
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
      const result = await OtpService.verifyOtp(phone, req.body.code);
      if (!result.valid) {
        res.status(400).json({ error: result.message });
        return;
      }
      res.json({ success: true, ...(await AuthService.loginWithVerifiedPhone(phone)) });
    } catch (err: any) {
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
      const result = await AuthService.registerCustomerWithPhone({
        phone,
        name: req.body.name,
        email: req.body.email || undefined,
        defaultAddress: req.body.defaultAddress
      });
      let referral: { applied: boolean; message?: string } | undefined;
      if (req.body.referralCode) {
        try {
          await redeemReferral(result.user.id, req.body.referralCode);
          referral = { applied: true };
        } catch (err: any) {
          referral = { applied: false, message: err?.message };
        }
      }
      await notify(result.user.id, {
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
      const profile = await AuthService.updateProfile(req.user!.id, req.body);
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
      const userProfile = await AuthService.getUserProfile(req.user.id);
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
