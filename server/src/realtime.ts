import type { Server } from 'socket.io';
import { afterCommit, run } from './database/engine';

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

/** Kept in the database, because a rider may be connected to a different server than the one looking. */
const SEEN_MS = 40_000;

/** Whether a rider's app is open and connected to any server. Always true in tests and scripts. */
export const isConnected = (rider: { seen_at?: string | null }): boolean => !io || (!!rider.seen_at && Date.now() - Date.parse(rider.seen_at) < SEEN_MS);

const ridersHere = () => [...(io?.sockets.sockets.values() || [])].filter((s) => s.data.user?.role === 'driver').map((s) => s.data.user.id as string);

/** On connecting, and again every round for everyone still connected here. */
export async function markRidersSeen(ids = ridersHere()) {
  if (ids.length) await run('UPDATE driver_profiles SET seen_at = now() WHERE user_id = ANY($1::text[])', [ids]);
}

/** Closed the app: no offers from now on, unless they are still here on another device. */
export async function markRiderGone(id: string) {
  if (!ridersHere().includes(id)) await run('UPDATE driver_profiles SET seen_at = NULL WHERE user_id = $1', [id]);
}

let draining = false;
export const setDraining = (v = true) => {
  draining = v;
};
/** Shutting down: finish what is under way, take nothing new. */
export const isDraining = () => draining;
