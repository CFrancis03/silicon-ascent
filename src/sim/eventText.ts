// Event choice text tokens (M28 B7/B10, docs/specs/held-fixes.md). Content writes the raw effect value in a tooltip
// ("{cash:-40000}", "{users:-0.1}", "{mul:1.15}") and the game fills in the amount the player will actually get: era
// scale, the late-era size floor, and difficulty severity on harmful values. A token must match an effect of its
// kind with that value in the same choice (roll branches included); `tools/validate` enforces it. Pure.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { runDifficulty } from './easeIn';
import { cashEffectAmount, eventProductsHit, modifierHarmful, NO_PARAMS } from './events';
import type { ReadCtx } from './events';
import { fmtMoney, fmtNum } from './figures';
import { hasBoard, pressureMult } from './finance';
import type { EventChoice, EventEffect, EventParams, GameState } from './types';

export const TOKEN_KINDS = ['cash', 'users', 'awareness', 'quality', 'fresh', 'equity', 'mul', 'add', 'board', 'morale', 'burnout', 'rep', 'param', 'value'] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

/** Matches one token. Groups: kind, value. */
export const TOKEN_RE = /\{([a-z]+):(-?\d+(?:\.\d+)?)\}/g;

export interface TextToken {
  raw: string;
  kind: string;
  value: number;
}

/** Every `{kind:value}` token in `text`, in order (unknown kinds included, for the validator). */
export function tokensIn(text: string): TextToken[] {
  return [...text.matchAll(TOKEN_RE)].map((m) => ({ raw: m[0], kind: m[1] ?? '', value: Number(m[2]) }));
}

function* walk(effects: readonly EventEffect[]): Generator<EventEffect> {
  for (const e of effects) {
    yield e;
    if (e.kind === 'chance') yield* walk([...e.then, ...e.else]);
  }
}

const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

/** The effects of `effects` (nested roll branches included) that a token of this kind and value stands for. */
export function tokenMatches(kind: string, value: number, effects: readonly EventEffect[]): EventEffect[] {
  const out: EventEffect[] = [];
  for (const e of walk(effects)) {
    switch (kind) {
      case 'cash':
        if (e.kind === 'cash' && e.base === 'flat' && same(e.value, value)) out.push(e);
        break;
      case 'users':
        if (e.kind === 'product' && same(e.usersFrac, value)) out.push(e);
        break;
      case 'awareness':
        if (e.kind === 'product' && same(e.awarenessFrac, value)) out.push(e);
        break;
      case 'quality':
        if (e.kind === 'product' && same(e.quality, value)) out.push(e);
        break;
      case 'fresh':
        if (e.kind === 'product' && same(e.freshness, value)) out.push(e);
        break;
      case 'equity':
        if (e.kind === 'equity' && same(e.delta, value)) out.push(e);
        break;
      case 'mul':
        if (e.kind === 'modifier' && e.op === 'mul' && same(e.value, value)) out.push(e);
        break;
      case 'add':
        if (e.kind === 'modifier' && e.op === 'add' && same(e.value, value)) out.push(e);
        break;
      case 'board':
        if (e.kind === 'boardPressure' && same(e.delta, value)) out.push(e);
        break;
      case 'morale':
        if ((e.kind === 'morale' || (e.kind === 'staff' && e.field === 'morale')) && same(e.delta, value)) out.push(e);
        break;
      case 'burnout':
        if (e.kind === 'staff' && e.field === 'burnout' && same(e.delta, value)) out.push(e);
        break;
      case 'rep':
        if (e.kind === 'reputation' && same(e.delta, value)) out.push(e);
        break;
      case 'param':
        if (e.kind === 'cash' && e.base === 'param' && same(e.value, value)) out.push(e);
        break;
      case 'value':
        // M30 D8: {value:N} is a cash effect in the 'valuation' base (N × company value).
        if (e.kind === 'cash' && e.base === 'valuation' && same(e.value, value)) out.push(e);
        break;
    }
  }
  return out;
}

/** Whether the effect a token stands for is a downside (severity applies). Matches of one token must agree. */
export function tokenHarmful(kind: string, e: EventEffect): boolean {
  switch (e.kind) {
    case 'cash':
    case 'equity':
      return (e.kind === 'cash' ? e.value : e.delta) < 0;
    case 'product': {
      const v = kind === 'users' ? e.usersFrac : kind === 'awareness' ? e.awarenessFrac : kind === 'quality' ? e.quality : e.freshness;
      return v < 0;
    }
    case 'modifier':
      return modifierHarmful(e.key, e.op, e.value);
    case 'boardPressure':
      return e.delta > 0;
    case 'reputation':
    case 'morale':
      return e.delta < 0;
    case 'staff':
      return e.field === 'burnout' ? e.delta > 0 : e.delta < 0;
    default:
      return false;
  }
}

/**
 * Board pressure an effect of `delta` really adds (M29 L6): an increase is scaled by difficulty severity and the pressure
 * multiplier (modifiers x difficulty); a relief is not. null = a rise that does nothing because there is no board yet.
 */
export function boardDeltaApplied(state: GameState, delta: number, ctx: ReadCtx): number | null {
  if (delta <= 0) return delta;
  if (!hasBoard(state.finance)) return null;
  return delta * ctx.diff.eventSeverityMult * pressureMult(state, ctx.diff);
}

/** Signed percent of a fraction: "+4%", "-12%", "+2.5%". */
function pct(frac: number): string {
  const p = frac * 100;
  const text = Math.abs(p) < 10 && Math.abs(p - Math.round(p)) > 0.05 ? p.toFixed(1) : String(Math.round(p));
  return `${p > 0 && Math.round(p * 10) !== 0 ? '+' : ''}${text}%`;
}

const trim = (n: number, digits: number): string => fmtNum(n, digits).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

function ctxOf(state: GameState, ctx?: ReadCtx): ReadCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

/** Awareness is itself a percentage, so a relative change reads as points: show it as a multiplier and the real move. */
function awarenessText(state: GameState, e: Extract<EventEffect, { kind: 'product' }>, f: number, params: Readonly<EventParams>, ctx: ReadCtx): string {
  const mult = `×${trim(1 + f, 2)}`;
  const hit = eventProductsHit(state, e.who, params.productId);
  const p = hit.length === 1 ? hit[0] : undefined;
  if (p === undefined) return mult;
  const after = Math.min(1, Math.max(ctx.balance.market.awarenessMin, p.awareness * (1 + f)));
  const share = (x: number): string => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
  return `${mult} (${share(p.awareness)} → ${share(after)})`;
}

/** Renders one token against the matched effect `e`, as the effect will really apply. */
function renderToken(kind: string, e: EventEffect, state: GameState, params: Readonly<EventParams>, ctx: ReadCtx): string {
  const sev = ctx.diff.eventSeverityMult;
  const harmful = tokenHarmful(kind, e);
  const scale = (v: number): number => (harmful ? v * sev : v);
  switch (e.kind) {
    case 'cash': {
      const v = cashEffectAmount(state, e, params, ctx);
      const applied = v < 0 ? v * sev : v;
      return `${applied < 0 ? '-' : '+'}${fmtMoney(Math.abs(applied))}`;
    }
    case 'equity':
      return pct(scale(e.delta));
    case 'product':
      if (kind === 'users') return pct(Math.max(-1, scale(e.usersFrac)));
      if (kind === 'awareness') return awarenessText(state, e, scale(e.awarenessFrac), params, ctx);
      if (kind === 'quality') return `${scale(e.quality) > 0 ? '+' : ''}${trim(scale(e.quality), 1)}`;
      return `${scale(e.freshness) > 0 ? '+' : ''}${trim(scale(e.freshness), 2)}`;
    case 'boardPressure': {
      const d = boardDeltaApplied(state, e.delta, ctx);
      return d === null ? '+0 (no board yet)' : `${d > 0 ? '+' : ''}${trim(d, 1)}`;
    }
    case 'reputation':
    case 'morale':
    case 'staff': {
      const v = scale(e.delta);
      return `${v > 0 ? '+' : ''}${trim(v, 1)}`;
    }
    case 'modifier': {
      if (e.op === 'mul') return `×${trim(harmful ? 1 + (e.value - 1) * sev : e.value, 2)}`;
      const v = harmful ? e.value * sev : e.value;
      return `${v > 0 ? '+' : ''}${trim(v, 2)}`;
    }
    default:
      return '';
  }
}

/**
 * Fills every token in `text` from the effects of one choice (`effects` may be any list that includes the matches).
 * A token with no match is left as written; the validator rejects those in content.
 */
export function fillTokens(text: string, effects: readonly EventEffect[], state: GameState, params: Readonly<EventParams>, ctx?: ReadCtx): string {
  if (!text.includes('{')) return text;
  const c = ctxOf(state, ctx);
  return text.replace(TOKEN_RE, (m: string, kind: string, num: string) => {
    const hit = tokenMatches(kind, Number(num), effects)[0];
    return hit ? renderToken(kind, hit, state, params, c) : m;
  });
}

/** `text` of `choice` with its amount tokens filled in (docs/specs/held-fixes.md B7). */
export function fillEventText(text: string, choice: EventChoice, state: GameState, ctx?: ReadCtx, params: Readonly<EventParams> = NO_PARAMS): string {
  return fillTokens(text, choice.effects, state, params, ctx);
}
