import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDatabase } from './database/db';
import { apiRouter } from './routes/apiRoutes';
import { setupSocketHandlers } from './sockets/socketHandler';

dotenv.config();

const app = express();
const server = http.createServer(app);

export const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
  }
});

const PORT = process.env.PORT || 5185;

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use('/api', apiRouter);

// Setup Sockets
setupSocketHandlers(io);

// Initialize DB & start server
initDatabase();

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 FreshBite Backend Server running on port ${PORT}`);
  console.log(`📡 WebSocket Gateway ready for live dispatch`);
  console.log(`🍔 Database initialized & seeded with Osu Hub data`);
  console.log(`====================================================`);
});
