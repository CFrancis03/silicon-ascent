// Shape validation of POST /runs bodies (§8.1). Untrusted input: no sim types are assumed here;
// verify.ts re-checks the log with the sim's own `isReplayLog` before replaying.
import { CONFIG } from './config';
import { REPLAY_RULES } from './verify';

export interface SubmittedOpts {
  seed: number;
  difficulty: string;
  ranked?: boolean;
  founderRole?: string;
  founderName?: string;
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

export type ShapeResult =
  | { ok: true; value: Submission }
  | { ok: false; status: 400 | 413; code: 'bad_shape' | 'too_large'; message: string };

const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;
const RULES_HASH_RE = /^[0-9a-f]{16}$/;
const OUTCOME_RE = /^(victory|defeat):[A-Za-z]{1,40}$/;
const OPTS_KEYS = new Set(['seed', 'difficulty', 'ranked', 'founderRole', 'founderName', 'scenarioId', 'loadout']);

class ShapeError extends Error {}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function need(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new ShapeError(msg);
}

function exactKeys(o: Record<string, unknown>, keys: string[], where: string): void {
  for (const k of Object.keys(o)) need(keys.includes(k), `${where}: unexpected key ${k}`);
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
  for (const k of Object.keys(v)) need(OPTS_KEYS.has(k), `log.opts: unexpected key ${k}`);
  need(isInt(v.seed), 'log.opts.seed: integer');
  shortString(v.difficulty, 'log.opts.difficulty');
  if ('ranked' in v) need(typeof v.ranked === 'boolean', 'log.opts.ranked: boolean');
  if ('founderRole' in v) shortString(v.founderRole, 'log.opts.founderRole');
  if ('founderName' in v) shortString(v.founderName, 'log.opts.founderName', REPLAY_RULES.maxFounderNameLength);
  if ('scenarioId' in v) boundedJson(v.scenarioId, 'log.opts.scenarioId', 2);
  if ('loadout' in v) boundedJson(v.loadout, 'log.opts.loadout', 2);
  return v as unknown as SubmittedOpts;
}

function checkCursor(v: unknown): void {
  need(isObj(v), 'log.cursor: object');
  exactKeys(v, ['tick', 'type', 'emp', 'sal'], 'log.cursor');
  for (const k of ['tick', 'type', 'emp', 'sal']) need(isInt(v[k]), `log.cursor.${k}: integer`);
}

export function validateSubmission(body: unknown): ShapeResult {
  try {
    need(isObj(body), 'body: object');
    exactKeys(body, ['schema', 'playerSecret', 'name', 'claim', 'log'], 'body');
    need(body.schema === CONFIG.requestSchema, `schema must be ${CONFIG.requestSchema}`);
    need(typeof body.playerSecret === 'string' && SECRET_RE.test(body.playerSecret), 'playerSecret: 43 base64url chars');
    shortString(body.name, 'name');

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
    shortString(log.gameVersion, 'log.gameVersion');
    need(typeof log.rulesHash === 'string' && RULES_HASH_RE.test(log.rulesHash), 'log.rulesHash: 16 hex chars');
    checkOpts(log.opts);
    checkCursor(log.cursor);
    need(isInt(log.count) && log.count >= 0, 'log.count: non-negative integer');
    if (log.count > REPLAY_RULES.maxActions) {
      return { ok: false, status: 413, code: 'too_large', message: `more than ${REPLAY_RULES.maxActions} actions` };
    }
    // The stream is bounded by the body limit; its content is validated by the replay itself.
    need(typeof log.actions === 'string', 'log.actions: encoded action string');
    return { ok: true, value: body as unknown as Submission };
  } catch (e) {
    if (e instanceof ShapeError) return { ok: false, status: 400, code: 'bad_shape', message: e.message };
    throw e;
  }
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
  return null;
}
