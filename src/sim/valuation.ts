// Company value (docs/specs/finance.md §3 7d): the one valuation formula for the player and rivals.
// Finance (M5) will own the player's revenue EMA, quarter ledger and macro valuation; until then the
// player's inputs are derived from the weekly history (see playerValuationInput).
import * as mathModule from './math';
import * as productsModule from './products';
import * as scaleModule from './scale';
import type { Balance, DeepReadonly, GameState } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { isLiveStage } = productsModule;
const { eraScale } = scaleModule;

export interface ValuationInput {
  /** $/week. */
  revenueEma: number;
  /** revenueEma at the last quarter closes, oldest first (YoY growth needs a full history). */
  revQ: readonly number[];
  investorRep: number;
  netMargin: number;
  cash: number;
  debt: number;
  techs: number;
  liveProducts: number;
}

export interface ValuationParts {
  annualRevenue: number;
  /** YoY revenue growth (0 without a full year of quarter closes). */
  growth: number;
  growthAdj: number;
  repAdj: number;
  marginAdj: number;
  multiple: number;
  floor: number;
  fundamental: number;
}

/**
 * multiple = baseMultiple × growthAdj × repAdj × marginAdj × macroValuation;
 * floor = floorBase × eraScale × (1 + techValue × techs + productValue × liveProducts) × repAdj;
 * fundamental = max(minValue, max(floor, annualRevenue × multiple) + cash − debt).
 */
export function valuationOf(v: ValuationInput, era: number, macroValuation: number, balance: DeepReadonly<Balance>): ValuationParts {
  const B = balance.finance;
  const annualRevenue = v.revenueEma * balance.time.weeksPerYear;
  const first = v.revQ[0];
  const growth = v.revQ.length >= B.revQKept && first !== undefined ? v.revenueEma / Math.max(1, first) - 1 : 0;
  const growthAdj = clamp(1 + B.growthWeight * growth, B.growthAdjMin, B.growthAdjMax);
  const repAdj = B.repAdjMin + ((B.repAdjMax - B.repAdjMin) * clamp(v.investorRep, 0, balance.economy.scaleMax)) / balance.economy.scaleMax;
  const marginAdj = clamp(1 + B.marginWeight * v.netMargin, B.marginAdjMin, B.marginAdjMax);
  const multiple = B.baseMultiple * growthAdj * repAdj * marginAdj * macroValuation;
  const floor = B.floorBase * eraScale(era, balance) * (1 + B.techValue * v.techs + B.productValue * v.liveProducts) * repAdj;
  const fundamental = Math.max(B.minValue, Math.max(floor, annualRevenue * multiple) + v.cash - v.debt);
  return { annualRevenue, growth, growthAdj, repAdj, marginAdj, multiple, floor, fundamental };
}

/** world.macro.valuation (M5 macro cycle); neutral until the world system provides it. */
export function macroValuationOf(state: Pick<GameState, 'world'>): number {
  const macro = state.world.macro as { valuation?: unknown };
  return typeof macro.valuation === 'number' ? macro.valuation : 1;
}

/**
 * The player's valuation inputs from what exists before finance (M5): revenue EMA ≈ mean weekly revenue
 * of the last quarter; quarter closes from the weekly history; no margin, no debt.
 */
export function playerValuationInput(state: GameState, balance: DeepReadonly<Balance>): ValuationInput {
  const rev = state.history.revenue;
  const q = balance.time.weeksPerQuarter;
  const mean = (end: number): number => {
    const from = Math.max(0, end - q);
    if (end <= from) return 0;
    let sum = 0;
    for (let i = from; i < end; i++) sum += rev[i] ?? 0;
    return sum / (end - from);
  };
  const revQ: number[] = [];
  const kept = balance.finance.revQKept;
  if (rev.length >= kept * q) for (let k = kept - 1; k >= 0; k--) revQ.push(mean(rev.length - k * q));
  let liveProducts = 0;
  for (const p of state.products) if (isLiveStage(p.stage)) liveProducts += 1;
  return {
    revenueEma: rev.length > 0 ? mean(rev.length) : state.company.revenueLastWeek,
    revQ: revQ.length > 0 ? revQ.slice(0, kept) : [],
    investorRep: state.company.reputation.investor,
    netMargin: 0,
    cash: state.company.cash,
    debt: 0,
    techs: state.research.purchasedCount,
    liveProducts,
  };
}

/** The player's company value (valuationOf with playerValuationInput). */
export function playerValuation(state: GameState, balance: DeepReadonly<Balance>): number {
  return valuationOf(playerValuationInput(state, balance), state.world.era, macroValuationOf(state), balance).fundamental;
}
