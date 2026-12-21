// Compact action stream for replay logs (docs/specs/leaderboard.md §3.5, log version 2).
//
// Why: the plain `[tick, action][]` form of a full bot run is ~2.7 MB of JSON (≈50k actions, mostly salary
// reviews); the budget is 200 KB JSON / 50 KB gzipped. So actions are packed into one JSON-safe text stream:
//
// - Numbers are varints of base64url characters: each character carries 5 data bits plus a "more" bit, so
//   0..31 take one character. Strings are written raw after their length.
// - Every action starts with a header: 0 = "same type, same tick as the previous action"; otherwise
//   1 + 2 × typeCode + (tick changed ? 1 : 0), followed by the zigzag tick delta when it changed.
// - Fields are coded per action type (SCHEMA) and **relative to the state the action is applied to**: an
//   employee is its roster index (as a delta from the previous one referenced), a product, candidate or rival
//   its list index, content ids their index in the game data, a salary its ratio to the market salary, and a
//   new version's design only the fields that differ from the product it replaces. Ids that are not found are
//   written raw. Decoding therefore needs the same pre-action state, which a replay always has.
// - The encoder checks every action by decoding it back; anything that does not round-trip exactly (unusual
//   shapes, extra keys) is stored as raw JSON (`RAW_CODE`). So the stream is lossless for any action.
//
// The action applied in live play is the decoded one, so live play and replay apply identical objects.
import * as selectorsModule from '../selectors';
import { canonicalEqual, jsonCopy } from './rules';
import * as staffIndexModule from '../staffIndex';
import { BUSINESS_MODELS, CHANNELS, DEV_MODES, DISCIPLINES, DRIVE_KINDS, ROLES, ROUND_IDS, VICTORY_PATHS } from '../types';
import type { Action, ActionOf, ActionType, Assignment, Discipline, GameState, ProductDesign, ReplayCursor, TickContext } from '../types';

const { marketSalaryFor } = selectorsModule;
const { staffIndexOf } = staffIndexModule;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Data bits per character; the next bit marks "more characters follow". */
const DIGIT_BITS = 5;
const DIGIT_BASE = 1 << DIGIT_BITS;
const CHAR_VALUE: number[] = (() => {
  const t: number[] = [];
  for (let i = 0; i < ALPHABET.length; i++) t[ALPHABET.charCodeAt(i)] = i;
  return t;
})();
/** Integers up to this magnitude are coded as varints; others (and fractions) as raw JSON text. */
const MAX_VARINT_INT = 2 ** 44;

/**
 * Type codes, most frequent first (codes 0..14 fit a one-character header). Must list every action type exactly
 * once (checked by a test); appending is fine, reordering changes the format (bump BALANCE.replay.logVersion).
 */
export const ACTION_CODE_ORDER: readonly ActionType[] = [
  'setSalary',
  'assign',
  'setMarketing',
  'hire',
  'resolveEvent',
  'releaseUpdate',
  'setCrunch',
  'queueResearch',
  'newVersion',
  'setPrice',
  'fire',
  'respondToOffer',
  'setDebtPaydown',
  'designProduct',
  'assignMany',
  'retireProduct',
  'buyStartup',
  'moveOffice',
  'requestTermSheet',
  'acceptTermSheet',
  'declineTermSheet',
  'ipo',
  'takeLoan',
  'repayLoan',
  'buyback',
  'acquireRival',
  'endIntegration',
  'solicitBuyout',
  'acceptBuyout',
  'setCompanyName',
  'setRentedCompute',
  'buyCompute',
  'dequeueResearch',
  'editDesign',
  'setDevMode',
  'portProduct',
  'poachFromRival',
  'noop',
  'setContract',
  'buyStake',
  'sellStake',
  'claimMilestone',
  'setStaffPolicy',
  'retire',
  'setInvestorRelations',
  'setContractResearch',
  'startRecruitingDrive',
  'fundMoonshot',
  'setMilk',
  'remaster',
];

/** Type code of a raw-JSON action (one past the last schema type). */
export const RAW_CODE = ACTION_CODE_ORDER.length;
const TYPE_CODE: ReadonlyMap<string, number> = new Map(ACTION_CODE_ORDER.map((t, i) => [t, i]));

/** Thrown while decoding a malformed stream. */
export class CodecError extends Error {}
/** Thrown by a field encoder when the value does not fit its schema (the action is then stored raw). */
class Mismatch extends Error {}

export const INITIAL_CURSOR: ReplayCursor = { tick: 0, type: -1, emp: 0, sal: 0 };

// --- primitives -------------------------------------------------------------------------------------------------

const zigzag = (n: number): number => (n >= 0 ? 2 * n : -2 * n - 1);
const unzigzag = (z: number): number => (z % 2 === 0 ? z / 2 : -(z + 1) / 2);

class Writer {
  private readonly parts: string[] = [];
  uint(n: number): void {
    let v = n;
    while (v >= DIGIT_BASE) {
      this.parts.push(ALPHABET[(v % DIGIT_BASE) + DIGIT_BASE] as string);
      v = Math.floor(v / DIGIT_BASE);
    }
    this.parts.push(ALPHABET[v] as string);
  }
  int(n: number): void {
    this.uint(zigzag(n));
  }
  str(s: string): void {
    this.uint(s.length);
    this.parts.push(s);
  }
  text(): string {
    return this.parts.join('');
  }
}

export class Reader {
  pos = 0;
  constructor(readonly src: string) {}
  get done(): boolean {
    return this.pos >= this.src.length;
  }
  uint(): number {
    let n = 0;
    let scale = 1;
    for (;;) {
      if (this.pos >= this.src.length) throw new CodecError('Unexpected end of the action stream.');
      const v = CHAR_VALUE[this.src.charCodeAt(this.pos++)];
      if (v === undefined) throw new CodecError(`Bad character in the action stream at ${this.pos - 1}.`);
      n += (v % DIGIT_BASE) * scale;
      if (v < DIGIT_BASE) return n;
      scale *= DIGIT_BASE;
      if (scale > MAX_VARINT_INT * DIGIT_BASE * DIGIT_BASE) throw new CodecError('Varint too long.');
    }
  }
  int(): number {
    return unzigzag(this.uint());
  }
  str(): string {
    const len = this.uint();
    if (this.pos + len > this.src.length) throw new CodecError('String runs past the end of the action stream.');
    const s = this.src.slice(this.pos, this.pos + len);
    this.pos += len;
    return s;
  }
}

// --- field kinds ------------------------------------------------------------------------------------------------

interface Env {
  state: GameState;
  ctx: Pick<TickContext, 'data' | 'balance' | 'diff'>;
  cursor: ReplayCursor;
  /** The action decoded so far (fields are coded in schema order; `salary` reads `employeeId`). */
  partial: Record<string, unknown>;
}

interface Kind {
  enc(w: Writer, v: unknown, env: Env): void;
  dec(r: Reader, env: Env): unknown;
}

function fail(): never {
  throw new Mismatch();
}

/** Tag of a value written as raw text (odd), vs an index or integer (even). */
const RAW_TAG = 1;
const TAG_STRIDE = 2;
/** References (list indexes, roster deltas): 0 = the id follows raw, else index (or zigzag delta) + 1. */
const REF_RAW = 0;

const num: Kind = {
  enc(w, v) {
    if (typeof v !== 'number') fail();
    if (Number.isInteger(v) && Math.abs(v) <= MAX_VARINT_INT) w.uint(zigzag(v) * TAG_STRIDE);
    else {
      w.uint(RAW_TAG);
      w.str(JSON.stringify(v));
    }
  },
  dec(r) {
    const t = r.uint();
    if (t % TAG_STRIDE === 0) return unzigzag(t / TAG_STRIDE);
    if (t !== RAW_TAG) throw new CodecError('Bad number tag.');
    return parseJson(r.str());
  },
};

const bool: Kind = {
  enc(w, v) {
    if (typeof v !== 'boolean') fail();
    w.uint(v ? 1 : 0);
  },
  dec(r) {
    return r.uint() === 1;
  },
};

const str: Kind = {
  enc(w, v) {
    if (typeof v !== 'string') fail();
    w.str(v);
  },
  dec(r) {
    return r.str();
  },
};

const json: Kind = {
  enc(w, v) {
    if (v === undefined) fail();
    w.str(JSON.stringify(v));
  },
  dec(r) {
    return parseJson(r.str());
  },
};

/** Keys that could pollute prototypes when a decoded object is spread or merged (leaderboard.md §8.1, §10). */
const FORBIDDEN_JSON_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

/** Untrusted JSON from the stream: parse errors and prototype keys (at any depth) are CodecErrors. */
function parseJson(text: string): unknown {
  let forbidden = false;
  let value: unknown;
  try {
    value = JSON.parse(text, (key: string, v: unknown) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) forbidden = true;
      return v;
    }) as unknown;
  } catch {
    throw new CodecError('Bad JSON in the action stream.');
  }
  if (forbidden) throw new CodecError('Forbidden key in a raw action.');
  return value;
}

/** An id coded as its index in a list + 1, or raw (REF_RAW). */
function indexRef(list: (env: Env) => readonly { id: string }[]): Kind {
  return {
    enc(w, v, env) {
      if (typeof v !== 'string') fail();
      const i = list(env).findIndex((x) => x.id === v);
      if (i < 0) {
        w.uint(REF_RAW);
        w.str(v);
      } else w.uint(i + 1);
    },
    dec(r, env) {
      const t = r.uint();
      if (t === REF_RAW) return r.str();
      const item = list(env)[t - 1];
      if (!item) throw new CodecError('Reference out of range.');
      return item.id;
    },
  };
}

/** An id coded as its index in a fixed game-data list (memoized id → index per list). */
const DATA_INDEX = new WeakMap<object, Map<string, number>>();
function dataRef(list: (env: Env) => readonly { id: string }[]): Kind {
  const indexOf = (items: readonly { id: string }[]): Map<string, number> => {
    let m = DATA_INDEX.get(items);
    if (!m) DATA_INDEX.set(items, (m = new Map(items.map((x, i) => [x.id, i]))));
    return m;
  };
  return {
    enc(w, v, env) {
      if (typeof v !== 'string') fail();
      const i = indexOf(list(env)).get(v);
      if (i === undefined) {
        w.uint(REF_RAW);
        w.str(v);
      } else w.uint(i + 1);
    },
    dec(r, env) {
      const t = r.uint();
      if (t === REF_RAW) return r.str();
      const item = list(env)[t - 1];
      if (!item) throw new CodecError('Content reference out of range.');
      return item.id;
    },
  };
}

/** One of a fixed list of strings, by index (raw when not in the list). */
const ENUM_LISTS = new Map<readonly string[], readonly { id: string }[]>();
function enumRef(values: readonly string[]): Kind {
  let items = ENUM_LISTS.get(values);
  if (!items) ENUM_LISTS.set(values, (items = values.map((id) => ({ id }))));
  const fixed = items;
  return dataRef(() => fixed);
}

/** An employee: zigzag delta of the roster index from the previous employee referenced, + 1; or raw (REF_RAW). */
const emp: Kind = {
  enc(w, v, env) {
    if (typeof v !== 'string') fail();
    const i = staffIndexOf(env.state.company.staff, v);
    if (i < 0) {
      w.uint(REF_RAW);
      w.str(v);
      return;
    }
    w.uint(zigzag(i - env.cursor.emp) + 1);
    env.cursor.emp = i;
  },
  dec(r, env) {
    const t = r.uint();
    if (t === REF_RAW) return r.str();
    const i = env.cursor.emp + unzigzag(t - 1);
    const e = env.state.company.staff[i];
    if (!e) throw new CodecError('Employee reference out of range.');
    env.cursor.emp = i;
    return e.id;
  },
};

const emps: Kind = {
  enc(w, v, env) {
    if (!Array.isArray(v)) fail();
    w.uint(v.length);
    for (const x of v) emp.enc(w, x, env);
  },
  dec(r, env) {
    const n = r.uint();
    if (n > r.src.length) throw new CodecError('List too long.');
    const out: unknown[] = [];
    for (let i = 0; i < n; i++) out.push(emp.dec(r, env));
    return out;
  },
};

const cand = indexRef((env) => env.state.company.candidates);
const prod = indexRef((env) => env.state.products);
const rival = indexRef((env) => env.state.rivals);
const node = dataRef((env) => env.ctx.data.techTree);
const category = dataRef((env) => env.ctx.data.categories);
const component = dataRef((env) => env.ctx.data.components);
const segment = dataRef((env) => env.ctx.data.segments);
const discipline = enumRef(DISCIPLINES);
const role = enumRef(ROLES);
const driveKind = enumRef(DRIVE_KINDS);
const round = enumRef(ROUND_IDS);
const devMode = enumRef(DEV_MODES);
const channel = enumRef(CHANNELS);
const businessModel = enumRef(BUSINESS_MODELS);
const victoryPath = enumRef(VICTORY_PATHS);

/** Absent (0), null (1) or a value (2, then the value). */
function opt(kind: Kind): Kind {
  return {
    enc(w, v, env) {
      if (v === undefined) w.uint(0);
      else if (v === null) w.uint(1);
      else {
        w.uint(2);
        kind.enc(w, v, env);
      }
    },
    dec(r, env) {
      const t = r.uint();
      if (t === 0) return undefined;
      if (t === 1) return null;
      if (t !== 2) throw new CodecError('Bad optional tag.');
      return kind.dec(r, env);
    },
  };
}

const ASSIGN_COMPANY = 0;
const ASSIGN_RESEARCH = 1;
const ASSIGN_PRODUCT = 2;
const assign: Kind = {
  enc(w, v, env) {
    if (typeof v !== 'object' || v === null) fail();
    const a = v as Assignment;
    if (a.kind === 'company') w.uint(ASSIGN_COMPANY);
    else if (a.kind === 'research') {
      w.uint(ASSIGN_RESEARCH);
      discipline.enc(w, a.discipline, env);
    } else if (a.kind === 'product') {
      w.uint(ASSIGN_PRODUCT);
      prod.enc(w, a.productId, env);
    } else fail();
  },
  dec(r, env): Assignment {
    const t = r.uint();
    if (t === ASSIGN_COMPANY) return { kind: 'company' };
    if (t === ASSIGN_RESEARCH) return { kind: 'research', discipline: discipline.dec(r, env) as Discipline };
    if (t === ASSIGN_PRODUCT) return { kind: 'product', productId: prod.dec(r, env) as string };
    throw new CodecError('Bad assignment tag.');
  },
};

/** Residual codes of a predicted salary: exact, one above, one below; RAW_SALARY = explicit number follows. */
const SALARY_RESIDUALS = [0, 1, -1] as const;
const SALARY_CODE_STRIDE = SALARY_RESIDUALS.length + 1;
const RAW_SALARY = SALARY_RESIDUALS.length;

/** setSalary's salary: zigzag(ratio step − previous) × 4 + residual code (see SALARY_RESIDUALS), or raw. */
const salary: Kind = {
  enc(w, v, env) {
    if (typeof v !== 'number') fail();
    const pred = salaryPrediction(env);
    if (pred !== null && Number.isInteger(v)) {
      const steps = env.ctx.balance.replay.salaryRatioSteps;
      const ratio = Math.round((v / pred.market) * steps);
      const res = SALARY_RESIDUALS.indexOf((v - Math.ceil((ratio / steps) * pred.market)) as (typeof SALARY_RESIDUALS)[number]);
      if (res >= 0 && Number.isSafeInteger(ratio)) {
        w.uint(zigzag(ratio - env.cursor.sal) * SALARY_CODE_STRIDE + res);
        env.cursor.sal = ratio;
        return;
      }
    }
    w.uint(RAW_SALARY);
    num.enc(w, v, env);
  },
  dec(r, env) {
    const t = r.uint();
    if (t === RAW_SALARY) return num.dec(r, env);
    const res = SALARY_RESIDUALS[t % SALARY_CODE_STRIDE];
    const pred = salaryPrediction(env);
    if (res === undefined || pred === null) throw new CodecError('Bad salary code.');
    const ratio = env.cursor.sal + unzigzag(Math.floor(t / SALARY_CODE_STRIDE));
    env.cursor.sal = ratio;
    return Math.ceil((ratio / env.ctx.balance.replay.salaryRatioSteps) * pred.market) + res;
  },
};

function salaryPrediction(env: Env): { market: number } | null {
  const staff = env.state.company.staff;
  const e = staff[staffIndexOf(staff, env.partial.employeeId)];
  if (!e) return null;
  const market = marketSalaryFor(env.state, e, env.ctx.balance, env.ctx.diff);
  return Number.isFinite(market) && market > 0 ? { market } : null;
}

const componentList: Kind = {
  enc(w, v, env) {
    if (!Array.isArray(v)) fail();
    w.uint(v.length);
    for (const x of v) component.enc(w, x, env);
  },
  dec(r, env) {
    const n = r.uint();
    if (n > r.src.length) throw new CodecError('List too long.');
    const out: unknown[] = [];
    for (let i = 0; i < n; i++) out.push(component.dec(r, env));
    return out;
  },
};

const DESIGN_FIELDS: readonly (readonly [keyof ProductDesign, Kind])[] = [
  ['name', str],
  ['categoryId', category],
  ['componentIds', componentList],
  ['qualityTarget', num],
  ['price', num],
  ['businessModel', businessModel],
  ['targetSegmentId', segment],
  ['marketingBudget', num],
  ['platformId', opt(str)],
  ['devMode', devMode],
];
const DESIGN_KEYS = DESIGN_FIELDS.map(([k]) => k as string).sort().join(',');

/** The product a new version replaces: its design fields are the defaults (only differing fields are written). */
function designBase(env: Env): Record<string, unknown> | null {
  const id = env.partial.productId;
  if (typeof id !== 'string') return null;
  return (env.state.products.find((p) => p.id === id) as Record<string, unknown> | undefined) ?? null;
}

/** A full ProductDesign: bitmask of fields that differ from the base product (all, without one), then those. */
const design: Kind = {
  enc(w, v, env) {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) fail();
    const d = v as Record<string, unknown>;
    if (Object.keys(d).sort().join(',') !== DESIGN_KEYS) fail();
    const base = designBase(env);
    let mask = 0;
    DESIGN_FIELDS.forEach(([k], i) => {
      if (!base || !canonicalEqual(base[k], d[k])) mask += 2 ** i;
    });
    w.uint(mask);
    DESIGN_FIELDS.forEach(([k, kind], i) => {
      if (Math.floor(mask / 2 ** i) % 2 === 1) kind.enc(w, d[k] === undefined ? fail() : d[k], env);
    });
  },
  dec(r, env) {
    const mask = r.uint();
    const base = designBase(env);
    const out: Record<string, unknown> = {};
    DESIGN_FIELDS.forEach(([k, kind], i) => {
      if (Math.floor(mask / 2 ** i) % 2 === 1) out[k] = kind.dec(r, env);
      else if (base) out[k] = structuredCloneJson(base[k]);
      else throw new CodecError('Design field missing.');
    });
    return out;
  },
};

function structuredCloneJson(v: unknown): unknown {
  return v === undefined ? undefined : jsonCopy(v);
}

// --- per-type schema --------------------------------------------------------------------------------------------

type FieldsOf<K extends ActionType> = Exclude<keyof ActionOf<K>, 'type'>;
type Schema = { [K in ActionType]: readonly (readonly [FieldsOf<K>, Kind])[] };

/** Field order and coding of every action type (every key of the type must be listed, or it round-trips raw). */
const SCHEMA: Schema = {
  noop: [],
  setCompanyName: [['name', str]],
  hire: [['candidateId', cand], ['salary', num], ['assignment', opt(assign)]],
  fire: [['employeeId', emp]],
  setSalary: [['employeeId', emp], ['salary', salary]],
  setCrunch: [['employeeIds', opt(emps)], ['on', bool]],
  assign: [['employeeId', emp], ['assignment', assign]],
  assignMany: [['employeeIds', emps], ['assignment', assign]],
  setDebtPaydown: [['frac', num]],
  moveOffice: [['tier', num]],
  buyCompute: [['units', num]],
  setRentedCompute: [['units', num]],
  setContract: [['channel', channel], ['target', num]],
  queueResearch: [['nodeId', node], ['index', opt(num)]],
  dequeueResearch: [['nodeId', node]],
  designProduct: [['design', design], ['team', opt(emps)]],
  editDesign: [['productId', prod], ['design', json]],
  setDevMode: [['productId', prod], ['mode', devMode]],
  setPrice: [['productId', prod], ['price', num]],
  setMarketing: [['productId', prod], ['budget', num]],
  releaseUpdate: [['productId', prod]],
  newVersion: [['productId', prod], ['design', design], ['team', opt(emps)]],
  portProduct: [['productId', prod], ['platformId', str]],
  retireProduct: [['productId', prod]],
  poachFromRival: [['rivalId', rival], ['role', role]],
  respondToOffer: [['offerId', str], ['choiceIndex', num]],
  resolveEvent: [['choiceIndex', num]],
  requestTermSheet: [['roundId', round]],
  acceptTermSheet: [['amount', num]],
  declineTermSheet: [],
  ipo: [['floatFrac', num]],
  takeLoan: [['amount', num], ['termWeeks', num]],
  repayLoan: [['loanId', str], ['amount', num]],
  buyback: [['amount', num]],
  acquireRival: [['rivalId', rival], ['payment', str]],
  buyStartup: [['dealId', str]],
  endIntegration: [['integrationId', str]],
  solicitBuyout: [],
  acceptBuyout: [],
  buyStake: [['rivalId', rival], ['frac', num]],
  sellStake: [['rivalId', rival]],
  claimMilestone: [['path', victoryPath], ['era', num]],
  setStaffPolicy: [['payFloor', opt(num)], ['rehire', bool]],
  retire: [],
  setInvestorRelations: [['weekly', num]],
  setContractResearch: [['budget', num], ['discipline', discipline]],
  startRecruitingDrive: [['kind', driveKind]],
  fundMoonshot: [['nodeId', node], ['amount', num]],
  setMilk: [['productId', prod], ['on', bool]],
  remaster: [['productId', prod], ['componentIds', json]],
};

// --- actions ----------------------------------------------------------------------------------------------------

export interface Encoded {
  /** Text to append to the stream. */
  text: string;
  cursor: ReplayCursor;
  /** The action as a replay will decode it (apply this one, so live play and replay match exactly). */
  action: Action;
}

type CodecCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/**
 * Encodes `action` (plain JSON, already validated as action-like) as applied to `state` at `state.tick`,
 * continuing from `cursor`. Falls back to raw JSON when the schema form does not decode back to the same action.
 */
export function encodeAction(state: GameState, action: Action, cursor: ReplayCursor, ctx: CodecCtx): Encoded {
  const code = TYPE_CODE.get(action.type);
  if (code !== undefined) {
    try {
      const out = encodeWith(state, action, code, cursor, ctx);
      const back = decodeAction(new Reader(out.text), state, cursor, ctx);
      if (canonicalEqual(back.action, action) && back.cursor.tick === state.tick) return { ...out, action: back.action };
    } catch (e) {
      if (!(e instanceof Mismatch) && !(e instanceof CodecError)) throw e;
    }
  }
  const out = encodeWith(state, action, RAW_CODE, cursor, ctx);
  return { ...out, action: jsonCopy(action) };
}

function encodeWith(state: GameState, action: Action, code: number, cursor: ReplayCursor, ctx: CodecCtx): Omit<Encoded, 'action'> {
  const w = new Writer();
  const next: ReplayCursor = { ...cursor, tick: state.tick, type: code };
  const delta = state.tick - cursor.tick;
  if (code === cursor.type && delta === 0) w.uint(0);
  else {
    w.uint(1 + TAG_STRIDE * code + (delta === 0 ? 0 : 1));
    if (delta !== 0) w.int(delta);
  }
  if (code === RAW_CODE) w.str(JSON.stringify(action));
  else {
    const env: Env = { state, ctx, cursor: next, partial: {} };
    const fields = SCHEMA[action.type] as readonly (readonly [string, Kind])[];
    const src = action as unknown as Record<string, unknown>;
    for (const [key, kind] of fields) {
      kind.enc(w, src[key], env);
      env.partial[key] = src[key];
    }
  }
  return { text: w.text(), cursor: next };
}

/** Reads the next header: the action's tick and type code (the cursor's tick and type are updated). */
export function readHeader(r: Reader, cursor: ReplayCursor): { tick: number; code: number } {
  const h = r.uint();
  if (h === 0) {
    if (cursor.type < 0) throw new CodecError('Repeat header before any action.');
    return { tick: cursor.tick, code: cursor.type };
  }
  const v = h - 1;
  const code = Math.floor(v / TAG_STRIDE);
  if (code > RAW_CODE) throw new CodecError('Unknown action code.');
  const tick = v % TAG_STRIDE === 1 ? cursor.tick + r.int() : cursor.tick;
  return { tick, code };
}

/** Reads one action body of type `code`, as applied to `state`. Mutates `cursor` (emp / sal). */
export function readBody(r: Reader, code: number, state: GameState, cursor: ReplayCursor, ctx: CodecCtx): Action {
  if (code === RAW_CODE) {
    const a = parseJson(r.str());
    if (typeof a !== 'object' || a === null || Array.isArray(a)) throw new CodecError('Raw action is not an object.');
    return a as Action;
  }
  const type = ACTION_CODE_ORDER[code] as ActionType;
  const env: Env = { state, ctx, cursor, partial: {} };
  const out: Record<string, unknown> = { type };
  for (const [key, kind] of SCHEMA[type] as readonly (readonly [string, Kind])[]) {
    const v = kind.dec(r, env);
    env.partial[key] = v;
    if (v !== undefined) out[key] = v;
  }
  return out as unknown as Action;
}

/** Header + body (used to check the encoder). */
function decodeAction(r: Reader, state: GameState, cursor: ReplayCursor, ctx: CodecCtx): { action: Action; cursor: ReplayCursor } {
  const c: ReplayCursor = { ...cursor };
  const { tick, code } = readHeader(r, c);
  c.tick = tick;
  c.type = code;
  const action = readBody(r, code, state, c, ctx);
  if (!r.done) throw new CodecError('Trailing characters after an action.');
  return { action, cursor: c };
}

/**
 * A stream with every entry stored raw, from plain `[tick, action]` pairs starting at `startTick` (tests and
 * tools). Ticks may go backwards (replayRun then reports `order`). replayRun only accepts the canonical encoding
 * of a run, so even a valid list written this way is rejected as `malformed` at the end; replay it through
 * applyAction / step to get the canonical log.
 */
export function writeRawEntries(entries: readonly (readonly [number, Action])[], startTick: number): string {
  const w = new Writer();
  let tick = startTick;
  for (const [t, a] of entries) {
    w.uint(1 + TAG_STRIDE * RAW_CODE + 1);
    w.int(t - tick);
    w.str(JSON.stringify(a));
    tick = t;
  }
  return w.text();
}
