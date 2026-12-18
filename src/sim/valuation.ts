// Company value (docs/specs/finance.md §3 7d): the one valuation formula for the player and rivals.
// The player's inputs come from the finance slice (revenue EMA, quarter closes, ledger margin, debt);
// rivals pass their own (rivals.md §3.9). `finance.valuation` (written by the finance step) is the single
// "company value" the UI, M&A, rivals' offers and the score read.
import * as irModule from './investorRelations';
import * as mathModule from './math';
import * as productsModule from './products';
import * as scaleModule from './scale';
import type { Balance, DeepReadonly, FinanceState, GameState, ValuationParts } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { irAdjOf } = irModule;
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
  /** Σ stake.frac × rival.valuation (M27 §1.2); omitted = 0 (rivals hold no stakes). */
  stakeValue?: number;
  /** M30 L3 investor-relations level, 0..1; omitted = 0 (rivals run no programme). */
  irLevel?: number;
}

/**
 * multiple = baseMultiple × growthAdj × repAdj × marginAdj × macroValuation × irAdj (M30 L3: 1 + maxLift × irLevel);
 * floor = floorBase × eraScale × (1 + techValue × techs + productValue × liveProducts) × repAdj;
 * operating = max(floor, annualRevenue × multiple);
 * fundamental = max(minValue, operating + cash − debt + stakeValue).
 * growthAdj = 1 + phase × (clamp(1 + growthWeight × g, growthAdjMin, growthAdjMax) − 1), where g is growth against
 * the close a year back (moving week by week through the quarter) and phase ramps 0 → 1 over the last
 * growthPhaseInQuarters quarters before revQ holds a full year (growthTerm).
 * The parts come back marked as a private company's (cash 1×, sentiment 1, value = fundamental); a public company's
 * market cap is `markParts(parts, sentiment, true, balance)` (M27 §2).
 */
export function valuationOf(v: ValuationInput, era: number, macroValuation: number, balance: DeepReadonly<Balance>): ValuationParts {
  const B = balance.finance;
  const annualRevenue = v.revenueEma * balance.time.weeksPerYear;
  const { growth, growthPhase, growthAdj } = growthTerm(v.revenueEma, v.revQ, v.quarterFrac, B);
  const repAdj = B.repAdjMin + ((B.repAdjMax - B.repAdjMin) * clamp(v.investorRep, 0, balance.economy.scaleMax)) / balance.economy.scaleMax;
  const marginAdj = clamp(1 + B.marginWeight * v.netMargin, B.marginAdjMin, B.marginAdjMax);
  // M30 L3: without a programme (rivals, irLevel 0) irAdj is exactly 1, so the multiple is bit-identical to M29.
  const irAdj = v.irLevel === undefined ? 1 : irAdjOf(v.irLevel, B.investorRelations);
  const multiple = B.baseMultiple * growthAdj * repAdj * marginAdj * macroValuation * irAdj;
  const floor = B.floorBase * eraScale(era, balance) * (1 + B.techValue * v.techs + B.productValue * v.liveProducts) * repAdj;
  const netCash = v.cash - v.debt;
  const operating = Math.max(floor, annualRevenue * multiple);
  const stakeValue = v.stakeValue ?? 0;
  // (operating + netCash) + 0 is bit-identical to the M25 formula, so rival values do not move.
  const fundamental = Math.max(B.minValue, operating + netCash + stakeValue);
  return {
    annualRevenue,
    growth,
    growthPhase,
    growthAdj,
    repAdj,
    marginAdj,
    macro: macroValuation,
    multiple,
    floor,
    netCash,
    fundamental,
    operating,
    cash: v.cash,
    debt: v.debt,
    cashValue: v.cash,
    excessCash: 0,
    stakeValue,
    sentiment: 1,
    value: fundamental,
    irAdj,
  };
}

/** The parts marketCapOf reads. */
export type MarketCapInput = Pick<ValuationParts, 'operating' | 'annualRevenue' | 'cash' | 'debt' | 'stakeValue'>;

/**
 * What cash counts for in the company value (M27 §2, §1.2): cash and strategic stakes are one idle pool, liquid =
 * cash + stakeValue. With X = excessCashYears × annualRevenue (the working cash), a public company counts
 * min(liquid, X) + excessCashWeight × (liquid − X); a private one (and any negative pool) counts it all 1×. The stake
 * keeps its own row at full value, so `cashValue` = (the pool's value) − stakeValue carries the whole discount, and
 * buying a stake at its value moves the company value by the premium only. `excessCash` is the pool above X (0 when
 * private). With no stakes this is bit-identical to the M27 chunk 1 rule (x + 0 and x − 0 are exact).
 */
export function cashValueOf(
  cash: number,
  annualRevenue: number,
  isPublic: boolean,
  B: DeepReadonly<Balance['finance']>,
  stakeValue = 0,
): { cashValue: number; excessCash: number } {
  const liquid = cash + stakeValue;
  if (liquid < 0 || !isPublic) return { cashValue: cash, excessCash: 0 };
  const X = B.excessCashYears * Math.max(0, annualRevenue);
  const excessCash = Math.max(0, liquid - X);
  return { cashValue: liquid - excessCash + B.excessCashWeight * excessCash - stakeValue, excessCash };
}

/**
 * The player's company value (M27 §2, finance.md 7d), the one helper for finance 7d, the IPO, scenario starts,
 * actions, selectors and bots:
 *   private: max(minValue, operating + cash + stakeValue − debt)                        (= fundamental)
 *   public:  max(minValue, operating × sentiment + cashValue + stakeValue − debt)       (= market cap)
 * Sentiment prices the business only; cash and stakes count at most 1×, and above the working cash they count at
 * excessCashWeight together (cashValueOf).
 */
export function marketCapOf(parts: MarketCapInput, sentiment: number, isPublic: boolean, balance: DeepReadonly<Balance>): number {
  const B = balance.finance;
  if (!isPublic) return Math.max(B.minValue, parts.operating + (parts.cash - parts.debt) + parts.stakeValue);
  const { cashValue } = cashValueOf(parts.cash, parts.annualRevenue, true, B, parts.stakeValue);
  return Math.max(B.minValue, parts.operating * sentiment + cashValue + parts.stakeValue - parts.debt);
}

/** `parts` re-marked at `sentiment` (1 when private) with cashValue, excessCash and value filled in (marketCapOf). */
export function markParts(parts: ValuationParts, sentiment: number, isPublic: boolean, balance: DeepReadonly<Balance>): ValuationParts {
  const { cashValue, excessCash } = cashValueOf(parts.cash, parts.annualRevenue, isPublic, balance.finance, parts.stakeValue);
  const s = isPublic ? sentiment : 1;
  return { ...parts, cashValue, excessCash, sentiment: s, value: marketCapOf(parts, s, isPublic, balance) };
}

/**
 * The player's stored parts with today's cash and debt, re-marked at `sentiment`: what actions that move cash or
 * sentiment between finance steps (buyback, IPO, sentiment effects) write back. Operating value and stakes are kept
 * as of the last mark, so a dollar spent moves the value by at most a dollar.
 */
export function remarkPlayer(state: Pick<GameState, 'finance' | 'company'>, cashDelta: number, sentiment: number, isPublic: boolean, balance: DeepReadonly<Balance>): ValuationParts {
  const f = state.finance;
  const debt = debtOf(f);
  const cash = state.company.cash + cashDelta;
  const parts: ValuationParts = { ...f.valuationParts, cash, debt, netCash: cash - debt };
  const fundamental = marketCapOf(parts, 1, false, balance);
  return markParts({ ...parts, fundamental }, sentiment, isPublic, balance);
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
    stakeValue: playerStakeValue(state),
    irLevel: f.ir.level,
  };
}

/**
 * Σ stake.frac × rival.valuation over the player's strategic stakes in active rivals (M27 §1.2): outside sentiment,
 * and in the same idle pool as cash for the excess-cash rule (cashValueOf). Read by playerValuationInput and the finance step's mark.
 */
export function playerStakeValue(state: Pick<GameState, 'finance' | 'rivals'>): number {
  const stakes = state.finance.stakes;
  if (!stakes || stakes.length === 0) return 0;
  let v = 0;
  for (const st of stakes) {
    const r = state.rivals.find((x) => x.id === st.rivalId);
    if (r && r.status === 'active') v += st.frac * r.valuation;
  }
  return v;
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
