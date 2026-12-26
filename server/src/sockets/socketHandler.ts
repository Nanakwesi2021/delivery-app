import { Server, Socket } from 'socket.io';
import { AuthService } from '../services/AuthService';
import { OrderError, OrderService } from '../services/OrderService';
import { DispatchService } from '../services/DispatchService';
import { markRiderGone, markRidersSeen, userRoom } from '../realtime';

interface AuthenticatedSocket extends Socket {
  data: {
    user?: { id: string; role: string; tv: number };
  };
}

/** The room each role listens on. Users are put in it automatically when they connect. */
export function roomFor(user: { id: string; role: string }): string | null {
  switch (user.role) {
    case 'admin':
      return 'room:admin';
    case 'kitchen':
      return 'room:kitchen';
    case 'driver':
      return `room:driver_${user.id}`;
    case 'customer':
      return `room:customer_${user.id}`;
    default:
      return null;
  }
}

export function setupSocketHandlers(io: Server) {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) {
      return next(new Error('Authentication required.'));
    }
    try {
      const payload = await AuthService.authenticate(String(token));
      if (!payload) return next(new Error('Invalid or expired token.'));
      socket.data.user = { id: payload.id, role: payload.role, tv: payload.tv };
      next();
    } catch (err: any) {
      console.error('[Sockets] Could not check a session:', err?.message);
      next(new Error('Temporarily unavailable.'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    const user = socket.data.user;
    if (!user) return;

    const ownRoom = roomFor(user);
    if (ownRoom) socket.join(ownRoom);
    socket.join(userRoom(user.id));
    let lastPing = 0;
    if (user.role === 'driver') {
      const failed = (err: any) => console.error('[Sockets] Could not note a rider:', err?.message);
      markRidersSeen([user.id]).catch(failed);
      socket.on('disconnect', () => markRiderGone(user.id).catch(failed));
    }

    socket.on('JOIN_ROOM', (roomName: unknown) => {
      if (typeof roomName !== 'string') return;
      const allowed = user.role === 'admin' || roomName === ownRoom;
      if (!allowed) {
        socket.emit('ERROR', { message: 'You cannot join this room.' });
        return;
      }
      socket.join(roomName);
    });

    socket.on('DISPATCH_STATUS_UPDATE', async (message: any) => {
      // Nothing else catches a failure inside a socket listener, so contain it
      // (including reading the message: a client can send null).
      try {
        const { orderId, status } = message || {};
        if (!['kitchen', 'driver', 'admin'].includes(user.role)) throw new Error('Not authorized.');
        await OrderService.updateOrderStatus(String(orderId), String(status), user);
      } catch (err: any) {
        socket.emit('ERROR', { message: err instanceof OrderError || err?.message === 'Not authorized.' ? err.message : 'Could not update the order.' });
      }
    });

    socket.on('PING_DRIVER_GPS', async (message: any) => {
      try {
        if (user.role !== 'driver') throw new Error('Not authorized.');
        if (Date.now() - lastPing < 1000) return;
        lastPing = Date.now();
        const { lat, lng } = message || {};
        const la = Number(lat);
        const ln = Number(lng);
        if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
          throw new Error('Invalid location.');
        }
        await DispatchService.updateDriverLocation(user.id, la, ln);
      } catch (err: any) {
        socket.emit('ERROR', { message: err?.message || 'Could not update location.' });
      }
    });
  });
}

/** Cuts off open connections whose session has ended (password changed, suspended). Run on a timer. */
export async function dropEndedSessions(io: Server) {
  const sockets = [...io.sockets.sockets.values()].filter((s) => s.data.user);
  const ended = await AuthService.endedSessions(sockets.map((s) => ({ ...s.data.user, socket: s })));
  for (const { socket } of ended) (socket as Socket).disconnect(true);
}
