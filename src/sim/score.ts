// End-of-run score (docs/specs/victory.md §3 "Score"; also the input to meta-progression in M7). Pure.
import * as financeLinkModule from './financeLink';
import * as researchModule from './research';
import type { GameState, Outcome, ScoreBreakdown, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { companyValue } = financeLinkModule;
const { techIndex } = researchModule;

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
 * Score breakdown of a run ending with `outcome` (salePrice: the price of a sale, else null).
 *   founderWealth = sold ? salePrice × founderEquity : bankruptcy ? 0 : founderEquity × max(0, valuation)
 *   outcome = S.outcomeBase[victory ? 'victory' : reason]; wealth = S.wealthPts × log10(1 + founderWealth / S.wealthRef)
 *   tech = S.perTech × purchasedCount + S.perMoonshot × moonshots owned
 *   market = min(S.marketCap, S.perSegmentYearLed × segmentWeeksLed / 52 + S.legacyPeakPts × peakLegacyShare)
 *   speed = victory ? S.perYearEarly × max(0, (endTick − tick) / 52) : 0
 *   total = round(Σ × ctx.diff.scoreMult); legacyPoints = floor(total × meta.lpMult / S.scorePerLegacyPoint)
 *   (progression.md §2.2: the scenario's lpMult scales LP only; the total is unchanged)
 */
export function scoreRun(state: GameState, outcome: Outcome, ctx: Pick<TickContext, 'data' | 'balance' | 'diff'>, salePrice: number | null): ScoreBreakdown {
  const S = ctx.balance.victory.score;
  const weeksPerYear = ctx.balance.time.weeksPerYear;
  const equity = state.finance.founderEquity;
  const won = outcome.kind === 'victory';
  const reason = outcome.kind === 'defeat' ? outcome.reason : null;
  const founderWealth =
    reason === 'sold' ? Math.max(0, salePrice ?? 0) * equity : reason === 'bankruptcy' ? 0 : equity * Math.max(0, companyValue(state, ctx.balance));
  const stats = state.victory.stats;
  const outcomePts = won ? S.outcomeBase.victory : S.outcomeBase[reason ?? 'timeout'];
  const wealth = S.wealthPts * Math.log10(1 + founderWealth / S.wealthRef);
  const moonshots = Math.max(stats.moonshotsCompleted, moonshotsOwned(state, ctx.data));
  const tech = S.perTech * state.research.purchasedCount + S.perMoonshot * moonshots;
  const market = Math.min(S.marketCap, (S.perSegmentYearLed * stats.segmentWeeksLed) / weeksPerYear + S.legacyPeakPts * stats.peakLegacyShare);
  const speed = won ? S.perYearEarly * Math.max(0, (ctx.balance.time.endTick - outcome.tick) / weeksPerYear) : 0;
  const subtotal = outcomePts + wealth + tech + market + speed;
  const difficultyMult = ctx.diff.scoreMult;
  const total = Math.round(subtotal * difficultyMult);
  return {
    outcome: outcomePts,
    wealth,
    tech,
    market,
    speed,
    subtotal,
    difficultyMult,
    total,
    legacyPoints: Math.floor((total * lpMultOf(state)) / S.scorePerLegacyPoint),
    founderWealth,
  };
}
