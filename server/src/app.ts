import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { RedisStore } from 'rate-limit-redis';
import { globalErrorHandler } from './middleware/errorHandler';
import { apiRouter } from './routes/apiRoutes';
import { AuthService } from './services/AuthService';
import { redisCommand } from './shared';

const signedInId = (req: express.Request) => AuthService.verifyToken(String(req.headers.authorization || '').replace('Bearer ', ''))?.id;

/** The whole HTTP side of the API. Keeps nothing in memory that another copy would need. */
export function createApp(allowedOrigins: string[]) {
  const app = express();

  // How many proxies stand in front (load balancer, CDN), so rate limits see the real visitor.
  // Too high lets visitors fake their address; too low counts everyone as one.
  app.set('trust proxy', Math.max(0, Number(process.env.TRUST_PROXY_HOPS ?? 1) || 0));

  app.use(helmet());
  app.use(cors({ origin: allowedOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], allowedHeaders: ['Content-Type', 'Authorization'] }));
  app.use(compression());

  // Rate limiting. Many phones in Ghana share one address through their mobile network, so
  // signed-in people are counted one by one and addresses get generous limits. OtpService and
  // AuthService hold the strict limits per phone number and per account.
  // With Redis the count is shared by every server. If Redis is away, people are let through.
  const limiter = (name: string, options: Parameters<typeof rateLimit>[0]) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      standardHeaders: true,
      legacyHeaders: false,
      passOnStoreError: true,
      ...(process.env.REDIS_URL ? { store: new RedisStore({ prefix: `freshbite:limit:${name}:`, sendCommand: (...args: string[]) => redisCommand(...args) }) } : {}),
      ...options
    });
  app.use(
    ['/api/auth/login', '/api/auth/send-otp', '/api/auth/verify-otp', '/api/auth/signup'],
    limiter('auth', { max: 150, message: { error: 'Too many sign-in attempts. Please try again in a few minutes.' } })
  );
  app.use(
    '/api',
    limiter('general', {
      max: (req) => (signedInId(req) ? 900 : 3000),
      keyGenerator: (req) => signedInId(req) || req.ip || 'unknown',
      // Paystack sends every payment from a few addresses; the signature protects this one.
      skip: (req) => req.path === '/payments/webhook' || req.path === '/health',
      message: { error: 'Too many requests. Please try again later.' }
    })
  );

  // Body parsing with size limit. Keep the raw bytes for Paystack webhook signatures.
  app.use(express.json({ limit: '100kb', verify: (req, _res, buf) => void ((req as any).rawBody = buf) }));

  // Personal answers must never be kept by a CDN or proxy. Public ones say otherwise themselves.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', apiRouter);
  app.use(globalErrorHandler);
  return app;
}
