// Router and Worker entry points, built from injectable deps so tests can mock verification and time.
import { CONFIG, DAY_MS } from './config';
import { processDeadLetter, processMessage } from './consumer';
import { prune } from './db';
import type { Env, QueueMessageBody } from './env';
import { allowedOrigins, corsHeaders, error, withHeaders } from './http';
import { getBoard, getDaily, getSeasons } from './reads';
import { getRunView, ipAllowed, postRun } from './runs';
import { verifyRun, type VerifyFn } from './verify';

export interface AppDeps {
  verify: VerifyFn;
  now: () => number;
}

export interface WaitUntil {
  waitUntil(p: Promise<unknown>): void;
}

/** The subset of a Queues message the consumer uses. */
export interface QueueMsg {
  body: QueueMessageBody;
  attempts: number;
  ack(): void;
  retry(): void;
}

export interface QueueBatch {
  queue: string;
  messages: readonly QueueMsg[];
}

export function createApp(deps: AppDeps) {
  async function route(req: Request, env: Env, ctx: WaitUntil): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const now = deps.now();

    if (path === '/runs') {
      if (req.method !== 'POST') return error(405, 'method_not_allowed', 'Use POST');
      return postRun(req, env, { now: () => now });
    }
    if (req.method !== 'GET') return error(405, 'method_not_allowed', 'Use GET');
    if (!(await ipAllowed(env, env.GET_IP_LIMITER, req, now))) {
      return error(429, 'rate_limited', 'Too many requests', { 'Retry-After': String(CONFIG.rateLimitRetryAfterSeconds) });
    }
    const runMatch = /^\/runs\/([^/]+)$/.exec(path);
    if (runMatch) return getRunView(runMatch[1]!, env);
    const boardMatch = /^\/boards\/([^/]+)$/.exec(path);
    if (boardMatch) return getBoard(boardMatch[1]!, url, env, now, (p) => ctx.waitUntil(p));
    if (path === '/daily') return getDaily(env, now);
    if (path === '/seasons') return getSeasons(env);
    return error(404, 'not_found', 'No such endpoint');
  }

  return {
    async fetch(req: Request, env: Env, ctx: WaitUntil): Promise<Response> {
      const origin = req.headers.get('Origin');
      const cors = corsHeaders(origin, allowedOrigins(env.ALLOWED_ORIGINS));
      if (origin !== null && cors['Access-Control-Allow-Origin'] === undefined) {
        return withHeaders(error(403, 'origin_forbidden', 'Origin not allowed'), cors);
      }
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      let res: Response;
      try {
        res = await route(req, env, ctx);
      } catch (e) {
        console.error('unhandled', e);
        res = error(500, 'internal', 'Internal error');
      }
      return withHeaders(res, cors);
    },

    async queue(batch: QueueBatch, env: Env): Promise<void> {
      const deadLetter = batch.queue.endsWith('-dlq');
      for (const msg of batch.messages) {
        if (deadLetter) {
          await processDeadLetter(msg, env);
          msg.ack();
          continue;
        }
        const d = await processMessage(msg, env, deps);
        if (d === 'ack') msg.ack();
        else msg.retry();
      }
    },

    async scheduled(_event: unknown, env: Env): Promise<void> {
      const now = deps.now();
      await prune(env.DB, now - CONFIG.pruneVerifiedDays * DAY_MS, now - CONFIG.pruneRejectedDays * DAY_MS);
    },
  };
}

export const defaultDeps: AppDeps = { verify: verifyRun, now: () => Date.now() };
