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
  /** revenueEma at the last quarter closes, oldest first (YoY growth needs a full history). */
  revQ: readonly number[];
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
  const netCash = v.cash - v.debt;
  const fundamental = Math.max(B.minValue, Math.max(floor, annualRevenue * multiple) + netCash);
  return { annualRevenue, growth, growthAdj, repAdj, marginAdj, macro: macroValuation, multiple, floor, netCash, fundamental };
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

/** The player's valuation inputs: finance revenue EMA / quarter closes / ledger margin / debt, company cash, owned techs. */
export function playerValuationInput(state: GameState, balance: DeepReadonly<Balance>): ValuationInput {
  const f = state.finance;
  let liveProducts = 0;
  for (const p of state.products) if (isLiveStage(p.stage)) liveProducts += 1;
  return {
    revenueEma: f.revenueEma,
    revQ: f.revQ,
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
