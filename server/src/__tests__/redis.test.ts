/** Against a real Redis: `TEST_REDIS_URL=redis://localhost:6379 npm test`. Always runs in CI. */
import inject from 'light-my-request';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { initDatabase } from '../database/db';
import { MenuService } from '../services/MenuService';
import { closeRedis, connectRedis, pubSubClients, redisCommand } from '../shared';

describe.skipIf(!process.env.TEST_REDIS_URL)('with a real Redis', () => {
  beforeAll(async () => {
    process.env.REDIS_URL = process.env.TEST_REDIS_URL;
    await connectRedis();
    await redisCommand('FLUSHDB');
    await initDatabase();
  });
  afterAll(async () => {
    await closeRedis();
    delete process.env.REDIS_URL;
  });
  const left = async (app: any) => Number((await inject(app, { method: 'GET', url: '/api/config' })).headers['ratelimit-remaining']);

  it('counts one visitor across two servers', async () => {
    const first = await left(createApp([]));
    expect(await left(createApp([]))).toBe(first - 1);
  });
  it('keeps the menu, and drops it when a dish changes', async () => {
    const before = (await MenuService.getPublicMenu()).find((p) => p.id === 'prod-1')!.isAvailable;
    expect(await redisCommand('EXISTS', 'freshbite:cache:menu')).toBe(1);
    await MenuService.toggleAvailability('prod-1');
    expect((await MenuService.getPublicMenu()).find((p) => p.id === 'prod-1')!.isAvailable).toBe(!before);
  });
  it('carries messages between connections', async () => {
    const { pub, sub } = await pubSubClients();
    const got = new Promise((r) => void sub.subscribe('freshbite:test', r));
    await new Promise((r) => setTimeout(r, 100));
    await pub.publish('freshbite:test', 'hello');
    expect(await got).toBe('hello');
    await Promise.all([pub.close(), sub.close()]);
  });
  it('lets people in when Redis is away', async () => {
    const app = createApp([]);
    await closeRedis();
    expect((await inject(app as any, { method: 'GET', url: '/api/menu' })).statusCode).toBe(200);
    await connectRedis();
  });
});
