import { Server, Socket } from 'socket.io';
import { AuthService } from '../services/AuthService';
import { OrderService } from '../services/OrderService';

interface AuthenticatedSocket extends Socket {
  data: {
    user?: { id: string; role: string };
  };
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

    socket.on('JOIN_ROOM', (roomName: string) => {
      const allowed =
        (user.role === 'admin') ||
        (user.role === 'kitchen' && roomName === 'room:kitchen') ||
        (user.role === 'driver' && roomName === `room:driver_${user.id}`) ||
        (user.role === 'customer' && roomName === `room:customer_${user.id}`);

      if (!allowed) {
        socket.emit('ERROR', { message: 'You cannot join this room.' });
        return;
      }
      socket.join(roomName);
    });

    socket.on('DISPATCH_STATUS_UPDATE', ({ orderId, status, triggeredBy }) => {
      if (!['kitchen', 'driver', 'admin'].includes(user.role)) {
        socket.emit('ERROR', { message: 'Not authorized.' });
        return;
      }
      OrderService.updateOrderStatus(orderId, status, triggeredBy || user.id);
    });

    socket.on('PING_DRIVER_GPS', ({ driverId, lat, lng }) => {
      if (user.role !== 'driver' || user.id !== driverId) {
        socket.emit('ERROR', { message: 'Not authorized.' });
        return;
      }
      io.to('room:admin').emit('DRIVER_LOCATION_UPDATE', { driverId, lat, lng });
    });

    socket.on('disconnect', () => {});
  });
}
