import type { Server } from 'socket.io';
import { afterCommit } from './database/engine';

/** The socket.io server, set once at startup. Null in tests and scripts. */
export let io: Server | null = null;

export function setIo(server: Server | null) {
  io = server;
}

/** Sends a live update once the change behind it is saved. No room: everyone. */
export function emit(room: string | null, event: string, payload?: unknown) {
  afterCommit(() => {
    if (io) (room ? io.to(room) : io).emit(event, payload);
  });
}

/** Every signed-in socket also joins this, so one person can be reached or cut off. */
export const userRoom = (userId: string) => `user:${userId}`;

/** Drop a user's live connections, e.g. when they are suspended or deleted. */
export function disconnectUser(userId: string) {
  afterCommit(() => io?.in(userRoom(userId)).disconnectSockets(true));
}

/** Whether the user's app is open and connected. Always true in tests and scripts. */
export function isConnected(userId: string): boolean {
  return !io || Boolean(io.sockets.adapter.rooms.get(userRoom(userId))?.size);
}
