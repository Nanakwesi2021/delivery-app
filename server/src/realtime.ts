import type { Server } from 'socket.io';

/** The socket.io server, set once at startup. Null in tests and scripts. */
export let io: Server | null = null;

export function setIo(server: Server) {
  io = server;
}
