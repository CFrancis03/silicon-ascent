// POST /runs and GET /runs/:id (§8.1, §8.3).
import { BadEncodingError, TooLargeError, gunzipLimited, gzip, readLimited } from './body';
import { CONFIG, DAY_MS } from './config';
import { bytesToBase64, sha256Hex, ulid } from './crypto';
import {
  backlogCount,
  boardRankOfRun,
  deleteRun,
  getRun,
  insertRun,
  isSeasonOpen,
  logHashSeen,
  playerRunsSince,
  queuedBySource,
  runByLogHash,
  seasonByHash,
  seasonByNumber,
  type BoardKey,
  type RunRow,
} from './db';
import type { Env } from './env';
import { error, json } from './http';
import { derivePlayerId } from './identity';
import { rateLimitSubject } from './ip';
import { ForbiddenKeyError, canonicalJson, safeParse } from './json';
import { checkName } from './names';
import { dailyFor, ipRateKey, isoWeek } from './periods';
import { eligibilityProblem, validateSubmission, type Job, type SubmittedLog } from './schema';
import { RANKED_SCENARIO_ID } from './verify';

export interface Deps {
  now: () => number;
}

function clientIp(req: Request): string {
  return req.headers.get('CF-Connecting-IP') ?? 'unknown';
}

/** Transient rate-limit key of the request's source: its IPv4 address or IPv6 /64, HMAC'd with a daily salt. */
export async function sourceKey(env: Env, req: Request, now: number): Promise<string> {
  return ipRateKey(env.DAILY_SECRET, rateLimitSubject(clientIp(req)), now);
}

export async function ipAllowed(limiter: Env['POST_IP_LIMITER'], key: string): Promise<boolean> {
  return (await limiter.limit({ key })).success;
}

const rateLimited = () =>
  error(429, 'rate_limited', 'Too many requests', { 'Retry-After': String(CONFIG.rateLimitRetryAfterSeconds) });

function maxQueuedPerIp(env: Env): number {
  const n = Number(env.MAX_QUEUED_PER_IP);
  return env.MAX_QUEUED_PER_IP !== undefined && Number.isSafeInteger(n) && n > 0 ? n : CONFIG.maxQueuedPerIp;
}

/**
 * The dedupe hash (§8.1 step 6) covers only what decides the game: the log format and rules, the opts without the
 * free-text founder fields, the count and the action stream. Changing gameVersion, founderName or founderRole (or
 * the cursor, which the replay re-derives) does not make a "new" log.
 *
 * `opts.playerId` is part of it: ranked runs draw from a stream keyed by the player id (leaderboard.md §2.2), so it
 * decides the game. A copy re-bound to someone else's id is a different log that fails its replay, and it can't
 * take the owner's hash first and turn their honest submission into a 409.
 */
export async function logHashOf(log: SubmittedLog): Promise<string> {
  const opts: Record<string, unknown> = { ...log.opts };
  delete opts.founderName;
  delete opts.founderRole;
  return sha256Hex(canonicalJson({ version: log.version, rulesHash: log.rulesHash, opts, count: log.count, actions: log.actions }));
}

export async function postRun(req: Request, env: Env, deps: Deps): Promise<Response> {
  const now = deps.now();

  // 0. Per-source rate limit first, before the body is read or decompressed.
  const src = await sourceKey(env, req, now);
  if (!(await ipAllowed(env.POST_IP_LIMITER, src))) return rateLimited();

  // 1. Encoding and size. Content-Length first, then enforced again while streaming.
  const ctype = (req.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  const cenc = (req.headers.get('Content-Encoding') ?? '').trim().toLowerCase();
  if (ctype !== 'application/json' || cenc !== 'gzip') {
    return error(415, 'bad_encoding', 'Body must be gzip-encoded application/json');
  }
  const declared = Number(req.headers.get('Content-Length') ?? '0');
  if (Number.isFinite(declared) && declared > CONFIG.maxBodyGzBytes) {
    return error(413, 'too_large', `Body over ${CONFIG.maxBodyGzBytes} bytes`);
  }
  if (req.body === null) return error(400, 'bad_json', 'Empty body');

  let text: string;
  try {
    const gz = await readLimited(req.body as ReadableStream<Uint8Array>, CONFIG.maxBodyGzBytes);
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(await gunzipLimited(gz, CONFIG.maxBodyBytes));
  } catch (e) {
    if (e instanceof TooLargeError) return error(413, 'too_large', 'Body over the size limit');
    if (e instanceof BadEncodingError || e instanceof TypeError) return error(415, 'bad_encoding', 'Body is not gzip JSON');
    throw e;
  }

  // 1b. JSON and shape.
  let parsed: unknown;
  try {
    parsed = safeParse(text);
  } catch (e) {
    if (e instanceof ForbiddenKeyError) return error(400, 'bad_shape', e.message);
    return error(400, 'bad_json', 'Body is not valid JSON');
  }
  const shape = validateSubmission(parsed);
  if (!shape.ok) return error(shape.status, shape.code, shape.message);
  const sub = shape.value;

  // 2. Name filter.
  const name = checkName(sub.name);
  if (!name.ok) return error(422, 'bad_name', `Name rejected (${name.reason})`);

  // 3. Season: the rulesHash must be served and its season open.
  const season = await seasonByHash(env.DB, sub.log.rulesHash);
  if (season === null) return error(422, 'unknown_version', 'This game version is not served by the leaderboard');
  if (!isSeasonOpen(season, now)) return error(422, 'season_closed', `Season ${season.number} is closed`);

  // 4. Eligibility shape (actions.length was already capped by validateSubmission → 413).
  const problem = eligibilityProblem(sub.log.opts);
  if (problem !== null) return error(422, 'ineligible', problem);

  // 4b. The run must be bound to the submitter, so a shared log can't be submitted under another secret.
  const playerId = await derivePlayerId(sub.playerSecret);
  if (sub.log.opts.playerId !== playerId) {
    return error(403, 'player_mismatch', 'This run was started under another leaderboard identity');
  }

  // 5. Dedupe: same player → idempotent 200; another player → 409. A hash outlives its pruned run.
  const logHash = await logHashOf(sub.log);
  const duplicateAnswer = async (): Promise<Response | null> => {
    const found = await runByLogHash(env.DB, logHash);
    // A run rejected `internal` released its hash (markRejected): the player may submit the log again.
    const dup = found !== null && found.status === 'rejected' && found.reject_code === 'internal' ? null : found;
    if (dup !== null) {
      if (dup.player_id === playerId) return json(200, { id: dup.id, status: dup.status, duplicate: true });
      return error(409, 'duplicate_log', 'This log was already submitted by another player');
    }
    if (await logHashSeen(env.DB, logHash)) return error(409, 'duplicate_log', 'This log was already submitted');
    return null;
  };
  const dup = await duplicateAnswer();
  if (dup !== null) return dup;

  // 6. Limits after dedupe (so a client retry stays an idempotent 200): per player, per source, global backlog.
  //    These counts give the specific answer; insertRun re-checks all three atomically with the insert.
  const caps = { perPlayerPerDay: CONFIG.postPerPlayerPerDay, playerSince: now - DAY_MS, perSourceQueued: maxQueuedPerIp(env), backlog: CONFIG.maxBacklog };
  const queueFull = () =>
    error(503, 'queue_full', 'Verification queue is full', { 'Retry-After': String(CONFIG.queueFullRetryAfterSeconds) });
  if ((await playerRunsSince(env.DB, playerId, caps.playerSince)) >= caps.perPlayerPerDay) return rateLimited();
  if ((await queuedBySource(env.DB, src)) >= caps.perSourceQueued) return rateLimited();
  if ((await backlogCount(env.DB)) >= caps.backlog) return queueFull();

  // 7. Insert as queued, then enqueue { runId, playerId, job }. The log itself is never written to D1, and the
  //    secret and the name never enter the queue.
  const jobBody: Job = { claim: sub.claim, log: sub.log };
  const job = bytesToBase64(await gzip(JSON.stringify(jobBody)));
  const id = ulid(now);
  let inserted: boolean;
  try {
    inserted = await insertRun(env.DB, {
      id,
      player_id: playerId,
      name: name.name,
      season: season.number,
      game_version: sub.log.gameVersion,
      difficulty: sub.log.opts.difficulty,
      scenario: RANKED_SCENARIO_ID,
      seed: sub.log.opts.seed,
      log_hash: logHash,
      week: isoWeek(now),
      daily: await dailyFor(env.DAILY_SECRET, sub.log.opts.seed, now),
      created_at: now,
      src_key: src,
    }, caps);
  } catch (e) {
    // Lost a race on a log-hash UNIQUE: answer as the dedupe step would have.
    const raced = await duplicateAnswer();
    if (raced === null) throw e;
    return raced;
  }
  // A concurrent request filled a cap between the counts above and the insert.
  if (!inserted) return (await backlogCount(env.DB)) >= caps.backlog ? queueFull() : rateLimited();
  try {
    await env.RUNS_QUEUE.send({ runId: id, playerId, job });
  } catch (e) {
    await deleteRun(env.DB, id, logHash); // don't leave an orphan 'queued' row that nothing will process
    throw e;
  }
  return json(202, { id, status: 'queued', pollAfterMs: CONFIG.pollAfterMs });
}

export function boardKeysOf(run: Pick<RunRow, 'season' | 'difficulty' | 'week' | 'daily'>): {
  alltime: BoardKey;
  weekly: BoardKey;
  daily: BoardKey | null;
} {
  return {
    alltime: { board: 'alltime', season: run.season, difficulty: run.difficulty },
    weekly: { board: 'weekly', season: run.season, difficulty: run.difficulty, week: run.week },
    daily: run.daily === null ? null : { board: 'daily', difficulty: run.difficulty, date: run.daily },
  };
}

const RUN_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export async function getRunView(id: string, env: Env): Promise<Response> {
  if (!RUN_ID_RE.test(id)) return error(404, 'not_found', 'No such run');
  const run = await getRun(env.DB, id);
  if (run === null || run.hidden !== 0) return error(404, 'not_found', 'No such run');
  const season = await seasonByNumber(env.DB, run.season);

  let ranks: { alltime: number | null; weekly: number | null; daily: number | null } | null = null;
  if (run.status === 'verified') {
    const keys = boardKeysOf(run);
    ranks = {
      alltime: await boardRankOfRun(env.DB, keys.alltime, run.id),
      weekly: await boardRankOfRun(env.DB, keys.weekly, run.id),
      daily: keys.daily === null ? null : await boardRankOfRun(env.DB, keys.daily, run.id),
    };
  }
  return json(200, {
    id: run.id,
    status: run.status,
    rejectCode: run.reject_code,
    name: run.name,
    playerId: run.player_id,
    difficulty: run.difficulty,
    scenario: run.scenario,
    seed: run.seed,
    season: season?.number ?? run.season,
    gameVersion: run.game_version,
    createdAt: run.created_at,
    verifiedAt: run.verified_at,
    outcome: run.outcome,
    endTick: run.end_tick,
    score: run.breakdown === null ? null : (JSON.parse(run.breakdown) as unknown),
    ranks,
  });
}
