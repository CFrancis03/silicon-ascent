-- Leaderboard schema (docs/specs/leaderboard.md §9). Timestamps are epoch milliseconds (UTC).
CREATE TABLE seasons (
  number INTEGER PRIMARY KEY,
  rules_hash TEXT NOT NULL UNIQUE,
  started_at INTEGER NOT NULL,
  closes_at INTEGER                    -- NULL = open, no end set
);

CREATE TABLE runs (
  id TEXT PRIMARY KEY,                 -- ULID
  player_id TEXT NOT NULL,
  name TEXT NOT NULL,
  season INTEGER NOT NULL REFERENCES seasons(number),
  game_version TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('normal','hard','brutal')),
  scenario TEXT NOT NULL,
  seed INTEGER NOT NULL,
  log_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('queued','verifying','verified','rejected')),
  reject_code TEXT,
  total INTEGER,
  end_tick INTEGER,
  outcome TEXT,
  breakdown TEXT,                      -- ScoreBreakdown JSON (the replayed one, never the claim)
  week TEXT NOT NULL,                  -- ISO week of created_at, e.g. '2026-W49'
  daily TEXT,                          -- 'YYYY-MM-DD' when the seed is that day's daily seed, else NULL
  created_at INTEGER NOT NULL,
  verified_at INTEGER,
  hidden INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX runs_alltime ON runs(season, difficulty, status, total DESC, end_tick, verified_at);
CREATE INDEX runs_weekly  ON runs(season, difficulty, week, status, total DESC, end_tick, verified_at);
CREATE INDEX runs_daily   ON runs(daily, difficulty, status, total DESC, end_tick, verified_at);
CREATE INDEX runs_player  ON runs(player_id, created_at);
-- Backlog count for 503 queue_full.
CREATE INDEX runs_status  ON runs(status);
