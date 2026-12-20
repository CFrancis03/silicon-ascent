// M28 C12 (held-fixes.md): victory reach and the `retire` action. A deliberately generous reach test: Retire is
// offered only when the run is clearly lost (every path closed) from victory.retire.minEra on. Pure.
import { fmtMoney } from './figures';
import * as productsModule from './products';
import * as researchModule from './research';
import { SPRINT_NO_RETIRE, sprintOf } from './sprint';
import { endRun, victoryBars } from './systems/victory';
import * as typesModule from './types';
import type { ActionOf, ActionResult, GameState, TechNode, TickContext, VictoryPath } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { nodeCost, victoryMoonshotKnobs } = researchModule;
const { PLAYER_ID } = productsModule;
const { VICTORY_PATHS } = typesModule;

type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

export interface PathReachRule {
  /** The path can still finish by the end of the run (generous: see victoryReach). */
  open: boolean;
  /** The figures behind it, in a sentence. */
  why: string;
}

export interface VictoryReach {
  paths: Record<VictoryPath, PathReachRule>;
  /** Some path is still open. */
  anyOpen: boolean;
}

const VICTORY_SHOTS = new WeakMap<object, readonly TechNode[]>();

function victoryShots(data: ReadCtx['data']): readonly TechNode[] {
  const cached = VICTORY_SHOTS.get(data.techTree);
  if (cached) return cached;
  const list = data.techTree.filter((n) => n.moonshot !== null && n.moonshot.victory !== null);
  VICTORY_SHOTS.set(data.techTree, list);
  return list;
}

/**
 * Weeks until `need` of the `shares` (each 0..1) are at `bar` or above, if each can climb at most `perWeek` a week in
 * parallel (missing entries count as 0): the need-th smallest gap ÷ perWeek. 0 when need ≤ 0.
 */
function weeksToBar(shares: readonly number[], need: number, bar: number, perWeek: number): number {
  if (need <= 0) return 0;
  const gaps = shares.map((x) => Math.max(0, bar - x)).sort((a, b) => a - b);
  while (gaps.length < need) gaps.push(bar);
  return Math.ceil((gaps[need - 1] as number) / Math.max(1e-9, perWeek));
}

/**
 * Which victory paths can still finish before the end (held-fixes.md C12 "Reach", M29 L1), end = time.endTick, with
 * g = retire.shareGainPerYear / weeksPerYear the fastest a share is assumed to climb (generous):
 *   Dominance (M35): tick + climb + ceil((holdEff − credit) / maxRate) ≤ end, climb = weeks for the
 *     dominance.segments-th closest qualifying segment (≥ minSegmentFrac of world spend; too few count as share 0) to
 *     reach (1 − band) × the share bar (victoryBars dominanceShare: dominance.share × the difficulty's
 *     dominanceBarMult) at g, where the hold clock stops draining
 *   Legacy: while held, tick + holdEff − weeks held ≤ end; else tick + climb + holdEff ≤ end, climb = weeks for the
 *     platform share (Closed Legacy: the device share) to reach its bar at g
 *   Market Cap: tick + holdWeeks − weeks held ≤ end and value × (1 + retire.capGrowth)^yearsLeft ≥ thresholdEff
 *   Moonshot: some victory moonshot nobody owns has (cost − progress − bank) / max(1, RP/wk) ≤ end − tick
 *     (prerequisites ignored, which is optimistic)
 */
export function victoryReach(state: GameState, ctx: ReadCtx): VictoryReach {
  const B = ctx.balance;
  const V = B.victory;
  const end = B.time.endTick;
  const tick = state.tick;
  const left = end - tick;
  const v = state.victory;
  const bars = victoryBars(state, B, ctx.diff);
  const perWeek = V.retire.shareGainPerYear / B.time.weeksPerYear;
  const gainText = `+${String(Math.round(V.retire.shareGainPerYear * 100))} points a year`;
  const hold = (weeks: number, need: number, climb: number, label: string, climbText: string): PathReachRule => {
    const rest = weeks > 0 ? Math.max(0, need - weeks) : climb + need;
    const what = weeks > 0 ? `${String(rest)} more weeks of holding` : `${climbText}${climb > 0 ? `about ${String(climb)} weeks to get there at ${gainText}, then ` : ''}a ${String(need)}-week hold`;
    return { open: tick + rest <= end, why: `${label}: ${what}; ${String(Math.max(0, left))} weeks left` };
  };

  // Dominance (M29 L1): the segments still to win, against the time left, under the same qualifying rule as the path.
  const D = V.dominance;
  let worldSize = 0;
  for (const id in state.market.segments) worldSize += state.market.segments[id]?.size ?? 0;
  const segShares: number[] = [];
  for (const id in state.market.segments) {
    if ((state.market.segments[id]?.size ?? 0) < D.minSegmentFrac * worldSize) continue;
    segShares.push(state.market.segmentShares[id]?.[PLAYER_ID] ?? 0);
  }
  // M30 L12: the share bar of this difficulty (dominance.share × dominanceBarMult, capped at 1).
  const domBar = bars.dominanceShare;
  const atBar = segShares.filter((x) => x >= domBar).length;
  // M35: the hold is a credit clock. Generous bound: climb to where the clock stops draining ((1 − band) × bar),
  // then earn the missing credit at the fastest rate (maxRate weeks a week).
  const fadeLine = Math.max(0, 1 - D.band) * domBar;
  const domClimb = weeksToBar(segShares, D.segments, fadeLine, perWeek);
  const domHoldRest = Math.ceil(Math.max(0, bars.dominanceHold - v.dominanceWeeks) / Math.max(1e-9, D.maxRate));
  const domRest = domClimb + domHoldRest;
  const domHead = `${String(Math.min(atBar, D.segments))} of ${String(D.segments)} segments at ${String(Math.round(domBar * 100))}%+; `;
  const domWhat =
    domClimb > 0
      ? `${domHead}about ${String(domClimb)} weeks to get the weakest of the top ${String(D.segments)} to ${String(Math.round(fadeLine * 100))}% at ${gainText}, then ${String(domHoldRest)} weeks of holding at best`
      : `${domHead}${String(domHoldRest)} more weeks of holding at best (the clock runs up to ${String(D.maxRate)}× over the bar)`;
  const dominance: PathReachRule = { open: tick + domRest <= end, why: `Dominance: ${domWhat}; ${String(Math.max(0, left))} weeks left` };

  // Legacy: the share bar that applies (platform share; Closed Legacy: device share), climbed at the same rate.
  const lb = bars.legacy;
  const legacyNow = lb.share > 0 ? (state.market.legacyShare[PLAYER_ID] ?? 0) : v.deviceShareEma;
  const legacyBar = lb.share > 0 ? lb.share : lb.deviceShare;
  const legacyClimb = weeksToBar([legacyNow], 1, legacyBar, perWeek);
  const legacy = hold(
    v.legacyWeeks,
    bars.legacyHold,
    legacyClimb,
    'Legacy',
    `${lb.share > 0 ? 'platform' : 'device'} share ${String(Math.round(legacyNow * 100))}% of ${String(Math.round(legacyBar * 100))}%; `,
  );

  const yearsLeft = Math.max(0, left) / B.time.weeksPerYear;
  const reachValue = state.finance.valuation * (1 + V.retire.capGrowth) ** yearsLeft;
  const capRest = Math.max(0, V.marketCap.holdWeeks - v.marketCapWeeks);
  const marketCap: PathReachRule = {
    open: tick + capRest <= end && reachValue >= bars.marketCapThreshold,
    why: `Market cap: value grown ${String(Math.round(V.retire.capGrowth * 100))}% a year reaches ${fmtMoney(reachValue)} of ${fmtMoney(bars.marketCapThreshold)} by the end`,
  };

  let moonshotOpen = false;
  let bestWeeks = Infinity;
  const r = state.research;
  const knobs = victoryMoonshotKnobs(state, B);
  for (const n of victoryShots(ctx.data)) {
    if (r.owned[n.id] !== undefined || state.rivals.some((x) => x.owned[n.id] !== undefined)) continue;
    const cost = nodeCost(n, r, state.world.era, B.research, ctx.diff, knobs);
    const need = Math.max(0, cost - (r.progress[n.id] ?? 0) - r.banks[n.discipline]);
    let rate = state.company.rpRate[n.discipline];
    for (const it of state.finance.integrations) rate += it.rpRate[n.discipline];
    const weeks = need / Math.max(1, rate);
    bestWeeks = Math.min(bestWeeks, weeks);
    if (weeks <= left) moonshotOpen = true;
  }
  const moonshot: PathReachRule = {
    open: moonshotOpen,
    why: Number.isFinite(bestWeeks) ? `Moonshot: the closest needs ${String(Math.ceil(bestWeeks))} weeks of research, ${String(Math.max(0, left))} left` : 'Moonshot: none left to research',
  };

  const paths: Record<VictoryPath, PathReachRule> = {
    marketCap,
    dominance,
    moonshot,
    legacy,
  };
  return { paths, anyOpen: VICTORY_PATHS.some((p) => paths[p].open) };
}

/**
 * Why `retire` is not allowed now (null = it is): in a weekly sprint (M39 G: scored at its deadline), before
 * victory.retire.minEra, or while any path can finish.
 */
export function retireBlocked(state: GameState, ctx: ReadCtx): string | null {
  if (state.status !== 'running') return 'The game is over.';
  if (sprintOf(state) !== null) return SPRINT_NO_RETIRE;
  const minEra = ctx.balance.victory.retire.minEra;
  if (state.world.era < minEra) return `You can retire from era ${String(minEra)} on, once no victory can finish.`;
  if (victoryReach(state, ctx).anyOpen) return 'A victory path can still finish before the end; retire only when none can.';
  return null;
}

/** Action `retire`: the run ends now as { defeat, 'retired' }, scored at calm-market value (score.ts). */
export function retire(state: GameState, _action: ActionOf<'retire'>, ctx: TickContext): ActionResult {
  const blocked = retireBlocked(state, ctx);
  if (blocked !== null) return { state, error: blocked };
  const text = `You retire from ${state.company.name}. No victory was left within reach.`;
  return { state: endRun(state, { kind: 'defeat', reason: 'retired', tick: state.tick }, ctx, null, text), error: null };
}
