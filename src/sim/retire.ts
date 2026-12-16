// M28 C12 (held-fixes.md): victory reach and the `retire` action. A deliberately generous reach test: Retire is
// offered only when the run is clearly lost (every path closed) from victory.retire.minEra on. Pure.
import { fmtMoney } from './figures';
import * as researchModule from './research';
import { endRun, victoryBars } from './systems/victory';
import * as typesModule from './types';
import type { ActionOf, ActionResult, GameState, TechNode, TickContext, VictoryPath } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { nodeCost, victoryMoonshotKnobs } = researchModule;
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
 * Which victory paths can still finish before the end (held-fixes.md C12 "Reach"), end = time.endTick:
 *   Dominance, Legacy: tick + (holdEff − weeks held, or holdEff when not holding) ≤ end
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
  const hold = (weeks: number, need: number, label: string): PathReachRule => {
    const rest = weeks > 0 ? Math.max(0, need - weeks) : need;
    return { open: tick + rest <= end, why: `${label}: ${String(rest)} more weeks of holding needed, ${String(Math.max(0, left))} left` };
  };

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
    dominance: hold(v.dominanceWeeks, bars.dominanceHold, 'Dominance'),
    moonshot,
    legacy: hold(v.legacyWeeks, bars.legacyHold, 'Legacy'),
  };
  return { paths, anyOpen: VICTORY_PATHS.some((p) => paths[p].open) };
}

/** Why `retire` is not allowed now (null = it is): before victory.retire.minEra, or while any path can finish. */
export function retireBlocked(state: GameState, ctx: ReadCtx): string | null {
  if (state.status !== 'running') return 'The game is over.';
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
