// Load .env before any other module reads process.env.
import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { initDatabase } from './database/db';
import { apiRouter } from './routes/apiRoutes';
import { setupSocketHandlers } from './sockets/socketHandler';
import { globalErrorHandler } from './middleware/errorHandler';
import { getJwtSecret } from './services/AuthService';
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

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again in a few minutes.' }
});

app.use(['/api/auth/login', '/api/auth/send-otp', '/api/auth/verify-otp', '/api/auth/signup'], authLimiter);
app.use('/api', generalLimiter);

// Body parsing with size limit. Keep the raw bytes for Paystack webhook signatures.
app.use(express.json({
  limit: '1mb',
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

// Initialize DB & start server
initDatabase();

// Re-offer deliveries whose driver offer expired.
setInterval(() => {
  try {
    DispatchService.sweep();
  } catch (err) {
    console.error('[Dispatch] sweep failed', err);
  }
}, 15_000).unref();

server.listen(PORT, () => {
  console.log(`FreshBite Backend running on port ${PORT}`);
});
