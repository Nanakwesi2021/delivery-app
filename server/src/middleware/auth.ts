import { Request, Response, NextFunction } from 'express';
import { AuthService, UserPayload } from '../services/AuthService';

export interface AuthenticatedRequest extends Request {
  user?: UserPayload;
}

/** Express does not catch a failed promise by itself: this passes it to the error handler. */
export const wrap =
  (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => unknown) =>
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      await fn(req, res, next);
    } catch (err) {
      next(err);
    }
  };

export const requireAuth = wrap(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  // Checked against the database each time, so suspending or deleting someone works at once.
  const user = await AuthService.authenticate(authHeader.split(' ')[1]);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired token.' });
    return;
  }

  req.user = user;
  next();
});

export function requireRole(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}
