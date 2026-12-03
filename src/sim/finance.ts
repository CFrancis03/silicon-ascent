// Finance helpers (docs/specs/finance.md): stage/board/debt queries, board pressure (addPressure), investor
// reputation and morale nudges, the macro levels finance reads, loan pricing and credit, and the reactive
// event hook. Pure, no randomness. Shared by the finance system, finance actions, selectors, M&A and event
// effects. (Run-ending helpers live in mna.ts: this module must not import the victory step.)
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import * as scaleModule from './scale';
import * as typesModule from './types';
import * as valuationModule from './valuation';
import type {
  Balance,
  DeepReadonly,
  DifficultyMods,
  EventsState,
  FinanceStage,
  FinanceState,
  GameState,
  PublicState,
  RoundId,
  TickContext,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { mod } = modifiersModule;
const { eraScale } = scaleModule;
const { FINANCE_STAGES } = typesModule;
const { debtOf, valuationOf } = valuationModule;

export type FinanceBalance = DeepReadonly<Balance['finance']>;
/** What read-only finance helpers need (selectors pass no rng). */
export type FinanceCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

// --- stage & board -------------------------------------------------------------------------------------------

/** Index of a stage in bootstrap < angel < … < seriesD < public. */
export function stageIndex(stage: FinanceStage): number {
  return FINANCE_STAGES.indexOf(stage);
}

export function isPublic(state: Pick<GameState, 'finance'>): boolean {
  return state.finance.public !== null;
}

/** Board pressure 0..maxPressure. */
export function boardPressure(state: Pick<GameState, 'finance'>): number {
  return state.finance.boardPressure;
}

/** A board exists once any round was taken or the company is public (pressure only builds then). */
export function hasBoard(f: Pick<FinanceState, 'rounds' | 'public'>): boolean {
  return f.rounds.length > 0 || f.public !== null;
}

/** "With investors" for loss-quarter pressure: stage ≥ Series B, or public. */
export function hasInvestors(f: Pick<FinanceState, 'stage'>): boolean {
  return stageIndex(f.stage) >= stageIndex('seriesB');
}

/** Multiplier on pressure increases: M('boardPressure') × difficulty boardPressureMult. */
export function pressureMult(state: GameState, diff: Readonly<DifficultyMods>): number {
  return mod(state, 'boardPressure') * diff.boardPressureMult;
}

/** finance.md addPressure: x × M × diff while a board exists (0 otherwise), clamped to maxPressure. */
export function addPressure(state: GameState, x: number, ctx: Pick<TickContext, 'balance' | 'diff'>): GameState {
  if (!(x > 0) || !hasBoard(state.finance)) return state;
  const f = state.finance;
  const bp = clamp(f.boardPressure + x * pressureMult(state, ctx.diff), 0, ctx.balance.finance.maxPressure);
  return bp === f.boardPressure ? state : { ...state, finance: { ...f, boardPressure: bp } };
}

/** Pressure relief (unscaled), floored at 0. */
export function relievePressure(state: GameState, x: number, ctx: Pick<TickContext, 'balance'>): GameState {
  if (!(x > 0)) return state;
  const f = state.finance;
  const bp = clamp(f.boardPressure - x, 0, ctx.balance.finance.maxPressure);
  return bp === f.boardPressure ? state : { ...state, finance: { ...f, boardPressure: bp } };
}

/** Firing condition (victory.md step 10): pressure at the max while the founder holds less than controlEquity. */
export function isFired(state: Pick<GameState, 'finance'>, balance: DeepReadonly<Balance>): boolean {
  const B = balance.finance;
  return state.finance.boardPressure >= B.maxPressure && state.finance.founderEquity < B.controlEquity;
}

// --- company nudges ------------------------------------------------------------------------------------------

/** Investor reputation += delta, clamped to 0..scaleMax. */
export function nudgeInvestorRep(state: GameState, delta: number, balance: DeepReadonly<Balance>): GameState {
  if (delta === 0) return state;
  const co = state.company;
  const investor = clamp(co.reputation.investor + delta, 0, balance.economy.scaleMax);
  return { ...state, company: { ...co, reputation: { ...co.reputation, investor } } };
}

/** company.winsLosses += delta, clamped to ±winsLossesMax. */
export function nudgeMorale(state: GameState, delta: number, balance: DeepReadonly<Balance>): GameState {
  if (delta === 0) return state;
  const co = state.company;
  const max = balance.economy.winsLossesMax;
  return { ...state, company: { ...co, winsLosses: clamp(co.winsLosses + delta, -max, max) } };
}

// --- revenue, debt, macro ----------------------------------------------------------------------------------------

/** Annual revenue the investors look at: revenueEma × weeksPerYear. */
export function annualRevenueOf(f: Pick<FinanceState, 'revenueEma'>, balance: DeepReadonly<Balance>): number {
  return f.revenueEma * balance.time.weeksPerYear;
}

export { debtOf };

export interface MacroLevels {
  valuation: number;
  rateAdd: number;
  credit: number;
}

/** world.macro valuation / rateAdd / credit levels (events-eras.md); neutral until the world system provides them. */
export function macroLevels(state: Pick<GameState, 'world'>): MacroLevels {
  const m = state.world.macro as { valuation?: unknown; rateAdd?: unknown; credit?: unknown };
  return {
    valuation: typeof m.valuation === 'number' ? m.valuation : 1,
    rateAdd: typeof m.rateAdd === 'number' ? m.rateAdd : 0,
    credit: typeof m.credit === 'number' ? m.credit : 1,
  };
}

/** Credit limit: max(minCredit × scale, annualRevenue × (public ? publicCreditMult : creditMult)) × macro.credit. */
export function creditLimit(state: GameState, balance: DeepReadonly<Balance>): number {
  const L = balance.finance.loans;
  const mult = isPublic(state) ? L.publicCreditMult : L.creditMult;
  const base = Math.max(L.minCredit * eraScale(state.world.era, balance), annualRevenueOf(state.finance, balance) * mult);
  return Math.max(0, base * macroLevels(state).credit);
}

/** Annual rate for a new loan (fixed for its life). */
export function loanRate(state: GameState, balance: DeepReadonly<Balance>): number {
  const L = balance.finance.loans;
  const rep = clamp(state.company.reputation.investor, 0, balance.economy.scaleMax) / balance.economy.scaleMax;
  const raw = L.baseRate + L.riskSpread * (1 - rep) + macroLevels(state).rateAdd - (isPublic(state) ? L.publicDiscount : 0);
  return Math.max(L.minRate, raw * mod(state, 'interestRate'));
}

// --- events hook ---------------------------------------------------------------------------------------------

/** Parameters of a reactive event finance queues (same shape as events-eras.md `EventParams`). */
export interface FinanceEventParams {
  rivalId: string | null;
  employeeId: string | null;
  productId: string | null;
  amount: number | null;
}

export const NO_EVENT_PARAMS: FinanceEventParams = { rivalId: null, employeeId: null, productId: null, amount: null };

/**
 * Pushes a reactive event (`earnings_call`, `board_ultimatum`, `antitrust_investigation`) into
 * `events.queue`. MERGE NOTE (events engine, events-eras.md §3): until the engine adds `events.queue`
 * this is a no-op (the finance defaults stand: trend guidance, no ultimatum choice); when merging,
 * replace the body with the engine's own queue helper (priority order, maxQueue).
 */
export function queueEvent(state: GameState, eventId: string, params: Partial<FinanceEventParams> = {}): GameState {
  const events = state.events as EventsState & { queue?: unknown };
  if (!Array.isArray(events.queue)) return state;
  const inst = { eventId, params: { ...NO_EVENT_PARAMS, ...params }, queuedTick: state.tick, expiresTick: null };
  return { ...state, events: { ...events, queue: [...(events.queue as unknown[]), inst] } as EventsState };
}

// --- initial state -------------------------------------------------------------------------------------------

/** The finance slice of a fresh company (bootstrapped, 100% founder-owned, valued at its floor + cash). */
export function initialFinance(
  start: { cash: number; investorRep: number; era: number; macroValuation: number; techs: number },
  balance: DeepReadonly<Balance>,
): FinanceState {
  const B = balance.finance;
  const parts = valuationOf(
    { revenueEma: 0, revQ: [], investorRep: start.investorRep, netMargin: 0, cash: start.cash, debt: 0, techs: start.techs, liveProducts: 0 },
    start.era,
    start.macroValuation,
    balance,
  );
  return {
    founderEquity: B.startingFounderEquity,
    stage: 'bootstrap',
    lastRoundTick: null,
    lastPostMoney: 0,
    rounds: [],
    termSheet: null,
    termSheetCooldownUntil: 0,
    targets: [],
    boardPressure: 0,
    ultimatumCooldownUntil: 0,
    revenueEma: 0,
    revQ: [],
    valuation: parts.fundamental,
    valuationParts: parts,
    quarter: emptyQuarter(),
    quarters: [],
    loans: [],
    covenantBreaches: 0,
    interestLastWeek: 0,
    public: null,
    integrations: [],
    startupDeals: [],
    buyoutOffer: null,
    buyoutCooldownUntil: 0,
  };
}

export function emptyQuarter(): FinanceState['quarter'] {
  return { weeks: 0, revenue: 0, cogs: 0, opex: 0, interest: 0, netIncome: 0 };
}

/** Rounds that can still be raised from `stage` (later than the current stage; none once public). */
export function laterRounds(stage: FinanceStage, rounds: readonly RoundId[]): RoundId[] {
  const at = stageIndex(stage);
  return rounds.filter((r) => stageIndex(r) > at && stage !== 'public');
}

/**
 * Default next-quarter expectations (finance.md 7f): gQ = clamp(rev / prevRev − 1, guidanceGrowthMin, Max)
 * (0 without a previous quarter), trendRevenue = rev × (1 + gQ), trendMargin = ni / rev, expectations = trend.
 */
export function withDefaultGuidance(pub: PublicState, rev: number, ni: number, prevRev: number | null, B: FinanceBalance): PublicState {
  const gQ = prevRev === null ? 0 : clamp(rev / Math.max(1, prevRev) - 1, B.guidanceGrowthMin, B.guidanceGrowthMax);
  const trendRevenue = rev * (1 + gQ);
  const trendMargin = ni / Math.max(1, rev);
  return { ...pub, trendRevenue, trendMargin, expectedRevenue: trendRevenue, expectedNetIncome: trendRevenue * trendMargin };
}
