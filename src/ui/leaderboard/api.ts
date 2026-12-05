// Leaderboard API client (docs/specs/leaderboard.md §8). Coded against the spec's contract only. Every call fails
// with an ApiError (never a bare exception) so the UI can tell offline, timeout, server and rejection apart.
import type { ReplayLog, ScoreClaim } from '../../sim';
import { NOT_CONFIGURED, leaderboardBaseUrl } from './config';

export type RunStatus = 'queued' | 'verifying' | 'verified' | 'rejected';
export type BoardKind = 'alltime' | 'weekly' | 'daily';
export type RankedDifficulty = 'normal' | 'hard' | 'brutal';
export const BOARD_KINDS: readonly BoardKind[] = ['alltime', 'weekly', 'daily'];
export const RANKED_DIFFICULTIES: readonly RankedDifficulty[] = ['normal', 'hard', 'brutal'];

export type ApiErrorKind = 'not_configured' | 'offline' | 'timeout' | 'http' | 'bad_response' | 'unsupported' | 'too_large';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** Server error code (`rate_limited`, `bad_name`, ...) for kind `http`. */
  readonly code: string | null;
  readonly status: number | null;
  /** Seconds from Retry-After, when given. */
  readonly retryAfter: number | null;

  constructor(kind: ApiErrorKind, message: string, extra: { code?: string; status?: number; retryAfter?: number | null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.code = extra.code ?? null;
    this.status = extra.status ?? null;
    this.retryAfter = extra.retryAfter ?? null;
  }

  /** Worth offering "try again": a connection problem, a timeout, a busy server or a rate limit. */
  get retryable(): boolean {
    if (this.kind === 'offline' || this.kind === 'timeout') return true;
    return this.kind === 'http' && (this.status === 429 || (this.status !== null && this.status >= 500));
  }
}

export interface SubmitAccepted {
  id: string;
  status: RunStatus;
  pollAfterMs?: number;
  duplicate?: boolean;
}

export interface RunRanks {
  alltime: number | null;
  weekly: number | null;
  daily: number | null;
}

export interface RunInfo {
  id: string;
  status: RunStatus;
  rejectCode: string | null;
  name: string;
  playerId: string;
  difficulty: RankedDifficulty;
  season: number;
  outcome: string | null;
  endTick: number | null;
  score: { total: number } | null;
  ranks: RunRanks | null;
}

export interface BoardRow {
  rank: number;
  playerId: string;
  name: string;
  total: number;
  outcome: string;
  endTick: number;
  runId: string;
  verifiedAt: number;
}

export interface BoardResponse {
  board: BoardKind;
  season: number;
  difficulty: RankedDifficulty;
  period: string;
  rows: BoardRow[];
  /** The caller's own best row (and rank) on this board, null when they have none. */
  you: BoardRow | null;
  players: number;
}

export interface DailyInfo {
  date: string;
  seed: number;
  closesAt: number | string;
}

export interface SeasonInfo {
  number: number;
  rulesHash: string;
  startedAt: number;
  closesAt: number | null;
}

export const TIMEOUT_MS = { read: 10_000, submit: 30_000 } as const;
/** The server's wire limit for a gzipped body (spec §8.1). */
export const MAX_BODY_GZ_BYTES = 65_536;
export const DEFAULT_POLL_MS = 3_000;
/** Give up polling after this long; the run stays queued on the server and can be looked up later. */
export const POLL_GIVE_UP_MS = 10 * 60_000;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

async function request(method: 'GET' | 'POST', path: string, init: { body?: Blob; headers?: Record<string, string> }, timeoutMs: number): Promise<unknown> {
  const base = leaderboardBaseUrl();
  if (base === null) throw new ApiError('not_configured', NOT_CONFIGURED);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { method, headers: init.headers, body: init.body, signal: ctl.signal });
  } catch (e) {
    if (ctl.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) {
      throw new ApiError('timeout', 'The leaderboard did not answer in time.');
    }
    throw new ApiError('offline', 'Could not reach the leaderboard. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = isRecord(json) && isRecord(json['error']) ? json['error'] : null;
    const retry = Number(res.headers.get('Retry-After'));
    throw new ApiError('http', typeof err?.['message'] === 'string' ? err['message'] : `The leaderboard answered ${String(res.status)}.`, {
      status: res.status,
      code: typeof err?.['code'] === 'string' ? err['code'] : undefined,
      retryAfter: Number.isFinite(retry) && retry > 0 ? retry : null,
    });
  }
  if (json === null) throw new ApiError('bad_response', 'The leaderboard sent an unreadable answer.');
  return json;
}

/** gzip a string with CompressionStream. */
export async function gzipText(text: string): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof CompressionStream === 'undefined') {
    throw new ApiError('unsupported', 'This browser cannot compress the run (CompressionStream). Update your browser to submit.');
  }
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  const done = writer.write(new TextEncoder().encode(text)).then(() => writer.close());
  const reader = cs.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const r = await reader.read();
    if (r.done) break;
    chunks.push(r.value);
    total += r.value.length;
  }
  await done;
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const enc = encodeURIComponent;

function asRun(v: unknown): RunInfo {
  if (!isRecord(v) || typeof v['id'] !== 'string' || typeof v['status'] !== 'string') throw new ApiError('bad_response', 'The leaderboard sent an unexpected run.');
  return v as unknown as RunInfo;
}

export interface SubmitInput {
  playerSecret: string;
  name: string;
  claim: ScoreClaim;
  log: ReplayLog;
}

/** POST /runs: the gzipped JSON body of spec §8.1. 202 (queued) and 200 (`duplicate`) both resolve. */
export async function submitRun(input: SubmitInput): Promise<SubmitAccepted> {
  const gz = await gzipText(JSON.stringify({ schema: 1, playerSecret: input.playerSecret, name: input.name, claim: input.claim, log: input.log }));
  if (gz.length > MAX_BODY_GZ_BYTES) {
    throw new ApiError('too_large', `This run is too large to submit (${String(gz.length)} bytes compressed, the limit is ${String(MAX_BODY_GZ_BYTES)}).`);
  }
  const v = await request('POST', '/runs', { body: new Blob([gz]), headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' } }, TIMEOUT_MS.submit);
  if (!isRecord(v) || typeof v['id'] !== 'string' || typeof v['status'] !== 'string') throw new ApiError('bad_response', 'The leaderboard sent an unexpected answer.');
  return v as unknown as SubmitAccepted;
}

/** GET /runs/:id. */
export async function getRun(id: string): Promise<RunInfo> {
  return asRun(await request('GET', `/runs/${enc(id)}`, {}, TIMEOUT_MS.read));
}

export interface BoardQuery {
  board: BoardKind;
  difficulty: RankedDifficulty;
  season?: number | null;
  period?: string | null;
  player?: string | null;
}

/** GET /boards/:board. */
export async function getBoard(q: BoardQuery): Promise<BoardResponse> {
  const params = new URLSearchParams({ difficulty: q.difficulty });
  if (q.season !== undefined && q.season !== null) params.set('season', String(q.season));
  if (q.period) params.set('period', q.period);
  if (q.player) params.set('player', q.player);
  const v = await request('GET', `/boards/${q.board}?${params.toString()}`, {}, TIMEOUT_MS.read);
  if (!isRecord(v) || !Array.isArray(v['rows'])) throw new ApiError('bad_response', 'The leaderboard sent an unexpected board.');
  return { ...(v as unknown as BoardResponse), you: isRecord(v['you']) ? (v['you'] as unknown as BoardRow) : null };
}

/** GET /daily. */
export async function getDaily(): Promise<DailyInfo> {
  const v = await request('GET', '/daily', {}, TIMEOUT_MS.read);
  if (!isRecord(v) || typeof v['seed'] !== 'number' || typeof v['date'] !== 'string') throw new ApiError('bad_response', 'The leaderboard sent an unexpected daily seed.');
  return v as unknown as DailyInfo;
}

/** GET /seasons. */
export async function getSeasons(): Promise<SeasonInfo[]> {
  const v = await request('GET', '/seasons', {}, TIMEOUT_MS.read);
  if (!Array.isArray(v)) throw new ApiError('bad_response', 'The leaderboard sent an unexpected season list.');
  return v as SeasonInfo[];
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Polls GET /runs/:id every `pollAfterMs` until the status is final (verified or rejected). `onUpdate` sees every
 * answer. A transient read failure is retried a few times before it is thrown. Aborts via `signal`.
 */
export async function pollRun(
  id: string,
  opts: { pollAfterMs?: number; onUpdate?: (r: RunInfo) => void; signal?: AbortSignal; giveUpMs?: number } = {},
): Promise<RunInfo> {
  const every = Math.max(opts.pollAfterMs ?? DEFAULT_POLL_MS, 0);
  const started = Date.now();
  let failures = 0;
  for (;;) {
    if (opts.signal?.aborted) throw new ApiError('offline', 'Stopped waiting for the leaderboard.');
    try {
      const run = await getRun(id);
      failures = 0;
      opts.onUpdate?.(run);
      if (run.status === 'verified' || run.status === 'rejected') return run;
    } catch (e) {
      if (!(e instanceof ApiError) || !e.retryable || ++failures > 3) throw e;
    }
    if (Date.now() - started > (opts.giveUpMs ?? POLL_GIVE_UP_MS)) throw new ApiError('timeout', 'Verification is taking long. Your run is queued; check the leaderboard later.');
    await sleep(every);
  }
}

const REJECT_TEXT: Record<string, string> = {
  score_mismatch: 'The server replayed your run and got a different score, so it was not accepted.',
  internal: 'The server could not verify this run. You can try submitting it again.',
  replay_version: 'This run was recorded with a different game version.',
  replay_opts: 'The run options do not match the log.',
  replay_ineligible: 'This run does not meet the ranked rules.',
  replay_order: 'The action log is out of order.',
  replay_action: 'An action in the log was not valid when replayed.',
  replay_trailing: 'The log has actions after the run ended.',
  replay_malformed: 'The action log is malformed.',
  replay_runaway: 'The replay did not finish.',
};

const ERROR_TEXT: Record<string, string> = {
  bad_name: 'The server did not accept that display name. Pick another.',
  ineligible: 'This run does not meet the ranked rules.',
  unknown_version: 'This run was played on a ruleset the leaderboard does not know.',
  season_closed: 'The season this run belongs to has closed.',
  duplicate_log: 'This exact run was already submitted by another player.',
  player_mismatch: 'This run was started under a different leaderboard identity. Import that identity (Settings, Leaderboard) to submit it.',
  too_large: 'This run is too large to submit.',
  rate_limited: 'Too many submissions. Wait a moment and try again.',
  queue_full: 'The verification queue is full. Try again in a minute.',
  origin_forbidden: 'This site is not allowed to use the leaderboard.',
};

/** A readable sentence for a `rejected` run's reject code. */
export function rejectText(code: string | null): string {
  if (code === null) return 'The run was rejected.';
  return REJECT_TEXT[code] ?? `The run was rejected (${code}).`;
}

/** A readable sentence for any API failure. */
export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Something went wrong talking to the leaderboard.';
  if (e.kind === 'http' && e.code !== null && ERROR_TEXT[e.code] !== undefined) {
    const wait = e.retryAfter !== null ? ` (retry in ${String(e.retryAfter)}s)` : '';
    return `${ERROR_TEXT[e.code] ?? e.message}${wait}`;
  }
  return e.message;
}
