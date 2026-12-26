import { createClient } from 'redis';
import { afterCommit } from './database/engine';

/**
 * What several copies of the API share besides the database, through Redis: live updates
 * between servers, rate limits and a small cache. Set REDIS_URL to run more than one copy.
 * Without it everything still works on one server. Nothing in Redis is the only copy of anything.
 */
type Redis = ReturnType<typeof createClient>;
let redis: Redis | null = null;

/** Tests give a stand-in. */
export function setRedis(client: any) {
  redis = client;
}

/** Fails if Redis is asked for but does not answer: servers that cannot reach each other would miss orders. */
export async function connectRedis(): Promise<Redis | null> {
  if (!process.env.REDIS_URL) return null;
  redis = await open();
  return redis;
}

async function open(): Promise<Redis> {
  const client: Redis = createClient({
    url: process.env.REDIS_URL,
    // While Redis is away, answer at once with an error instead of piling requests up.
    disableOfflineQueue: true,
    socket: { connectTimeout: 5000, reconnectStrategy: (tries) => (tries > 5 && !client.isReady && !redis ? new Error('Redis did not answer') : Math.min(100 * 2 ** tries, 5000)) }
  });
  let down = false;
  client.on('error', (err) => {
    if (!down) console.error('[Redis] Connection lost:', err?.message);
    down = true;
  });
  client.on('ready', () => {
    if (down) console.log('[Redis] Connected again');
    down = false;
  });
  await client.connect();
  return client;
}

/** Two connections for socket.io: one speaks, one listens. */
export async function pubSubClients() {
  const [pub, sub] = [await open(), await open()];
  // socket.io does not wait for or catch this.
  const publish = pub.publish.bind(pub) as (...a: any[]) => Promise<number>;
  (pub as any).publish = (...args: any[]) => publish(...args).catch(() => 0);
  return { pub, sub };
}

export async function closeRedis() {
  const client = redis;
  redis = null;
  if (client?.isOpen) await client.close().catch(() => undefined);
}

export const redisCommand = (...args: string[]): Promise<any> =>
  redis?.isReady ? (redis as any).sendCommand(args) : Promise.reject(new Error('Redis is not available'));

const key = (name: string) => `freshbite:cache:${name}`;

/** Public data most visitors ask for. Never used to price or accept an order. */
export async function cached<T>(name: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const hit = redis?.isReady ? await redis.get(key(name)).catch(() => null) : null;
  if (hit) return JSON.parse(String(hit));
  const value = await load();
  if (redis?.isReady) redis.set(key(name), JSON.stringify(value), { expiration: { type: 'EX', value: seconds } }).catch(() => undefined);
  return value;
}

/** Call after changing what is cached. */
export function forget(name: string) {
  afterCommit(() => void (redis?.isReady && redis.del(key(name)).catch(() => undefined)));
}
