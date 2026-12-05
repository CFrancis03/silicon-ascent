// Worker bindings (see wrangler.toml).

/** Minimal shape of the Workers Rate Limiting binding, so tests can supply a fake. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Minimal shape of a Queue producer binding. */
export interface RunQueue {
  send(message: QueueMessageBody): Promise<void>;
}

/** What POST /runs enqueues: the run id and the original gzipped request body, base64. */
export interface QueueMessageBody {
  runId: string;
  body: string;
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
}
