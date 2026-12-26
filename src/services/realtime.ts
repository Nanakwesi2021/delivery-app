import type { Socket } from 'socket.io-client';
import { SOCKET_URL } from './api';

/**
 * One socket per signed-in app. The server puts each user in their own room
 * (kitchen, admin, driver_<id>, customer_<id>) as soon as they connect.
 * Loaded on demand so guests browsing the menu don't download it.
 */
export async function connectRealtime(token: string): Promise<Socket> {
  const { io } = await import('socket.io-client');
  return io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000
  });
}
