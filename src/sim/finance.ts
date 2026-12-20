// Finance helpers (docs/specs/finance.md): stage/board/debt queries, board pressure (addPressure), investor
// reputation and morale nudges, the macro levels finance reads, loan pricing and credit, and the reactive
// event hook. Pure, no randomness. Shared by the finance system, finance actions, selectors, M&A and event
// effects. (Run-ending helpers live in mna.ts: this module must not import the victory step.)
import * as economyModule from './economy';
import * as eventsModule from './events';
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import * as scaleModule from './scale';
import * as typesModule from './types';
import * as valuationModule from './valuation';
import type {
  Balance,
  DeepReadonly,
  DifficultyMods,
  FinanceStage,
  FinanceState,
  GameState,
  PublicState,
  RoundId,
  TickContext,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { eraValue } = economyModule;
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
 * Pushes a reactive event (`earnings_call`, `board_ultimatum`, `antitrust_investigation`) onto `events.queue`
 * through the events engine (priority order, expiry, maxQueue; events-eras.md §3). The engine is read at
 * call time: events → financeLink → finance is a module cycle.
 */
export function queueEvent(state: GameState, eventId: string, params: Partial<FinanceEventParams>, ctx: FinanceCtx): GameState {
  return eventsModule.queueEvent(state, eventId, params, ctx);
}

// --- initial state -------------------------------------------------------------------------------------------

/** The finance slice of a fresh company (bootstrapped, 100% founder-owned, valued at its floor + cash). */
export function initialFinance(
  start: { cash: number; investorRep: number; era: number; macroValuation: number; techs: number },
  balance: DeepReadonly<Balance>,
): FinanceState {
  const B = balance.finance;
  const parts = valuationOf(
    { revenueEma: 0, revQ: [], quarterFrac: 0, investorRep: start.investorRep, netMargin: 0, cash: start.cash, debt: 0, techs: start.techs, liveProducts: 0 },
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
    stakes: [],
    buyoutOffer: null,
    buyoutCooldownUntil: 0,
    equityLog: [],
    ir: { weekly: 0, level: 0, spentLastWeek: 0 },
    sandbag: 0,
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

/** Quarter closes from `ipoTick` through `tick` inclusive (a quarter closes in the step of a tick t with (t + 1) % Q = 0). */
export function closesSince(ipoTick: number, tick: number, weeksPerQuarter: number): number {
  if (tick < ipoTick) return 0;
  return Math.floor((tick + 1) / weeksPerQuarter) - Math.floor(ipoTick / weeksPerQuarter);
}

/**
 * g4 (M27 §4): trailing growth per quarter of the revenue EMA at the closes, over up to the last revQKept closes:
 * (revQ[last] / max(1, revQ[0]))^(1 / (n − 1)) − 1, 0 with fewer than 2 closes.
 */
export function trailingGrowth(revQ: readonly number[]): number {
  const n = revQ.length;
  if (n < 2) return 0;
  const first = revQ[0] ?? 0;
  const last = revQ[n - 1] ?? 0;
  return (Math.max(0, last) / Math.max(1, first)) ** (1 / (n - 1)) - 1;
}

/** The street's growth expectation per quarter and its parts (finance.md 7f, M27 §4). */
export interface StreetGrowth {
  /** The world's per-quarter growth in this era (guidance.anchor[E]). */
  anchor: number;
  /** Your trailing growth per quarter (trailingGrowth of revQ). */
  g4: number;
  /** clamp(anchor + trust × (g4 − anchor), min, max). */
  gExp: number;
  /** gExp hit guidance.min or guidance.max. */
  capped: boolean;
}

export function streetGrowth(revQ: readonly number[], era: number, B: FinanceBalance): StreetGrowth {
  const G = B.guidance;
  const anchor = eraValue(G.anchor, era);
  const g4 = trailingGrowth(revQ);
  const raw = anchor + G.trust * (g4 - anchor);
  const gExp = clamp(raw, G.min, G.max);
  return { anchor, g4, gExp, capped: gExp !== raw };
}

/**
 * Default next-quarter expectations (finance.md 7f, M27 §4): trendRevenue = rev × (1 + gExp) with gExp from
 * streetGrowth(revQ′, E); trendMargin = the trailing net margin (playerNetMargin, so one-off charges don't set the
 * bar); expectedRevenue = trendRevenue × (honeymoon ? guidance.ipoGuide : 1); expectedNetIncome = expectedRevenue ×
 * trendMargin. `revQ` already holds this close (at the IPO: the closes so far).
 */
export function withDefaultGuidance(
  pub: PublicState,
  rev: number,
  revQ: readonly number[],
  margin: number,
  honeymoon: boolean,
  era: number,
  B: FinanceBalance,
): PublicState {
  const trendRevenue = rev * (1 + streetGrowth(revQ, era, B).gExp);
  const trendMargin = margin;
  const expectedRevenue = trendRevenue * (honeymoon ? B.guidance.ipoGuide : 1);
  return { ...pub, trendRevenue, trendMargin, expectedRevenue, expectedNetIncome: expectedRevenue * trendMargin };
}

/** Whether expectations set after `closes` closes since the IPO are honeymoon ones (closes < ipoGraceQuarters). */
export function inHoneymoon(closes: number, B: FinanceBalance): boolean {
  return closes < B.guidance.ipoGraceQuarters;
}
