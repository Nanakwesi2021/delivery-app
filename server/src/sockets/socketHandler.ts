import { Server, Socket } from 'socket.io';
import { OrderService } from '../services/OrderService';
import { MenuService } from '../services/MenuService';

export function setupSocketHandlers(io: Server) {
  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // Join specialized role rooms
    socket.on('JOIN_ROOM', (roomName: string) => {
      socket.join(roomName);
      console.log(`[Socket] Client ${socket.id} joined room: ${roomName}`);
    });

    // Handle incoming client events
    socket.on('DISPATCH_STATUS_UPDATE', ({ orderId, status, triggeredBy }) => {
      OrderService.updateOrderStatus(orderId, status, triggeredBy);
    });

    socket.on('PING_DRIVER_GPS', ({ driverId, lat, lng }) => {
      io.to('room:admin').emit('DRIVER_LOCATION_UPDATE', { driverId, lat, lng });
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });
}
