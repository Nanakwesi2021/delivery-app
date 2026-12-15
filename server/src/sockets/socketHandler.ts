import { Server, Socket } from 'socket.io';
import { AuthService } from '../services/AuthService';
import { OrderService } from '../services/OrderService';
import { DispatchService } from '../services/DispatchService';

interface AuthenticatedSocket extends Socket {
  data: {
    user?: { id: string; role: string };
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
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) {
      return next(new Error('Authentication required.'));
    }
    const payload = AuthService.verifyToken(token);
    if (!payload) {
      return next(new Error('Invalid or expired token.'));
    }
    socket.data.user = { id: payload.id, role: payload.role };
    next();
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    const user = socket.data.user;
    if (!user) return;

    const ownRoom = roomFor(user);
    if (ownRoom) socket.join(ownRoom);

    socket.on('JOIN_ROOM', (roomName: string) => {
      const allowed = user.role === 'admin' || roomName === ownRoom;
      if (!allowed) {
        socket.emit('ERROR', { message: 'You cannot join this room.' });
        return;
      }
      socket.join(roomName);
    });

    socket.on('DISPATCH_STATUS_UPDATE', ({ orderId, status } = {} as any) => {
      // A throw inside a socket listener would crash the process, so contain it.
      try {
        if (!['kitchen', 'driver', 'admin'].includes(user.role)) throw new Error('Not authorized.');
        OrderService.updateOrderStatus(String(orderId), String(status), user);
      } catch (err: any) {
        socket.emit('ERROR', { message: err?.message || 'Could not update the order.' });
      }
    });

    socket.on('PING_DRIVER_GPS', ({ lat, lng } = {} as any) => {
      try {
        if (user.role !== 'driver') throw new Error('Not authorized.');
        const la = Number(lat);
        const ln = Number(lng);
        if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
          throw new Error('Invalid location.');
        }
        DispatchService.updateDriverLocation(user.id, la, ln);
      } catch (err: any) {
        socket.emit('ERROR', { message: err?.message || 'Could not update location.' });
      }
    });
  });
}
