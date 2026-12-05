// Shape validation of POST /runs bodies (§8.1). Untrusted input: no sim types are assumed here;
// verify.ts re-checks the log with the sim's own `isReplayLog` before replaying.
import { CONFIG } from './config';
import { PLAYER_ID_RE, PLAYER_SECRET_RE } from './identity';
import { REPLAY_RULES } from './verify';

export interface SubmittedOpts {
  seed: number;
  difficulty: string;
  ranked?: boolean;
  founderRole?: string;
  founderName?: string;
  /** The player id the ranked run is bound to (§7); must equal the id derived from `playerSecret`. */
  playerId?: string;
  scenarioId?: unknown;
  loadout?: unknown;
}

export interface SubmittedLog {
  version: number;
  gameVersion: string;
  rulesHash: string;
  opts: SubmittedOpts;
  /** Number of actions in the encoded stream (the replay checks it against the stream). */
  count: number;
  cursor: { tick: number; type: number; emp: number; sal: number };
  /** The sim's compact encoded action stream (src/sim/replay/codec.ts). */
  actions: string;
}

export interface Claim {
  total: number;
  /** `victory:<path>` or `defeat:<reason>`. */
  outcome: string;
  endTick: number;
}

export interface Submission {
  schema: 1;
  playerSecret: string;
  name: string;
  claim: Claim;
  log: SubmittedLog;
}

/**
 * What the queue carries and the consumer verifies (§8.2): the claim and the log only. The player secret and the
 * name stay out of the queue; the message carries the derived player id instead.
 */
export interface Job {
  claim: Claim;
  log: SubmittedLog;
}

export type ShapeResult =
  | { ok: true; value: Submission }
  | { ok: false; status: 400 | 413; code: 'bad_shape' | 'too_large'; message: string };

/** `log.gameVersion` is informational (seasons key on the rules hash) but stored, so it is kept to a version-ish shape. */
const GAME_VERSION_RE = /^[0-9A-Za-z.+-]{1,32}$/;
/** Attacker-supplied key names are cut to this length in error messages. */
const MAX_KEY_IN_MESSAGE = 64;
const RULES_HASH_RE = /^[0-9a-f]{16}$/;
const OUTCOME_RE = /^(victory|defeat):[A-Za-z]{1,40}$/;
const OPTS_KEYS = new Set(['seed', 'difficulty', 'ranked', 'founderRole', 'founderName', 'playerId', 'scenarioId', 'loadout']);

class ShapeError extends Error {}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function need(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new ShapeError(msg);
}

/** An untrusted key name, safe to echo in an error message (truncated, JSON-quoted). */
export function keyForMessage(k: string): string {
  return JSON.stringify(k.length > MAX_KEY_IN_MESSAGE ? `${k.slice(0, MAX_KEY_IN_MESSAGE)}…` : k);
}

function exactKeys(o: Record<string, unknown>, keys: string[], where: string): void {
  for (const k of Object.keys(o)) need(keys.includes(k), `${where}: unexpected key ${keyForMessage(k)}`);
  for (const k of keys) need(k in o, `${where}: missing ${k}`);
}

function shortString(v: unknown, where: string, max: number = CONFIG.maxStringLength): string {
  need(typeof v === 'string' && v.length <= max, `${where}: string of at most ${max} chars`);
  return v;
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v);
}

/** Generic bounds for arbitrary nested JSON (action payloads, loadouts). */
function boundedJson(v: unknown, where: string, depth: number): void {
  need(depth <= CONFIG.maxDepth, `${where}: nested too deeply`);
  if (typeof v === 'string') {
    shortString(v, where);
  } else if (Array.isArray(v)) {
    need(v.length <= CONFIG.maxArrayLength, `${where}: array longer than ${CONFIG.maxArrayLength}`);
    v.forEach((x, i) => boundedJson(x, `${where}[${i}]`, depth + 1));
  } else if (isObj(v)) {
    const keys = Object.keys(v);
    need(keys.length <= CONFIG.maxArrayLength, `${where}: too many keys`);
    for (const k of keys) {
      need(k.length <= CONFIG.maxStringLength, `${where}: key too long`);
      boundedJson(v[k], `${where}.${k}`, depth + 1);
    }
  }
  // numbers, booleans and null are fine (JSON.parse never yields NaN/Infinity)
}

function checkOpts(v: unknown): SubmittedOpts {
  need(isObj(v), 'log.opts: object');
  for (const k of Object.keys(v)) need(OPTS_KEYS.has(k), `log.opts: unexpected key ${keyForMessage(k)}`);
  need(isInt(v.seed), 'log.opts.seed: integer');
  shortString(v.difficulty, 'log.opts.difficulty');
  if ('ranked' in v) need(typeof v.ranked === 'boolean', 'log.opts.ranked: boolean');
  if ('founderRole' in v) shortString(v.founderRole, 'log.opts.founderRole');
  if ('founderName' in v) shortString(v.founderName, 'log.opts.founderName', REPLAY_RULES.maxFounderNameLength);
  if ('playerId' in v) need(typeof v.playerId === 'string' && PLAYER_ID_RE.test(v.playerId), 'log.opts.playerId: 22 base64url chars');
  if ('scenarioId' in v) boundedJson(v.scenarioId, 'log.opts.scenarioId', 2);
  if ('loadout' in v) boundedJson(v.loadout, 'log.opts.loadout', 2);
  return v as unknown as SubmittedOpts;
}

function checkCursor(v: unknown): void {
  need(isObj(v), 'log.cursor: object');
  exactKeys(v, ['tick', 'type', 'emp', 'sal'], 'log.cursor');
  for (const k of ['tick', 'type', 'emp', 'sal']) need(isInt(v[k]), `log.cursor.${k}: integer`);
}

type Checked<T> = { ok: true; value: T } | { ok: false; status: 400 | 413; code: 'bad_shape' | 'too_large'; message: string };

function shaped<T>(fn: () => Checked<T>): Checked<T> {
  try {
    return fn();
  } catch (e) {
    if (e instanceof ShapeError) return { ok: false, status: 400, code: 'bad_shape', message: e.message };
    throw e;
  }
}

/** `claim` and `log` (shared by POST /runs and the queue consumer). Throws ShapeError; returns a 413 result. */
function checkClaimAndLog(body: Record<string, unknown>): Checked<Job> {
  const claim = body.claim;
  need(isObj(claim), 'claim: object');
  exactKeys(claim, ['total', 'outcome', 'endTick'], 'claim');
  need(isInt(claim.total), 'claim.total: integer');
  need(typeof claim.outcome === 'string' && OUTCOME_RE.test(claim.outcome), 'claim.outcome: victory:<path> or defeat:<reason>');
  need(isInt(claim.endTick) && claim.endTick >= 0, 'claim.endTick: non-negative integer');

  const log = body.log;
  need(isObj(log), 'log: object');
  exactKeys(log, ['version', 'gameVersion', 'rulesHash', 'opts', 'count', 'cursor', 'actions'], 'log');
  need(isInt(log.version), 'log.version: integer');
  need(typeof log.gameVersion === 'string' && GAME_VERSION_RE.test(log.gameVersion), 'log.gameVersion: 1-32 chars of [0-9A-Za-z.+-]');
  need(typeof log.rulesHash === 'string' && RULES_HASH_RE.test(log.rulesHash), 'log.rulesHash: 16 hex chars');
  checkOpts(log.opts);
  checkCursor(log.cursor);
  need(isInt(log.count) && log.count >= 0, 'log.count: non-negative integer');
  if (log.count > REPLAY_RULES.maxActions) {
    return { ok: false, status: 413, code: 'too_large', message: `more than ${REPLAY_RULES.maxActions} actions` };
  }
  // The stream is bounded by the body limit; its content is validated by the replay itself.
  need(typeof log.actions === 'string', 'log.actions: encoded action string');
  return { ok: true, value: { claim: claim as unknown as Claim, log: log as unknown as SubmittedLog } };
}

export function validateSubmission(body: unknown): ShapeResult {
  return shaped(() => {
    need(isObj(body), 'body: object');
    exactKeys(body, ['schema', 'playerSecret', 'name', 'claim', 'log'], 'body');
    need(body.schema === CONFIG.requestSchema, `schema must be ${CONFIG.requestSchema}`);
    need(typeof body.playerSecret === 'string' && PLAYER_SECRET_RE.test(body.playerSecret), 'playerSecret: 43 base64url chars');
    shortString(body.name, 'name');
    const r = checkClaimAndLog(body);
    return r.ok ? { ok: true, value: body as unknown as Submission } : r;
  });
}

/** The consumer's job body `{ claim, log }` (exact keys). */
export function validateJob(body: unknown): Checked<Job> {
  return shaped(() => {
    need(isObj(body), 'job: object');
    exactKeys(body, ['claim', 'log'], 'job');
    return checkClaimAndLog(body);
  });
}

export function isRankedDifficulty(d: string): boolean {
  return REPLAY_RULES.rankedDifficulties.includes(d);
}

/** §8.1 step 4: ranked eligibility from the request shape alone. Returns a reason, or null if eligible. */
export function eligibilityProblem(opts: SubmittedOpts): string | null {
  if (opts.ranked !== true) return 'opts.ranked must be true';
  if (!isRankedDifficulty(opts.difficulty)) return `difficulty must be one of ${REPLAY_RULES.rankedDifficulties.join(', ')}`;
  if ('scenarioId' in opts) return 'ranked runs use the default scenario (omit scenarioId)';
  if ('loadout' in opts) return 'ranked runs use neutral meta (omit loadout)';
  if (opts.seed < 1 || opts.seed > REPLAY_RULES.rankedSeedMax) return `seed must be in [1, ${REPLAY_RULES.rankedSeedMax}]`;
  if (opts.playerId === undefined) return 'ranked runs are bound to a player id (opts.playerId)';
  return null;
}
