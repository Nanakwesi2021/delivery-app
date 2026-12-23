// Load .env before any other module reads process.env.
import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { closeDatabase, initDatabase } from './database/db';
import { apiRouter } from './routes/apiRoutes';
import { dropEndedSessions, setupSocketHandlers } from './sockets/socketHandler';
import { globalErrorHandler } from './middleware/errorHandler';
import { AuthService, getJwtSecret } from './services/AuthService';
import { OrderService } from './services/OrderService';
import { DispatchService } from './services/DispatchService';
import { setIo } from './realtime';

// Fail fast on a missing or weak secret instead of on the first login.
getJwtSecret();

const app = express();
const server = http.createServer(app);

// Behind Railway/Vercel proxies: use the client IP for rate limiting.
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5180')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

export const io = new Server(server, {
  // Our messages are tiny; the 1 MB default only helps an attacker.
  maxHttpBufferSize: 20_000,
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
  }
});
setIo(io);

const PORT = process.env.PORT || 5185;

// Security headers
app.use(helmet());

// CORS
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting. Many phones in Ghana share one address through their mobile network, so
// signed-in people are counted one by one and addresses get generous limits. OtpService and
// AuthService hold the strict limits per phone number and per account.
const signedInId = (req: express.Request) => AuthService.verifyToken(String(req.headers.authorization || '').replace('Bearer ', ''))?.id;

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) => (signedInId(req) ? 900 : 3000),
  keyGenerator: (req) => signedInId(req) || req.ip || 'unknown',
  // Paystack sends every payment from a few addresses; the signature protects this one.
  skip: (req) => req.path === '/payments/webhook' || req.path === '/health',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again in a few minutes.' }
});

app.use(['/api/auth/login', '/api/auth/send-otp', '/api/auth/verify-otp', '/api/auth/signup'], authLimiter);
app.use('/api', generalLimiter);

// Body parsing with size limit. Keep the raw bytes for Paystack webhook signatures.
app.use(express.json({
  limit: '100kb',
  verify: (req, _res, buf) => {
    (req as any).rawBody = buf;
  }
}));

// Routes
app.use('/api', apiRouter);

// Global error handler (must be after routes)
app.use(globalErrorHandler);

// Setup Sockets
setupSocketHandlers(io);

const JOBS: [string, () => Promise<void>][] = [
  ['dispatch', () => DispatchService.sweep()],
  ['unpaid orders', () => OrderService.expireUnpaid()],
  ['sessions', () => dropEndedSessions(io)]
];
let timer: NodeJS.Timeout | undefined;
let working: Promise<void> = Promise.resolve();
async function runJobs() {
  for (const [name, run] of JOBS) {
    try {
      await run();
    } catch (err) {
      console.error(`[Timer] ${name} failed`, err);
    }
  }
  // Counted from the end of a round, so a slow one never overlaps the next.
  if (!stopping) timer = setTimeout(() => (working = runJobs()), 15_000);
}

/** Open the database first: nothing is served until accounts and orders can be read. */
async function start() {
  await initDatabase();
  if (stopping) return;
  working = runJobs();
  server.listen(PORT, () => {
    console.log(`FreshBite Backend running on port ${PORT}`);
  });
}

// Finish what is under way and close cleanly on redeploys and crashes.
let stopping = false;
async function shutdown(reason: string, code: number) {
  if (stopping) return;
  stopping = true;
  console.log(`[Server] Stopping (${reason})`);
  setTimeout(() => process.exit(code), 8000).unref();
  clearTimeout(timer);
  await Promise.all([working, new Promise<void>((done) => io.close(() => done()))]);
  await closeDatabase().catch((err) => console.error('[Database] Did not close cleanly', err));
  process.exit(code);
}
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('unhandledRejection', (err) => console.error('[Server] Unhandled rejection', err));
process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught exception', err);
  shutdown('uncaught exception', 1);
});

start().catch((err) => {
  console.error('[Server] Could not start:', err.message);
  process.exit(1);
});
