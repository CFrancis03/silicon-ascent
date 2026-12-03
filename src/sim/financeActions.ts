// Finance player actions (docs/specs/finance.md §4): funding rounds (term sheets), IPO, loans, buybacks and
// M&A. Validation lives in the *Blocked / quote helpers (shared with the selectors), so bots and the UI see
// exactly the reasons an action would fail.
import * as financeModule from './finance';
import * as formatModule from './format';
import * as logModule from './log';
import * as mathModule from './math';
import * as mnaModule from './mna';
import * as modifiersModule from './modifiers';
import * as scaleModule from './scale';
import * as typesModule from './types';
import type { ActionOf, ActionResult, FinanceState, FundingRound, GameState, Loan, PublicState, RoundId, TermSheet, TickContext } from './types';
import type { FinanceCtx } from './finance';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const {
  addPressure,
  annualRevenueOf,
  creditLimit,
  debtOf,
  isPublic,
  laterRounds,
  loanRate,
  macroLevels,
  nudgeInvestorRep,
  nudgeMorale,
  withDefaultGuidance,
} = financeModule;
const { formatMoney } = formatModule;
const { appendLog } = logModule;
const { clamp } = mathModule;
const { acceptBuyout: acceptBuyoutDeal, acquireRivalDeal, buyStartup: buyStartupDeal, endIntegration: endIntegrationDeal, solicitBuyout: solicitBuyoutDeal } =
  mnaModule;
const { mod } = modifiersModule;
const { eraScale } = scaleModule;
const { ROUND_IDS } = typesModule;

const fail = (state: GameState, error: string): ActionResult => ({ state, error });
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

// --- funding rounds ----------------------------------------------------------------------------------------------

/** Why a term sheet for `roundId` can't be requested now (null = it can). */
export function termSheetBlocked(state: GameState, roundId: RoundId, ctx: FinanceCtx): string | null {
  const B = ctx.balance.finance;
  const f = state.finance;
  if (!(ROUND_IDS as readonly string[]).includes(roundId)) return 'Unknown funding round.';
  const r = B.rounds[roundId];
  const scale = eraScale(state.world.era, ctx.balance);
  if (isPublic(state)) return 'A public company raises money through the market, not funding rounds.';
  if (!laterRounds(f.stage, ROUND_IDS).includes(roundId)) return 'You have already raised this round.';
  if (f.termSheet) return 'A term sheet is already on the table.';
  if (f.lastRoundTick !== null && state.tick - f.lastRoundTick < B.minRoundGap) {
    return `Investors want to see progress first: wait ${B.minRoundGap - (state.tick - f.lastRoundTick)} more weeks.`;
  }
  if (state.tick < f.termSheetCooldownUntil) return `Investors won't take a meeting for ${f.termSheetCooldownUntil - state.tick} more weeks.`;
  if (state.company.reputation.investor < r.minRep) return `Needs investor reputation ${r.minRep} (you have ${Math.floor(state.company.reputation.investor)}).`;
  if (annualRevenueOf(f, ctx.balance) < r.minRevenue * scale) return `Needs ${formatMoney(r.minRevenue * scale)} annual revenue.`;
  if (state.company.cash < B.pitchCost * scale) return `Pitching costs ${formatMoney(B.pitchCost * scale)}.`;
  return null;
}

/** Expected pre-money of a term sheet (before the ±termNoise draw). */
export function expectedPreMoney(state: GameState, ctx: FinanceCtx): number {
  return state.finance.valuation * mod(state, 'fundingValuation') * ctx.diff.fundingValuationMult;
}

/** Sheet terms for a pre-money (maxRaise sells r.maxSell of the post-money; minRaise = minRaiseFrac × max). */
export function sheetTerms(roundId: RoundId, preMoney: number, f: Pick<FinanceState, 'lastPostMoney'>, ctx: FinanceCtx): Omit<TermSheet, 'expiresTick'> {
  const B = ctx.balance.finance;
  const r = B.rounds[roundId];
  const maxRaise = (preMoney * r.maxSell) / (1 - r.maxSell);
  return {
    roundId,
    preMoney,
    minRaise: B.minRaiseFrac * maxRaise,
    maxRaise,
    stepUp: r.stepUp,
    targetWeeks: r.targetWeeks,
    down: preMoney < f.lastPostMoney,
  };
}

export function requestTermSheet(state: GameState, action: ActionOf<'requestTermSheet'>, ctx: TickContext): ActionResult {
  const blocked = termSheetBlocked(state, action.roundId, ctx);
  if (blocked) return fail(state, blocked);
  const B = ctx.balance.finance;
  const noise = 1 + ctx.rng.normal(0, B.termNoise);
  const preMoney = Math.max(B.minValue, expectedPreMoney(state, ctx) * noise);
  const sheet: TermSheet = { ...sheetTerms(action.roundId, preMoney, state.finance, ctx), expiresTick: state.tick + B.termSheetWeeks };
  const s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash - B.pitchCost * eraScale(state.world.era, ctx.balance) },
    finance: { ...state.finance, termSheet: sheet },
  };
  return {
    state: appendLog(
      s,
      'info',
      `Term sheet (${action.roundId}): ${formatMoney(preMoney)} pre-money${sheet.down ? ' (a down round)' : ''}, raise ${formatMoney(sheet.minRaise)}–${formatMoney(sheet.maxRaise)}.`,
    ),
    error: null,
  };
}

export interface RaiseQuote {
  amount: number;
  /** amount / (preMoney + amount) */
  dilution: number;
  /** Fraction of the founder's stake lost (× downRoundDilutionMult for a down round). */
  founderDilution: number;
  equityAfter: number;
  cashIn: number;
  targetAnnualRevenue: number;
  targetDueTick: number;
  error: string | null;
}

/** The outcome of accepting the open term sheet for `amount`. */
export function raiseQuote(state: GameState, amount: number, ctx: FinanceCtx): RaiseQuote | null {
  const sheet = state.finance.termSheet;
  if (!sheet) return null;
  const B = ctx.balance.finance;
  const dilution = amount / (sheet.preMoney + amount);
  const founderDilution = Math.min(1, dilution * (sheet.down ? B.downRoundDilutionMult : 1));
  let error: string | null = null;
  if (!isNum(amount) || amount < sheet.minRaise * (1 - 1e-9) || amount > sheet.maxRaise * (1 + 1e-9)) {
    error = `Raise between ${formatMoney(sheet.minRaise)} and ${formatMoney(sheet.maxRaise)}.`;
  } else if (state.tick > sheet.expiresTick) error = 'The term sheet has expired.';
  return {
    amount,
    dilution,
    founderDilution,
    equityAfter: state.finance.founderEquity * (1 - founderDilution),
    cashIn: amount * (1 - B.roundFee),
    targetAnnualRevenue: ((sheet.preMoney + amount) * sheet.stepUp) / B.baseMultiple,
    targetDueTick: state.tick + sheet.targetWeeks,
    error,
  };
}

export function acceptTermSheet(state: GameState, action: ActionOf<'acceptTermSheet'>, ctx: TickContext): ActionResult {
  const sheet = state.finance.termSheet;
  if (!sheet) return fail(state, 'There is no term sheet on the table.');
  const amount = clamp(action.amount, sheet.minRaise, sheet.maxRaise); // float slack only; raiseQuote rejects real misses
  const q = raiseQuote(state, action.amount, ctx);
  if (!q || q.error) return fail(state, q?.error ?? 'Invalid amount.');
  const B = ctx.balance.finance;
  const f = state.finance;
  const round: FundingRound = {
    roundId: sheet.roundId,
    tick: state.tick,
    raised: amount,
    preMoney: sheet.preMoney,
    postMoney: sheet.preMoney + amount,
    dilution: q.founderDilution,
    down: sheet.down,
  };
  let s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash + q.cashIn },
    finance: {
      ...f,
      founderEquity: q.equityAfter,
      stage: sheet.roundId,
      lastRoundTick: state.tick,
      lastPostMoney: round.postMoney,
      rounds: [...f.rounds, round],
      termSheet: null,
      targets: [...f.targets, { roundId: sheet.roundId, annualRevenue: q.targetAnnualRevenue, dueTick: q.targetDueTick }],
    },
  };
  if (sheet.down) {
    s = nudgeInvestorRep(s, -B.downRoundRep, ctx.balance);
    s = addPressure(s, B.downRoundPressure, ctx);
    s = nudgeMorale(s, -B.downRoundMorale, ctx.balance);
  } else {
    s = nudgeInvestorRep(s, B.upRoundRep, ctx.balance);
  }
  return {
    state: appendLog(
      s,
      sheet.down ? 'warning' : 'good',
      `Raised ${formatMoney(amount)} (${sheet.roundId}) at ${formatMoney(sheet.preMoney)} pre-money; you now own ${(100 * q.equityAfter).toFixed(1)}%. ` +
        `Investors expect ${formatMoney(q.targetAnnualRevenue)} annual revenue in ${sheet.targetWeeks} weeks.`,
    ),
    error: null,
  };
}

export function declineTermSheet(state: GameState, _action: ActionOf<'declineTermSheet'>, ctx: TickContext): ActionResult {
  const f = state.finance;
  if (!f.termSheet) return fail(state, 'There is no term sheet on the table.');
  const B = ctx.balance.finance;
  const s = nudgeInvestorRep({ ...state, finance: { ...f, termSheet: null, termSheetCooldownUntil: state.tick + B.declineCooldown } }, -B.declineRep, ctx.balance);
  return { state: appendLog(s, 'info', 'You turned the term sheet down.'), error: null };
}

// --- IPO ---------------------------------------------------------------------------------------------------------

/** Every unmet IPO requirement (empty = eligible); `floatFrac` is checked when given. */
export function ipoBlockers(state: GameState, ctx: FinanceCtx, floatFrac: number | null = null): string[] {
  const I = ctx.balance.finance.ipo;
  const out: string[] = [];
  const scale = eraScale(state.world.era, ctx.balance);
  if (isPublic(state)) return ['Already public.'];
  if (state.world.era < I.minEra) out.push(`Markets for a listing open in era ${I.minEra}.`);
  if (annualRevenueOf(state.finance, ctx.balance) < I.minRevenue * scale) out.push(`Needs ${formatMoney(I.minRevenue * scale)} annual revenue.`);
  if (state.company.reputation.investor < I.minRep) out.push(`Needs investor reputation ${I.minRep}.`);
  if (macroLevels(state).valuation < I.minMacroValuation) out.push('The market is too depressed for a listing.');
  if (floatFrac !== null && (!isNum(floatFrac) || floatFrac < I.floatMin || floatFrac > I.floatMax)) {
    out.push(`Float between ${Math.round(100 * I.floatMin)}% and ${Math.round(100 * I.floatMax)}% of the company.`);
  }
  return out;
}

export interface IpoQuote {
  floatFrac: number;
  preMoney: number;
  raise: number;
  cashIn: number;
  equityAfter: number;
  shares: number;
}

/** pre = valuation × discount; raise = pre × f / (1 − f); shares = (pre + raise) / sharePrice. */
export function ipoQuote(state: GameState, floatFrac: number, ctx: FinanceCtx): IpoQuote {
  const I = ctx.balance.finance.ipo;
  const preMoney = state.finance.valuation * I.discount;
  const raise = (preMoney * floatFrac) / (1 - floatFrac);
  return {
    floatFrac,
    preMoney,
    raise,
    cashIn: raise * (1 - I.fee),
    equityAfter: state.finance.founderEquity * (1 - floatFrac),
    shares: (preMoney + raise) / I.sharePrice,
  };
}

export function ipo(state: GameState, action: ActionOf<'ipo'>, ctx: TickContext): ActionResult {
  const blockers = ipoBlockers(state, ctx, action.floatFrac);
  if (blockers.length > 0) return fail(state, blockers.join(' '));
  const B = ctx.balance.finance;
  const q = ipoQuote(state, action.floatFrac, ctx);
  const f = state.finance;
  const last = f.quarters[f.quarters.length - 1];
  const prev = f.quarters[f.quarters.length - 2];
  const marketCap = (f.valuation + q.cashIn) * B.ipo.pop;
  const pub0: PublicState = {
    ipoTick: state.tick,
    shares: q.shares,
    marketCap,
    sentiment: B.ipo.pop,
    trendRevenue: 0,
    trendMargin: 0,
    expectedRevenue: 0,
    expectedNetIncome: 0,
    buybackThisQuarter: 0,
  };
  // Expectations from the last closed quarter (as at a quarter close), or the revenue run-rate before any.
  const rev = last ? last.revenue : f.revenueEma * ctx.balance.time.weeksPerQuarter;
  const pub = withDefaultGuidance(pub0, rev, last ? last.netIncome : 0, prev ? prev.revenue : null, B);
  const s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash + q.cashIn },
    finance: { ...f, founderEquity: q.equityAfter, stage: 'public', public: pub, targets: [], termSheet: null, valuation: marketCap },
  };
  return {
    state: appendLog(
      s,
      'good',
      `${state.company.name} goes public: ${formatMoney(q.raise)} raised for ${Math.round(100 * action.floatFrac)}% of the company at ${formatMoney(B.ipo.sharePrice)} a share.`,
    ),
    error: null,
  };
}

// --- loans -------------------------------------------------------------------------------------------------------

export interface LoanQuote {
  amount: number;
  termWeeks: number;
  rateAnnual: number;
  limit: number;
  /** limit − current debt */
  available: number;
  weeklyInterest: number;
  weeklyPrincipal: number;
  /** Interest over the whole term if held to maturity. */
  totalInterest: number;
  error: string | null;
}

/** Rate, limits and repayment of a loan of `amount` over `termWeeks` (finance.md §4 takeLoan). */
export function loanQuote(state: GameState, amount: number, termWeeks: number, ctx: FinanceCtx): LoanQuote {
  const L = ctx.balance.finance.loans;
  const W = ctx.balance.time.weeksPerYear;
  const rateAnnual = loanRate(state, ctx.balance);
  const limit = creditLimit(state, ctx.balance);
  const available = Math.max(0, limit - debtOf(state.finance));
  const weeklyPrincipal = termWeeks > 0 ? amount / termWeeks : 0;
  // Straight-line amortization: Σ_k (amount − k × amount/n) × r/W = amount × r/W × (n + 1) / 2.
  const totalInterest = termWeeks > 0 ? ((amount * rateAnnual) / W) * ((termWeeks + 1) / 2) : 0;
  let error: string | null = null;
  if (!L.terms.includes(termWeeks)) error = `Loan terms: ${L.terms.join(', ')} weeks.`;
  else if (!isNum(amount) || amount <= 0) error = 'Borrow a positive amount.';
  else if (amount > available * (1 + 1e-9)) error = `Your credit limit allows ${formatMoney(available)} more.`;
  return { amount, termWeeks, rateAnnual, limit, available, weeklyInterest: (amount * rateAnnual) / W, weeklyPrincipal, totalInterest, error };
}

export function takeLoan(state: GameState, action: ActionOf<'takeLoan'>, ctx: TickContext): ActionResult {
  const q = loanQuote(state, action.amount, action.termWeeks, ctx);
  if (q.error) return fail(state, q.error);
  const loan: Loan = {
    id: `loan-${state.nextId}`,
    principal: action.amount,
    original: action.amount,
    rateAnnual: q.rateAnnual,
    termWeeks: action.termWeeks,
    takenTick: state.tick,
    calledDueTick: null,
  };
  const s: GameState = {
    ...state,
    nextId: state.nextId + 1,
    company: { ...state.company, cash: state.company.cash + action.amount },
    finance: { ...state.finance, loans: [...state.finance.loans, loan] },
  };
  return {
    state: appendLog(s, 'info', `Borrowed ${formatMoney(action.amount)} over ${action.termWeeks} weeks at ${(100 * q.rateAnnual).toFixed(1)}%.`),
    error: null,
  };
}

export function repayLoan(state: GameState, action: ActionOf<'repayLoan'>, ctx: TickContext): ActionResult {
  const loan = state.finance.loans.find((l) => l.id === action.loanId);
  if (!loan) return fail(state, 'No such loan.');
  if (!isNum(action.amount) || action.amount <= 0) return fail(state, 'Repay a positive amount.');
  const amount = Math.min(action.amount, loan.principal);
  const cost = amount * (1 + ctx.balance.finance.loans.prepayPenalty);
  if (state.company.cash < cost) return fail(state, `Repaying costs ${formatMoney(cost)} including the prepayment penalty.`);
  const principal = loan.principal - amount;
  const loans = principal > 0 ? state.finance.loans.map((l) => (l.id === loan.id ? { ...l, principal } : l)) : state.finance.loans.filter((l) => l.id !== loan.id);
  const s: GameState = { ...state, company: { ...state.company, cash: state.company.cash - cost }, finance: { ...state.finance, loans } };
  return { state: appendLog(s, 'info', `Repaid ${formatMoney(amount)} of a loan early (${formatMoney(cost - amount)} penalty).`), error: null };
}

// --- buyback -----------------------------------------------------------------------------------------------------

/** Room left for buybacks this quarter (maxBuybackFrac × marketCap − already bought), 0 when private. */
export function buybackRoom(state: GameState, ctx: FinanceCtx): number {
  const pub = state.finance.public;
  if (!pub) return 0;
  return Math.max(0, ctx.balance.finance.maxBuybackFrac * pub.marketCap - pub.buybackThisQuarter);
}

export function buyback(state: GameState, action: ActionOf<'buyback'>, ctx: TickContext): ActionResult {
  const pub = state.finance.public;
  if (!pub) return fail(state, 'Only a public company can buy back stock.');
  const a = action.amount;
  if (!isNum(a) || a <= 0) return fail(state, 'Buy back a positive amount.');
  if (a > buybackRoom(state, ctx) * (1 + 1e-9)) return fail(state, `You can buy back at most ${formatMoney(buybackRoom(state, ctx))} more this quarter.`);
  if (state.company.cash < a) return fail(state, 'Not enough cash.');
  const B = ctx.balance.finance;
  const f = state.finance;
  const founderEquity = Math.min(1, (f.founderEquity * pub.marketCap) / (pub.marketCap - a));
  const marketCap = (pub.marketCap - a) * B.buybackSentiment;
  const s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash - a },
    finance: {
      ...f,
      founderEquity,
      valuation: marketCap,
      public: {
        ...pub,
        shares: pub.shares * (1 - a / pub.marketCap),
        sentiment: clamp(pub.sentiment * B.buybackSentiment, B.sentimentMin, B.sentimentMax),
        marketCap,
        buybackThisQuarter: pub.buybackThisQuarter + a,
      },
    },
  };
  return { state: appendLog(s, 'info', `Bought back ${formatMoney(a)} of stock; you now own ${(100 * founderEquity).toFixed(1)}%.`), error: null };
}

// --- M&A ---------------------------------------------------------------------------------------------------------

export function acquireRival(state: GameState, action: ActionOf<'acquireRival'>, ctx: TickContext): ActionResult {
  if (action.payment !== 'cash' && action.payment !== 'stock') return fail(state, 'Pay in cash or stock.');
  return acquireRivalDeal(state, action.rivalId, { payment: action.payment, price: null }, ctx);
}

export function buyStartup(state: GameState, action: ActionOf<'buyStartup'>, ctx: TickContext): ActionResult {
  return buyStartupDeal(state, action.dealId, ctx);
}

export function endIntegration(state: GameState, action: ActionOf<'endIntegration'>, ctx: TickContext): ActionResult {
  return endIntegrationDeal(state, action.integrationId, ctx);
}

export function solicitBuyout(state: GameState, _action: ActionOf<'solicitBuyout'>, ctx: TickContext): ActionResult {
  return solicitBuyoutDeal(state, ctx);
}

export function acceptBuyout(state: GameState, _action: ActionOf<'acceptBuyout'>, ctx: TickContext): ActionResult {
  return acceptBuyoutDeal(state, ctx);
}
