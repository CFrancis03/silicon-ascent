// Company value (docs/specs/finance.md §3 7d): the one valuation formula for the player and rivals.
// The player's inputs come from the finance slice (revenue EMA, quarter closes, ledger margin, debt);
// rivals pass their own (rivals.md §3.9). `finance.valuation` (written by the finance step) is the single
// "company value" the UI, M&A, rivals' offers and the score read.
import * as mathModule from './math';
import * as productsModule from './products';
import * as scaleModule from './scale';
import type { Balance, DeepReadonly, FinanceState, GameState, ValuationParts } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { isLiveStage } = productsModule;
const { eraScale } = scaleModule;

export type { ValuationParts };

export interface ValuationInput {
  /** $/week. */
  revenueEma: number;
  /** revenueEma at the last quarter closes, oldest first (the growth premium phases in as they build up a year). */
  revQ: readonly number[];
  /** Weeks since the last quarter close / weeksPerQuarter, in [0, 1) (quarterFracOf the tick being marked). */
  quarterFrac: number;
  investorRep: number;
  netMargin: number;
  cash: number;
  debt: number;
  techs: number;
  liveProducts: number;
}

/**
 * multiple = baseMultiple × growthAdj × repAdj × marginAdj × macroValuation;
 * floor = floorBase × eraScale × (1 + techValue × techs + productValue × liveProducts) × repAdj;
 * fundamental = max(minValue, max(floor, annualRevenue × multiple) + cash − debt).
 * growthAdj = 1 + phase × (clamp(1 + growthWeight × g, growthAdjMin, growthAdjMax) − 1), where g is growth against
 * the close a year back (moving week by week through the quarter) and phase ramps 0 → 1 over the last
 * growthPhaseInQuarters quarters before revQ holds a full year (growthTerm).
 */
export function valuationOf(v: ValuationInput, era: number, macroValuation: number, balance: DeepReadonly<Balance>): ValuationParts {
  const B = balance.finance;
  const annualRevenue = v.revenueEma * balance.time.weeksPerYear;
  const { growth, growthPhase, growthAdj } = growthTerm(v.revenueEma, v.revQ, v.quarterFrac, B);
  const repAdj = B.repAdjMin + ((B.repAdjMax - B.repAdjMin) * clamp(v.investorRep, 0, balance.economy.scaleMax)) / balance.economy.scaleMax;
  const marginAdj = clamp(1 + B.marginWeight * v.netMargin, B.marginAdjMin, B.marginAdjMax);
  const multiple = B.baseMultiple * growthAdj * repAdj * marginAdj * macroValuation;
  const floor = B.floorBase * eraScale(era, balance) * (1 + B.techValue * v.techs + B.productValue * v.liveProducts) * repAdj;
  const netCash = v.cash - v.debt;
  const fundamental = Math.max(B.minValue, Math.max(floor, annualRevenue * multiple) + netCash);
  return { annualRevenue, growth, growthPhase, growthAdj, repAdj, marginAdj, macro: macroValuation, multiple, floor, netCash, fundamental };
}

/**
 * The growth term (finance.md §3 7d; M25 F11). With n = revQ.length closes and K = revQKept:
 * base = n ≥ K ? lerp(revQ[0], revQ[1], quarterFrac) : revQ[0] (the close a year back, sliding toward the next one
 * as the quarter goes by, so dropping the oldest close at a quarter end moves nothing); g = revenueEma / max(1, base) − 1;
 * history = min(K − 1, n − 1 + quarterFrac) quarters behind g; phase = clamp((history − (K − 1 − P)) / P, 0, 1) with
 * P = growthPhaseInQuarters. Every input moves at most a week's worth per tick, so growthAdj has no step.
 * `growth` is reported only while it counts (phase > 0).
 */
export function growthTerm(
  revenueEma: number,
  revQ: readonly number[],
  quarterFrac: number,
  B: DeepReadonly<Balance['finance']>,
): { growth: number; growthPhase: number; growthAdj: number } {
  const n = revQ.length;
  const first = revQ[0];
  if (n === 0 || first === undefined) return { growth: 0, growthPhase: 0, growthAdj: 1 };
  const K = B.revQKept;
  const qf = clamp(quarterFrac, 0, 1);
  const history = Math.min(K - 1, n - 1 + qf);
  const P = B.growthPhaseInQuarters;
  const growthPhase = P > 0 ? clamp((history - (K - 1 - P)) / P, 0, 1) : n >= K ? 1 : 0;
  if (growthPhase <= 0) return { growth: 0, growthPhase: 0, growthAdj: 1 };
  const base = n >= K ? first + ((revQ[1] ?? first) - first) * qf : first;
  const growth = revenueEma / Math.max(1, base) - 1;
  const full = clamp(1 + B.growthWeight * growth, B.growthAdjMin, B.growthAdjMax);
  return { growth, growthPhase, growthAdj: 1 + growthPhase * (full - 1) };
}

/**
 * Weeks since the last quarter close as a fraction of a quarter, for a value marked in the finance (or rivals)
 * step of `tick`. A quarter closes in the step of a tick with (tick + 1) % weeksPerQuarter = 0, and its revQ push
 * comes before the value is marked in that step, so that tick gives 0 and the tick before it (Q − 1) / Q.
 */
export function quarterFracOf(tick: number, balance: DeepReadonly<Balance>): number {
  const Q = balance.time.weeksPerQuarter;
  return (((tick + 1) % Q) + Q) % Q / Q;
}

/** world.macro.valuation (M5 macro cycle); neutral until the world system provides it. */
export function macroValuationOf(state: Pick<GameState, 'world'>): number {
  const macro = state.world.macro as { valuation?: unknown };
  return typeof macro.valuation === 'number' ? macro.valuation : 1;
}

/** Σ outstanding loan principal. */
export function debtOf(finance: Pick<FinanceState, 'loans'>): number {
  let debt = 0;
  for (const l of finance.loans) debt += l.principal;
  return debt;
}

/** The player's net margin: Σ netIncome / max(1, Σ revenue) over the last `marginQuarters` closed quarters (0 if none). */
export function playerNetMargin(finance: Pick<FinanceState, 'quarters'>, balance: DeepReadonly<Balance>): number {
  const qs = finance.quarters;
  const n = Math.min(qs.length, balance.finance.marginQuarters);
  if (n === 0) return 0;
  let ni = 0;
  let rev = 0;
  for (let i = qs.length - n; i < qs.length; i++) {
    const q = qs[i];
    if (!q) continue;
    ni += q.netIncome;
    rev += q.revenue;
  }
  return ni / Math.max(1, rev);
}

/**
 * The player's valuation inputs: finance revenue EMA / quarter closes / ledger margin / debt, company cash, owned
 * techs, and the quarter fraction for a value marked at `state.tick` (as the finance step of that tick does).
 */
export function playerValuationInput(state: GameState, balance: DeepReadonly<Balance>): ValuationInput {
  const f = state.finance;
  let liveProducts = 0;
  for (const p of state.products) if (isLiveStage(p.stage)) liveProducts += 1;
  return {
    revenueEma: f.revenueEma,
    revQ: f.revQ,
    quarterFrac: quarterFracOf(state.tick, balance),
    investorRep: state.company.reputation.investor,
    netMargin: playerNetMargin(f, balance),
    cash: state.company.cash,
    debt: debtOf(f),
    techs: state.research.purchasedCount,
    liveProducts,
  };
}

/** The player's fundamental value right now (valuationOf with playerValuationInput). */
export function playerFundamental(state: GameState, balance: DeepReadonly<Balance>): ValuationParts {
  return valuationOf(playerValuationInput(state, balance), state.world.era, macroValuationOf(state), balance);
}

/**
 * The player's company value: `finance.valuation` as of the last finance step (private mark, or the
 * market cap once public). `_balance` is kept for call-site compatibility.
 */
export function playerValuation(state: GameState, _balance?: DeepReadonly<Balance>): number {
  return state.finance.valuation;
}
