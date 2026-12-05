// D1 queries. All SQL lives here (plus the admin-only privacy SQL in privacy.ts).
import { PRIVACY_SQL, type PrivacyMode } from './privacy';

export interface SeasonRow {
  number: number;
  rules_hash: string;
  started_at: number;
  closes_at: number | null;
}

export type RunStatus = 'queued' | 'verifying' | 'verified' | 'rejected';

export interface RunRow {
  id: string;
  player_id: string;
  name: string;
  season: number;
  game_version: string;
  difficulty: string;
  scenario: string;
  seed: number;
  log_hash: string;
  status: RunStatus;
  reject_code: string | null;
  total: number | null;
  end_tick: number | null;
  outcome: string | null;
  breakdown: string | null;
  week: string;
  daily: string | null;
  created_at: number;
  verified_at: number | null;
  hidden: number;
  /** Daily-salted HMAC of the submitting IPv4 address or IPv6 /64, only while queued/verifying (per-source cap). */
  src_key: string | null;
}

export type NewRun = Omit<RunRow, 'status' | 'reject_code' | 'total' | 'end_tick' | 'outcome' | 'breakdown' | 'verified_at' | 'hidden'>;

export function isSeasonOpen(s: SeasonRow, now: number): boolean {
  return s.started_at <= now && (s.closes_at === null || now < s.closes_at);
}

export async function listSeasons(db: D1Database): Promise<SeasonRow[]> {
  return (await db.prepare('SELECT * FROM seasons ORDER BY number').all<SeasonRow>()).results;
}

export async function seasonByHash(db: D1Database, hash: string): Promise<SeasonRow | null> {
  return db.prepare('SELECT * FROM seasons WHERE rules_hash = ?').bind(hash).first<SeasonRow>();
}

export async function seasonByNumber(db: D1Database, n: number): Promise<SeasonRow | null> {
  return db.prepare('SELECT * FROM seasons WHERE number = ?').bind(n).first<SeasonRow>();
}

/** The newest season that has started. */
export async function currentSeason(db: D1Database, now: number): Promise<SeasonRow | null> {
  return db.prepare('SELECT * FROM seasons WHERE started_at <= ? ORDER BY number DESC LIMIT 1').bind(now).first<SeasonRow>();
}

export async function backlogCount(db: D1Database): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM runs WHERE status IN ('queued','verifying')").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function playerRunsSince(db: D1Database, playerId: string, since: number): Promise<number> {
  const r = await db
    .prepare('SELECT COUNT(*) AS n FROM runs WHERE player_id = ? AND created_at >= ?')
    .bind(playerId, since)
    .first<{ n: number }>();
  return r?.n ?? 0;
}

/** Runs from one source (see RunRow.src_key) that are still queued or verifying. */
export async function queuedBySource(db: D1Database, srcKey: string): Promise<number> {
  const r = await db
    .prepare("SELECT COUNT(*) AS n FROM runs WHERE src_key = ? AND status IN ('queued','verifying')")
    .bind(srcKey)
    .first<{ n: number }>();
  return r?.n ?? 0;
}

/** Whether a log hash was ever accepted (it outlives its run: see `log_hashes`). */
export async function logHashSeen(db: D1Database, hash: string): Promise<boolean> {
  return (await db.prepare('SELECT 1 AS x FROM log_hashes WHERE log_hash = ?').bind(hash).first()) !== null;
}

export async function runByLogHash(db: D1Database, hash: string): Promise<Pick<RunRow, 'id' | 'status' | 'player_id'> | null> {
  return db.prepare('SELECT id, status, player_id FROM runs WHERE log_hash = ?').bind(hash).first();
}

export async function getRun(db: D1Database, id: string): Promise<RunRow | null> {
  return db.prepare('SELECT * FROM runs WHERE id = ?').bind(id).first<RunRow>();
}

/** Inserts the run as queued and records its log hash, atomically (either UNIQUE failing rolls both back). */
export async function insertRun(db: D1Database, r: NewRun): Promise<void> {
  await db.batch([
    db.prepare('INSERT INTO log_hashes (log_hash, created_at) VALUES (?, ?)').bind(r.log_hash, r.created_at),
    db
      .prepare(
        `INSERT INTO runs (id, player_id, name, season, game_version, difficulty, scenario, seed, log_hash, status,
           week, daily, created_at, src_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?, ?)`,
      )
      .bind(r.id, r.player_id, r.name, r.season, r.game_version, r.difficulty, r.scenario, r.seed, r.log_hash, r.week, r.daily, r.created_at, r.src_key),
  ]);
}

/** Undo of insertRun when the enqueue fails: the log was never accepted, so its hash goes too. */
export async function deleteRun(db: D1Database, id: string, logHash: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM runs WHERE id = ?').bind(id),
    db.prepare('DELETE FROM log_hashes WHERE log_hash = ?').bind(logHash),
  ]);
}

/** queued|verifying → verifying. Returns false if the run is already final (idempotent redelivery). */
export async function markVerifying(db: D1Database, id: string): Promise<boolean> {
  const r = await db
    .prepare("UPDATE runs SET status = 'verifying' WHERE id = ? AND status IN ('queued','verifying')")
    .bind(id)
    .run();
  return r.meta.changes > 0;
}

export async function markVerified(
  db: D1Database,
  id: string,
  v: { total: number; endTick: number; outcome: string; breakdown: string; verifiedAt: number },
): Promise<void> {
  await db
    .prepare(
      `UPDATE runs SET status = 'verified', reject_code = NULL, total = ?, end_tick = ?, outcome = ?, breakdown = ?,
         verified_at = ?, src_key = NULL WHERE id = ? AND status = 'verifying'`,
    )
    .bind(v.total, v.endTick, v.outcome, v.breakdown, v.verifiedAt, id)
    .run();
}

export async function markRejected(db: D1Database, id: string, code: string): Promise<void> {
  await db
    .prepare("UPDATE runs SET status = 'rejected', reject_code = ?, src_key = NULL WHERE id = ? AND status IN ('queued','verifying')")
    .bind(code, id)
    .run();
}

// --- boards (§6, §9) --------------------------------------------------------------------------

export type BoardKind = 'alltime' | 'weekly' | 'daily';

export type BoardKey =
  | { board: 'alltime'; season: number; difficulty: string }
  | { board: 'weekly'; season: number; difficulty: string; week: string }
  | { board: 'daily'; difficulty: string; date: string };

export interface BoardRow {
  rank: number;
  run_id: string;
  player_id: string;
  name: string;
  total: number;
  outcome: string;
  end_tick: number;
  verified_at: number;
}

const ORDER = 'total DESC, end_tick ASC, verified_at ASC, id ASC';

function keyFilter(k: BoardKey): { where: string; args: (string | number)[] } {
  switch (k.board) {
    case 'alltime':
      return { where: 'season = ? AND difficulty = ?', args: [k.season, k.difficulty] };
    case 'weekly':
      return { where: 'season = ? AND difficulty = ? AND week = ?', args: [k.season, k.difficulty, k.week] };
    case 'daily':
      return { where: 'daily = ? AND difficulty = ?', args: [k.date, k.difficulty] };
  }
}

/** Each player's best verified, visible run on the key, ranked by the §6 tie-breaks. */
function rankedCte(k: BoardKey): { sql: string; args: (string | number)[] } {
  const f = keyFilter(k);
  return {
    sql: `WITH best AS (
        SELECT id, player_id, name, total, outcome, end_tick, verified_at,
               ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY ${ORDER}) AS rn
        FROM runs WHERE status = 'verified' AND hidden = 0 AND ${f.where}
      ), ranked AS (
        SELECT id AS run_id, player_id, name, total, outcome, end_tick, verified_at,
               ROW_NUMBER() OVER (ORDER BY ${ORDER}) AS rank
        FROM best WHERE rn = 1
      )`,
    args: f.args,
  };
}

export async function boardTop(db: D1Database, k: BoardKey, limit: number): Promise<{ rows: BoardRow[]; players: number }> {
  const c = rankedCte(k);
  const [rows, count] = await db.batch([
    db.prepare(`${c.sql} SELECT * FROM ranked ORDER BY rank LIMIT ?`).bind(...c.args, limit),
    db.prepare(`${c.sql} SELECT COUNT(*) AS n FROM ranked`).bind(...c.args),
  ]);
  return {
    rows: (rows?.results ?? []) as BoardRow[],
    players: ((count?.results ?? [])[0] as { n: number } | undefined)?.n ?? 0,
  };
}

export async function boardRowOfPlayer(db: D1Database, k: BoardKey, playerId: string): Promise<BoardRow | null> {
  const c = rankedCte(k);
  return db.prepare(`${c.sql} SELECT * FROM ranked WHERE player_id = ?`).bind(...c.args, playerId).first<BoardRow>();
}

/** Rank of a run on a board, or null if it isn't its player's best there. */
export async function boardRankOfRun(db: D1Database, k: BoardKey, runId: string): Promise<number | null> {
  const c = rankedCte(k);
  const r = await db.prepare(`${c.sql} SELECT rank FROM ranked WHERE run_id = ?`).bind(...c.args, runId).first<{ rank: number }>();
  return r?.rank ?? null;
}

// --- pruning (§6) -----------------------------------------------------------------------------

/**
 * Delete rejected runs older than `rejectedBefore`, verified runs older than `verifiedBefore` that are nobody's
 * best on any of their board keys (alltime, weekly, daily), and dedupe log hashes older than `logHashesBefore`.
 *
 * Hidden runs (moderation) never count as "better": a visible run is only pruned when a *visible* run of the same
 * player beats it, so hiding a player's best (e.g. a suspected exploit) can't make their remaining visible runs
 * disappear from the boards at the next prune. Hidden runs themselves follow the same rules as any other run.
 */
export async function prune(db: D1Database, verifiedBefore: number, rejectedBefore: number, logHashesBefore: number): Promise<void> {
  const better = (cols: string) => `EXISTS (
      SELECT 1 FROM runs o WHERE o.player_id = r.player_id AND o.status = 'verified' AND o.hidden = 0 AND o.id <> r.id AND ${cols}
        AND (o.total > r.total OR (o.total = r.total AND (o.end_tick < r.end_tick OR (o.end_tick = r.end_tick
          AND (o.verified_at < r.verified_at OR (o.verified_at = r.verified_at AND o.id < r.id)))))))`;
  await db.batch([
    db.prepare("DELETE FROM runs WHERE status = 'rejected' AND created_at < ?").bind(rejectedBefore),
    db
      .prepare(
        `DELETE FROM runs AS r WHERE r.status = 'verified' AND r.created_at < ?
           AND ${better('o.season = r.season AND o.difficulty = r.difficulty')}
           AND ${better('o.season = r.season AND o.difficulty = r.difficulty AND o.week = r.week')}
           AND (r.daily IS NULL OR ${better('o.daily = r.daily AND o.difficulty = r.difficulty')})`,
      )
      .bind(verifiedBefore),
    db.prepare('DELETE FROM log_hashes WHERE created_at < ?').bind(logHashesBefore),
  ]);
}

// --- privacy (§7) -----------------------------------------------------------------------------

/** Applies a privacy request (tests; operators run the same SQL with wrangler, see src/privacy.ts). */
export async function applyPrivacy(db: D1Database, mode: PrivacyMode, playerId: string): Promise<number> {
  return (await db.prepare(PRIVACY_SQL[mode]).bind(playerId).run()).meta.changes;
}
