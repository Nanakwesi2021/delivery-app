import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { initDatabase } from './database/db';
import { apiRouter } from './routes/apiRoutes';
import { setupSocketHandlers } from './sockets/socketHandler';
import { globalErrorHandler } from './middleware/errorHandler';

dotenv.config();

const app = express();
const server = http.createServer(app);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim());

export const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
  }
});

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
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' }
});

app.use('/api/auth', authLimiter);
app.use('/api', generalLimiter);

// Body parsing with size limit
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/api', apiRouter);

// Global error handler (must be after routes)
app.use(globalErrorHandler);

// Setup Sockets
setupSocketHandlers(io);

// Initialize DB & start server
initDatabase();

server.listen(PORT, () => {
  console.log(`FreshBite Backend running on port ${PORT}`);
});
