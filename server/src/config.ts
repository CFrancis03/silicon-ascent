// Server operations numbers (docs/specs/leaderboard.md §11).
//
// These deliberately do NOT live in src/data/balance.ts: everything in BALANCE feeds RULES_HASH,
// so changing a rate limit there would start a new season.
//
// Exceptions that must be set in wrangler.toml because Cloudflare reads them at deploy time:
//   - the Rate Limiting bindings (`[[ratelimits]] simple = { limit, period }`)
//   - the queue consumer settings (`max_batch_size`, `max_concurrency`, `max_retries`) and `cpu_ms`
// Their values are mirrored here and `test/wrangler-config.test.ts` fails if the two drift apart.

export const CONFIG = {
  /** Request body limits for POST /runs (§8.1). */
  maxBodyGzBytes: 65_536,
  maxBodyBytes: 262_144,

  /**
   * Replay log limits. TODO(sim): switch to BALANCE.replay.maxActions / rankedDifficulties /
   * logVersion once the sim engineer's replay work lands on release/v1.
   */
  maxActions: 20_000,
  rankedDifficulties: ['normal', 'hard', 'brutal'] as const,
  logVersion: 1,
  requestSchema: 1,

  /** Shape limits for untrusted JSON (§10 "Oversized log"). */
  maxStringLength: 64,
  maxArrayLength: 400,
  maxDepth: 10,
  maxFounderNameLength: 24,

  /** Rate limits (§8.4). The per-IP numbers are mirrored in wrangler.toml `[[ratelimits]]`. */
  postPerIpPerMin: 5,
  getPerIpPerMin: 120,
  /** Raised per-IP POST limit for the `loadtest` environment (§14 load test). */
  loadtestPostPerIpPerMin: 1_000,
  loadtestGetPerIpPerMin: 10_000,
  postPerPlayerPerDay: 30,
  rateLimitPeriodSeconds: 60,
  /** Seconds returned in Retry-After for 429s. */
  rateLimitRetryAfterSeconds: 60,

  /** Global backlog cap: queued + verifying above this gives 503 queue_full. */
  maxBacklog: 500,
  queueFullRetryAfterSeconds: 60,

  /** Queue consumer (mirrored in wrangler.toml). */
  consumerBatchSize: 1,
  consumerConcurrency: 5,
  cpuLimitMs: 30_000,
  maxRetries: 3,

  /** Client poll hint returned with 202. */
  pollAfterMs: 3_000,

  /** Boards (§6, §8.3). */
  boardPageSize: 100,
  boardCacheSeconds: 30,

  /** Daily board window after 00:00 UTC of the seed's date. */
  dailyWindowHours: 48,

  /** Seasons: how long a superseded season stays open for runs started before the update. */
  seasonGraceDays: 14,

  /** Daily prune cron. */
  pruneVerifiedDays: 30,
  pruneRejectedDays: 7,
} as const;

export type RankedDifficulty = (typeof CONFIG.rankedDifficulties)[number];

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
