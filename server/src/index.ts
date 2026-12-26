// Load .env before any other module reads process.env.
import 'dotenv/config';
import http from 'http';
import { createAdapter } from '@socket.io/redis-adapter';
import { Server } from 'socket.io';
import { createApp } from './app';
import { closeDatabase, initDatabase } from './database/db';
import { startJobs } from './jobs';
import { setDraining, setIo } from './realtime';
import { getJwtSecret } from './services/AuthService';
import { closeRedis, connectRedis, pubSubClients } from './shared';
import { dropEndedSessions, setupSocketHandlers } from './sockets/socketHandler';

// Fail fast on a missing or weak secret instead of on the first login.
getJwtSecret();

const PORT = process.env.PORT || 5185;
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5180').split(',').map((o) => o.trim()).filter(Boolean);

let server: http.Server | undefined;
let io: Server | undefined;
let stopJobs: (() => Promise<void>) | undefined;
let pubSub: Awaited<ReturnType<typeof pubSubClients>> | undefined;

/** Open the database first: nothing is served until accounts and orders can be read. */
async function start() {
  await initDatabase();
  if (await connectRedis()) pubSub = await pubSubClients();
  if (stopping) return;

  server = http.createServer(createApp(allowedOrigins));
  // Longer than a load balancer keeps idle connections (often 60 s); otherwise it reuses one
  // we have just closed and the visitor gets a 502.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  io = new Server(server, {
    // Our messages are tiny; the 1 MB default only helps an attacker.
    maxHttpBufferSize: 20_000,
    cors: { origin: allowedOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] },
    // An event on one server reaches people connected to the others.
    ...(pubSub ? { adapter: createAdapter(pubSub.pub, pubSub.sub) } : {})
  });
  setIo(io);
  setupSocketHandlers(io);
  stopJobs = startJobs(() => dropEndedSessions(io!));
  server.listen(PORT, () => console.log(`FreshBite Backend running on port ${PORT}${pubSub ? ' (sharing live updates through Redis)' : ''}`));
}

// Finish what is under way and close cleanly on redeploys and crashes.
let stopping = false;
async function shutdown(reason: string, code: number) {
  if (stopping) return;
  stopping = true;
  setDraining(); // the health check now says no, so a load balancer stops sending people here
  console.log(`[Server] Stopping (${reason})`);
  setTimeout(() => process.exit(code), 8000).unref();
  await Promise.all([stopJobs?.(), io && new Promise<void>((done) => io!.close(() => done()))]);
  await Promise.all([pubSub?.pub.close(), pubSub?.sub.close(), closeRedis()].map((p) => p?.catch(() => undefined)));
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
