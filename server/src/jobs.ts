import crypto from 'crypto';
import { many, one, run } from './database/db';
import { markRidersSeen } from './realtime';
import { DispatchService } from './services/DispatchService';
import { OrderService } from './services/OrderService';

/** This running copy of the API. */
export const SERVER_ID: string = crypto.randomUUID();
const ROUND_MS = 15_000;
const LEASE_SECONDS = 40;

/**
 * True for one server at a time. The holder keeps it by asking again; if it dies, another
 * takes over within `seconds`. With `once`, the holder too has to wait until it runs out.
 */
export async function claim(name: string, seconds = LEASE_SECONDS, { once = false, server = SERVER_ID } = {}): Promise<boolean> {
  return !!(await one(
    `INSERT INTO job_leases (name, server, until) VALUES ($1, $2, now() + $3::int * interval '1 second')
     ON CONFLICT (name) DO UPDATE SET server = excluded.server, until = excluded.until
     WHERE job_leases.until <= now() OR (NOT $4::boolean AND job_leases.server = excluded.server)
     RETURNING name`,
    [name, server, seconds, once]
  ));
}

export const releaseLeases = (server = SERVER_ID) => run('DELETE FROM job_leases WHERE server = $1', [server]);

/** Short-lived rows nobody needs any more. */
export async function cleanUp() {
  await run(`DELETE FROM otp_events WHERE at < now() - interval '48 hours'`);
  await run('DELETE FROM otp_codes WHERE expires_at < now()');
  await run('DELETE FROM login_failures WHERE reset_at < now()');
  await run(`DELETE FROM job_leases WHERE until < now() - interval '1 day'`);
}

async function step(name: string, work: () => Promise<unknown>) {
  try {
    await work();
  } catch (err) {
    console.error(`[Timer] ${name} failed`, err);
  }
}

/** Two servers without Redis would each keep their live updates to themselves: say so loudly. */
async function warnIfAlone() {
  await claim(`server:${SERVER_ID}`);
  if (process.env.REDIS_URL) return;
  const others = await many(`SELECT name FROM job_leases WHERE name LIKE 'server:%' AND until > now() AND server <> $1`, [SERVER_ID]);
  if (others.length) console.error('[Scaling] More than one API server is running without REDIS_URL. Kitchens and riders will miss live updates. (Normal for a minute during a deploy.)');
}

/** One round of timed work. `everyServer` is what each copy does for its own connections. */
export async function round(everyServer: () => Promise<unknown>) {
  await step('sessions', everyServer);
  await step('riders seen', markRidersSeen);
  await step('servers', warnIfAlone);
  await step('shared work', async () => {
    if (!(await claim('timers'))) return;
    await step('dispatch', () => DispatchService.sweep());
    await step('unpaid orders', () => OrderService.expireUnpaid());
    if (await claim('clean-up', 3600, { once: true })) await step('clean-up', cleanUp);
  });
}

export function startJobs(everyServer: () => Promise<unknown>) {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let working: Promise<void>;
  const next = async () => {
    await round(everyServer);
    // Counted from the end of a round, so a slow one never overlaps the next.
    if (!stopped) timer = setTimeout(() => (working = next()), ROUND_MS);
  };
  working = next();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await working;
    await releaseLeases().catch(() => undefined);
  };
}
