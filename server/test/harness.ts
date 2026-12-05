// Test harness: the real Worker app over the SQLite D1 stand-in, a fake queue, fake rate limiters,
// a controllable clock and an injectable verifier.
import { createHash } from 'node:crypto';
import { createApp, type QueueMsg } from '../src/app';
import { gzip } from '../src/body';
import { CONFIG } from '../src/config';
import type { Env, QueueMessageBody, RateLimiter } from '../src/env';
import type { Job } from '../src/schema';
import type { VerifyFn, VerifyResult } from '../src/verify';
import { migratedD1, type TestD1 } from './d1';

export const ORIGIN = 'https://game.example';
export const RULES_HASH = '0123456789abcdef';
/** DAILY_SECRET for tests (at least CONFIG.minDailySecretBytes). */
export const SECRET = 'test-daily-secret-0123456789abcdefghij';
/** Saturday 2026-12-05 12:00:00 UTC (ISO week 2026-W49). */
export const T0 = Date.UTC(2026, 11, 5, 12, 0, 0);

/** Fixed-window limiter with the same API as the Workers Rate Limiting binding. */
export class FakeLimiter implements RateLimiter {
  private readonly windows = new Map<string, number>();
  constructor(
    private readonly max: number,
    private readonly clock: { now: number },
  ) {}
  limit({ key }: { key: string }): Promise<{ success: boolean }> {
    const k = `${Math.floor(this.clock.now / (CONFIG.rateLimitPeriodSeconds * 1000))}:${key}`;
    const n = (this.windows.get(k) ?? 0) + 1;
    this.windows.set(k, n);
    return Promise.resolve({ success: n <= this.max });
  }
}

export class FakeQueue {
  readonly pending: { body: QueueMessageBody; attempts: number }[] = [];
  failNext = false;
  send(body: QueueMessageBody): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new Error('queue unavailable'));
    }
    this.pending.push({ body, attempts: 1 });
    return Promise.resolve();
  }
}

/** Verifier mock: echoes the claim (a "matching" replay) unless told otherwise. */
export const echoVerify: VerifyFn = (s: Job): Promise<VerifyResult> =>
  Promise.resolve({
    ok: true,
    score: s.claim.total,
    outcome: s.claim.outcome,
    endTick: s.claim.endTick,
    breakdown: {
      outcome: 1,
      wealth: 2,
      tech: 3,
      market: 4,
      speed: 5,
      subtotal: s.claim.total,
      difficultyMult: 1,
      total: s.claim.total,
      legacyPoints: 0,
      founderWealth: 0,
    },
  });

export interface Harness {
  db: TestD1;
  env: Env;
  queue: FakeQueue;
  clock: { now: number };
  app: ReturnType<typeof createApp>;
  verify: { fn: VerifyFn };
  waits: Promise<unknown>[];
  fetch(req: Request): Promise<Response>;
  /** Deliver queued messages (batch size 1), honouring retry(); `concurrency` at a time. */
  drain(concurrency?: number): Promise<void>;
}

export function makeHarness(opts: { postPerIp?: number; getPerIp?: number; seasons?: boolean; maxQueuedPerIp?: number } = {}): Harness {
  const db = migratedD1();
  const clock = { now: T0 };
  const queue = new FakeQueue();
  const verify = { fn: echoVerify };
  const env: Env = {
    DB: db.asD1(),
    RUNS_QUEUE: queue,
    POST_IP_LIMITER: new FakeLimiter(opts.postPerIp ?? CONFIG.postPerIpPerMin, clock),
    GET_IP_LIMITER: new FakeLimiter(opts.getPerIp ?? CONFIG.getPerIpPerMin, clock),
    DAILY_SECRET: SECRET,
    ALLOWED_ORIGINS: `${ORIGIN}, http://localhost:5173`,
    ...(opts.maxQueuedPerIp !== undefined ? { MAX_QUEUED_PER_IP: String(opts.maxQueuedPerIp) } : {}),
  };
  if (opts.seasons !== false) {
    db.sqlite.exec(`INSERT INTO seasons VALUES (1, '${RULES_HASH}', ${T0 - 30 * 86_400_000}, NULL)`);
  }
  const app = createApp({ verify: (s) => verify.fn(s), now: () => clock.now });
  const waits: Promise<unknown>[] = [];
  const h: Harness = {
    db,
    env,
    queue,
    clock,
    app,
    verify,
    waits,
    fetch: (req) => app.fetch(req, env, { waitUntil: (p) => waits.push(p) }),
    async drain(concurrency = 1) {
      while (queue.pending.length > 0) {
        const group = queue.pending.splice(0, concurrency);
        await Promise.all(
          group.map(async (m) => {
            let retried = false;
            const msg: QueueMsg = { body: m.body, attempts: m.attempts, ack: () => undefined, retry: () => (retried = true) };
            await app.queue({ queue: 'silicon-ascent-runs', messages: [msg] }, env);
            if (retried) queue.pending.push({ body: m.body, attempts: m.attempts + 1 });
          }),
        );
      }
    },
  };
  return h;
}

/** The §7 player id of a secret (Node's crypto, synchronous; the app uses the shared Web Crypto helper). */
export function playerIdOf(secret: string): string {
  return createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url');
}

let secretCounter = 0;
/** A distinct, valid 43-char base64url player secret. */
export function newSecret(): string {
  secretCounter++;
  return `s${String(secretCounter).padStart(6, '0')}`.padEnd(43, 'A');
}

export function submission(over: {
  secret?: string;
  name?: string;
  seed?: number;
  difficulty?: string;
  total?: number;
  endTick?: number;
  outcome?: string;
  rulesHash?: string;
  opts?: Record<string, unknown>;
  /** Encoded action stream (opaque to the server's shape check). */
  actions?: string;
  count?: number;
} = {}): Record<string, unknown> {
  const secret = over.secret ?? newSecret();
  return {
    schema: 1,
    playerSecret: secret,
    name: over.name ?? 'Ada',
    claim: { total: over.total ?? 18234, outcome: over.outcome ?? 'victory:marketCap', endTick: over.endTick ?? 2713 },
    log: {
      version: 2,
      gameVersion: '1.0.0',
      rulesHash: over.rulesHash ?? RULES_HASH,
      opts: over.opts ?? { seed: over.seed ?? 42, difficulty: over.difficulty ?? 'hard', ranked: true, founderName: 'Ada', playerId: playerIdOf(secret) },
      count: over.count ?? 2,
      cursor: { tick: 3, type: 4, emp: 0, sal: 0 },
      actions: over.actions ?? 'synthetic-stream',
    },
  };
}

export function postRaw(
  body: Uint8Array | string,
  headers: Record<string, string> = {},
  ip = '203.0.113.1',
): Request {
  return new Request('https://api.example/runs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Encoding': 'gzip',
      Origin: ORIGIN,
      'CF-Connecting-IP': ip,
      ...headers,
    },
    body: typeof body === 'string' ? body : new Uint8Array(body),
  });
}

export async function postRun(sub: unknown, ip = '203.0.113.1', headers: Record<string, string> = {}): Promise<Request> {
  return postRaw(await gzip(JSON.stringify(sub)), headers, ip);
}

export function get(path: string, ip = '203.0.113.9', headers: Record<string, string> = {}): Request {
  return new Request(`https://api.example${path}`, { headers: { Origin: ORIGIN, 'CF-Connecting-IP': ip, ...headers } });
}

export async function body<T = Record<string, unknown>>(res: Response): Promise<T> {
  return res.json<T>();
}

/** `n` random (incompressible) bytes; getRandomValues caps each call at 64 KiB. */
export function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 65_536) crypto.getRandomValues(out.subarray(i, Math.min(n, i + 65_536)));
  return out;
}

let ipCounter = 0;
/** A fresh client IP per call. */
export function newIp(): string {
  ipCounter++;
  return `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;
}

/** Post a run from its own IP (so the per-IP limit doesn't interfere), drain, return its id. */
export async function submitAndVerify(h: Harness, sub: Record<string, unknown>, ip?: string): Promise<string> {
  const res = await h.fetch(await postRun(sub, ip ?? newIp()));
  const b = await body<{ id: string }>(res);
  if (res.status !== 202) throw new Error(`expected 202, got ${res.status} ${JSON.stringify(b)}`);
  await h.drain();
  return b.id;
}
