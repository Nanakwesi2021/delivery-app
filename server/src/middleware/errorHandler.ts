import { Request, Response, NextFunction } from 'express';

const CLIENT_ERRORS: Record<number, string> = {
  400: 'That request could not be read.',
  413: 'That request is too large.'
};

export function globalErrorHandler(err: Error & { status?: number }, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  // Body-parser and friends mark client mistakes with a 4xx status.
  if (err.status && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: CLIENT_ERRORS[err.status] || 'That request could not be handled.' });
    return;
  }
  console.error(`[Error] ${req.method} ${req.path}:`, err.message);
  res.status(500).json({ error: 'An unexpected error occurred.' });
}
