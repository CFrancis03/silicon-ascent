// Worker bindings (see wrangler.toml).

/** Minimal shape of the Workers Rate Limiting binding, so tests can supply a fake. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Minimal shape of a Queue producer binding. */
export interface RunQueue {
  send(message: QueueMessageBody): Promise<void>;
}

/**
 * What POST /runs enqueues: the run id, the player id derived from the submitter's secret, and the gzipped JSON
 * job `{ claim, log }` as base64. The player secret and the name never enter the queue.
 */
export interface QueueMessageBody {
  runId: string;
  playerId: string;
  job: string;
}

export interface Env {
  DB: D1Database;
  RUNS_QUEUE: RunQueue;
  POST_IP_LIMITER: RateLimiter;
  GET_IP_LIMITER: RateLimiter;
  /** Worker secret: HMAC key for daily seeds and the daily IP-hash salt. */
  DAILY_SECRET: string;
  /** Comma-separated exact origins allowed by CORS. */
  ALLOWED_ORIGINS: string;
  /** Optional override of CONFIG.maxQueuedPerIp (the loadtest env raises it). */
  MAX_QUEUED_PER_IP?: string;
}
