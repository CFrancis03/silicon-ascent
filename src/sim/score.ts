// End-of-run score (docs/specs/victory.md §3 "Score"; also the input to meta-progression in M7). Pure.
import { companyValue } from './financeLink';
import * as researchModule from './research';
import * as scaleModule from './scale';
import { sprintOf } from './sprint';
import type { DefeatReason, GameState, Outcome, ScoreBreakdown, TickContext } from './types';
import { marketCapOf } from './valuation';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { techIndex } = researchModule;
const { eraScale } = scaleModule;

/** Moonshot nodes the player owns (victory and accelerator moonshots alike). */
export function moonshotsOwned(state: GameState, data: TickContext['data']): number {
  const owned = state.research.owned;
  const cached = OWNED_SHOTS.get(owned);
  if (cached !== undefined && cached.data === data) return cached.n;
  const index = techIndex(data);
  let n = 0;
  for (const id in owned) if (index.byId.get(id)?.type === 'moonshot') n += 1;
  OWNED_SHOTS.set(owned, { data, n });
  return n;
}

/** moonshotsOwned by `research.owned` identity (the map is replaced, never mutated, when a node is acquired). */
const OWNED_SHOTS = new WeakMap<object, { data: TickContext['data']; n: number }>();

/** The run's scenario LP multiplier (1 for saves without a meta slice). */
function lpMultOf(state: GameState): number {
  return (state.meta as GameState['meta'] | undefined)?.lpMult ?? 1;
}

/**
 * The company value a retirement is scored at (M28 C12): today's parts at calm markets, so retiring at a boom or a
 * sentiment peak gains nothing: marketCapOf(parts with operating × min(1, 1 / macro), min(1, sentiment), public).
 */
export function calmCompanyValue(state: GameState, balance: TickContext['balance']): number {
  const parts = state.finance.valuationParts;
  const macro = parts.macro > 0 ? parts.macro : 1;
  const pub = state.finance.public;
  const sentiment = Math.min(1, pub ? pub.sentiment : 1);
  return marketCapOf({ ...parts, operating: parts.operating * Math.min(1, 1 / macro) }, sentiment, pub !== null, balance);
}

/** M39 A: m = clamp(log10(max(1, x)) / decades, 0, 1); decades ≤ 0 counts as off (m = 1). */
export function exitMultOf(x: number, decades: number): number {
  if (!(decades > 0)) return 1;
  if (!(x > 1)) return 0;
  return Math.min(1, Math.max(0, Math.log10(x) / decades));
}

/** The run's start value in real dollars (meta.startValueReal; finance.floorBase when missing or not positive). */
export function startValueRealOf(state: GameState, balance: TickContext['balance']): number {
  const v = (state.meta as GameState['meta'] | undefined)?.startValueReal;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : balance.finance.floorBase;
}

/**
 * M39 A (m39-living-market.md §A): the real growth x and the outcome multiplier m of an exit. exitValue = the sale
 * price ('sold') or the calm company value (every other reason, 'fired' included; M28 C12);
 * x = (exitValue / eraScale(world.era)) / meta.startValueReal; m = exitMultOf(x, S.exit.decades) for
 * S.exit.scaledReasons, else 1.
 */
export function exitGrowth(
  state: GameState,
  reason: DefeatReason,
  salePrice: number | null,
  balance: TickContext['balance'],
): { x: number; m: number; scaled: boolean } {
  const E = balance.victory.score.exit;
  const exitValue = reason === 'sold' ? Math.max(0, salePrice ?? 0) : Math.max(0, calmCompanyValue(state, balance));
  const x = exitValue / eraScale(state.world.era, balance) / startValueRealOf(state, balance);
  const scaled = E.scaledReasons.includes(reason);
  return { x, m: scaled ? exitMultOf(x, E.decades) : 1, scaled };
}

/** The terms the score combines (C11): everything is in raw points before the difficulty multiplier. */
export interface ScoreTerms {
  won: boolean;
  /** S.outcomeBase of the ending. */
  outcome: number;
  /** Victory only: S.perYearEarly × years left. */
  speed: number;
  /** Timeout and retired only: nearMissPoints(peakProgress) (M30 L2). */
  nearMiss: number;
  /** wealth + tech + market (score.ts before M28, unchanged). */
  base: number;
}

/**
 * Raw score (held-fixes.md C11):
 *   victory: outcome + speed + base
 *   loss:    min(S.lossCap, outcome + nearMiss + S.lossWeight × base)
 * Returns the raw points, the weight base counted at, and the points the cap removed (≥ 0).
 */
export function rawScore(t: ScoreTerms, S: TickContext['balance']['victory']['score']): { raw: number; weight: number; capped: number } {
  if (t.won) return { raw: t.outcome + t.speed + t.base, weight: 1, capped: 0 };
  const uncapped = t.outcome + t.nearMiss + S.lossWeight * t.base;
  const raw = Math.min(S.lossCap, uncapped);
  return { raw, weight: S.lossWeight, capped: uncapped - raw };
}

/**
 * Score breakdown of a run ending with `outcome` (salePrice: the price of a sale, else null).
 *   founderWealth = sold ? salePrice × founderEquity : bankruptcy ? 0 : retired ? founderEquity × calm value
 *     : founderEquity × max(0, valuation)
 *   wealth = S.wealthPts × log10(1 + founderWealth / S.wealthRef)
 *   tech = S.perTech × purchasedCount + S.perMoonshot × moonshots owned
 *   market = min(S.marketCap, S.perSegmentYearLed × segmentWeeksLed / 52 + S.legacyPeakPts × peakLegacyShare)
 *   base = wealth + tech + market; speed = victory ? S.perYearEarly × max(0, (endTick − tick) / 52) : 0
 *   nearMiss = timeout or retired ? nearMissPoints(peakProgress) : 0 (M30 L2)
 *   subtotal = rawScore (victory: outcome + speed + base; loss: min(lossCap, outcome + nearMiss + lossWeight × base))
 *   total = round(subtotal × ctx.diff.scoreMult); legacyPoints = floor(total × meta.lpMult / S.scorePerLegacyPoint)
 *   (progression.md §2.2: the scenario's lpMult scales LP only; the total is unchanged)
 *   M39 A: a sold or fired outcome is outcomeBase × m (exitGrowth: the company's real growth since the start).
 */
export function scoreRun(state: GameState, outcome: Outcome, ctx: Pick<TickContext, 'data' | 'balance' | 'diff'>, salePrice: number | null): ScoreBreakdown {
  if (sprintOf(state) !== null) return sprintScore(state, outcome, ctx.balance);
  const S = ctx.balance.victory.score;
  const weeksPerYear = ctx.balance.time.weeksPerYear;
  const equity = state.finance.founderEquity;
  const won = outcome.kind === 'victory';
  const reason = outcome.kind === 'defeat' ? outcome.reason : null;
  const founderWealth =
    reason === 'sold'
      ? Math.max(0, salePrice ?? 0) * equity
      : reason === 'bankruptcy'
        ? 0
        : equity * Math.max(0, reason === 'retired' ? calmCompanyValue(state, ctx.balance) : companyValue(state, ctx.balance));
  const stats = state.victory.stats;
  const exit = reason === null ? null : exitGrowth(state, reason, salePrice, ctx.balance);
  const scaledExit = exit !== null && exit.scaled ? exit : null;
  const outcomePts = won ? S.outcomeBase.victory : S.outcomeBase[reason ?? 'timeout'] * (scaledExit?.m ?? 1);
  const wealth = S.wealthPts * Math.log10(1 + founderWealth / S.wealthRef);
  const moonshots = Math.max(stats.moonshotsCompleted, moonshotsOwned(state, ctx.data));
  const tech = S.perTech * state.research.purchasedCount + S.perMoonshot * moonshots;
  const market = Math.min(S.marketCap, (S.perSegmentYearLed * stats.segmentWeeksLed) / weeksPerYear + S.legacyPeakPts * stats.peakLegacyShare);
  const speed = won ? S.perYearEarly * Math.max(0, (ctx.balance.time.endTick - outcome.tick) / weeksPerYear) : 0;
  const nearMiss = reason === 'timeout' || reason === 'retired' ? nearMissPoints(stats.peakProgress, S) : 0;
  const base = wealth + tech + market;
  const { raw, weight, capped } = rawScore({ won, outcome: outcomePts, speed, nearMiss, base }, S);
  const difficultyMult = ctx.diff.scoreMult;
  const total = Math.round(raw * difficultyMult);
  return {
    outcome: outcomePts,
    wealth,
    tech,
    market,
    speed,
    subtotal: raw,
    difficultyMult,
    total,
    legacyPoints: Math.floor((total * lpMultOf(state)) / S.scorePerLegacyPoint),
    founderWealth,
    base,
    weight,
    nearMiss,
    capped,
    ...(scaledExit !== null ? { exitGrowth: scaledExit.x, exitMult: scaledExit.m } : {}),
  };
}

/** M39 G: founderEquity × calmCompanyValue (≥ 0): raising at fair value is neutral and sentiment spikes don't pay. */
export function calmFounderWealth(state: GameState, balance: TickContext['balance']): number {
  return state.finance.founderEquity * Math.max(0, calmCompanyValue(state, balance));
}

/** M39 G: S.sprint.pts × log2(1 + wealth / target) × mult (unrounded; 0 when wealth or target is not positive). */
export function sprintPoints(wealth: number, target: number, mult: number, S: TickContext['balance']['victory']['score']): number {
  if (!(wealth > 0) || !(target > 0)) return 0;
  return S.sprint.pts * Math.log2(1 + wealth / target) * mult;
}

/**
 * M39 G (m39-living-market.md §G) weekly sprint score: total = bankrupt ? 0 : round(S.sprint.pts × log2(1 +
 * calmFounderWealth / target) × (fired ? S.sprint.firedMult : 1)). No difficulty multiplier (the target carries it),
 * no legacy points (the weekly bonus pays on finish). A sale is banned in a sprint; one would score like a timeout.
 */
function sprintScore(state: GameState, outcome: Outcome, balance: TickContext['balance']): ScoreBreakdown {
  const S = balance.victory.score;
  const target = sprintOf(state)?.target ?? 0;
  const reason = outcome.kind === 'defeat' ? outcome.reason : null;
  const wealth = reason === 'bankruptcy' ? 0 : calmFounderWealth(state, balance);
  const firedMult = reason === 'fired' ? S.sprint.firedMult : 1;
  const raw = sprintPoints(wealth, target, firedMult, S);
  return {
    outcome: 0,
    wealth: raw,
    tech: 0,
    market: 0,
    speed: 0,
    subtotal: raw,
    difficultyMult: 1,
    total: Math.round(raw),
    legacyPoints: 0,
    founderWealth: wealth,
    base: raw,
    weight: 1,
    nearMiss: 0,
    capped: 0,
    sprint: { wealth, target, firedMult },
  };
}

/**
 * M30 L2 near miss (design-m30-a.md §1): S.nearMissPts × clamp((peak − nearMissFrom) / (1 − nearMissFrom), 0, 1), where
 * peak = victory.stats.peakProgress, the best victory path's progress reached (an old save's missing value counts 0).
 */
export function nearMissPoints(peak: number | undefined, S: TickContext['balance']['victory']['score']): number {
  const from = S.nearMissFrom;
  if (!(from < 1)) return 0;
  return S.nearMissPts * Math.min(1, Math.max(0, (clamp01(peak) - from) / (1 - from)));
}

/** A 0..1 fraction (an old save's missing value counts 0). */
function clamp01(x: number | undefined): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}
