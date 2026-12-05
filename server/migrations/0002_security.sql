-- Security review fixes (M13).

-- Dedupe log hashes outlive the run rows the daily prune deletes, so a pruned run's log can't be
-- resubmitted (CONFIG.logHashRetentionDays). No player data: only the hash and when it was first seen.
CREATE TABLE log_hashes (
  log_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
-- The backfill copies hashes computed with the formula of the time (runs.ts logHashOf has changed since: it now
-- includes opts.playerId). Left as is on purpose: there is no production data yet, so nothing old is backfilled.
-- If a deployment ever had rows from an older formula, their hashes would simply never match a new submission.
INSERT OR IGNORE INTO log_hashes (log_hash, created_at) SELECT log_hash, created_at FROM runs;
CREATE INDEX log_hashes_created ON log_hashes(created_at);

-- Per-source cap on runs still in the queue: a daily-salted HMAC of the client's IPv4 address or IPv6 /64
-- (never the address itself). Set only while a run is queued or verifying; cleared when it becomes final.
ALTER TABLE runs ADD COLUMN src_key TEXT;
CREATE INDEX runs_src ON runs(src_key, status) WHERE src_key IS NOT NULL;
