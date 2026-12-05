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

  // Replay-log rules (log version, max actions, ranked difficulties, seed range, founder-name length)
  // are sim rules, not server numbers: they come from BALANCE.replay via `REPLAY_RULES` in verify.ts.

  /** POST /runs request envelope version (`schema` field). */
  requestSchema: 1,

  /** Shape limits for untrusted JSON (§10 "Oversized log"). */
  maxStringLength: 64,
  maxArrayLength: 400,
  maxDepth: 10,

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
  /**
   * Per-source cap on runs still queued or verifying (one IPv4 address or IPv6 /64), so one source can't fill the
   * global backlog. Over it: 429 rate_limited. The loadtest env raises it with the MAX_QUEUED_PER_IP var.
   */
  maxQueuedPerIp: 10,
  loadtestMaxQueuedPerIp: 1_000,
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
  /**
   * A run still queued or verifying this many hours after it was received is stuck (its message was lost, or the
   * consumer died between steps): the prune rejects it `internal`, which clears its src_key (so it stops counting
   * against the per-source cap and the backlog) and releases its dedupe hash. Far above the worst real wait: a
   * full backlog (maxBacklog) at consumerConcurrency, a few seconds each, plus maxRetries, is well under an hour.
   */
  stuckRunHours: 6,
  /**
   * Dedupe log hashes (`log_hashes`) outlive the runs they came from, so a pruned run's log can't be resubmitted.
   * Must be longer than both prune windows (checked by a test).
   */
  logHashRetentionDays: 400,

  /** DAILY_SECRET must be at least this many bytes (UTF-8), or the Worker refuses to serve (fail closed). */
  minDailySecretBytes: 32,
} as const;

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
