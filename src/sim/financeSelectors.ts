// Finance selectors for the UI and the balance bots (docs/specs/bot-api.md "Finance (M5)"). Pure reads; take
// the difficulty/balance through `ctx` (a TickContext or { data, balance, diff }) so harness overrides apply.
import { BALANCE } from '../data/balance';
import { runwayWeeks } from './economy';
import { annualRevenueOf, creditLimit, debtOf, hasBoard, hasInvestors, isFired, isPublic, laterRounds, pressureMult, streetGrowth } from './finance';
import type { StreetGrowth } from './finance';
import type { FinanceCtx } from './finance';
import { buybackRoom, expectedPreMoney, ipoBlockers, ipoQuote, loanQuote, raiseQuote, sheetTerms, termSheetBlocked } from './financeActions';
import type { IpoQuote, LoanQuote, RaiseQuote } from './financeActions';
import { acquisitionQuote, buyStartupBlocked, buyoutQuote, solicitBuyoutBlocked } from './mna';
import type { AcquisitionQuote, BuyoutQuote } from './mna';
import { eraScale } from './scale';
import { formatMoney } from './format';
import { formatMonthYear } from './selectors';
import { ROUND_IDS } from './types';
import type {
  Balance,
  BuyoutOffer,
  DeepReadonly,
  FinanceStage,
  GameState,
  Integration,
  Loan,
  RoundId,
  StartupDeal,
  TermSheet,
  ValuationParts,
} from './types';

export type { AcquisitionQuote, BuyoutQuote, IpoQuote, LoanQuote, RaiseQuote, StreetGrowth };
export { loanQuote, raiseQuote };

/** Company value (finance.md 7d): the private mark, or the market cap once public. */
export function valuation(state: GameState): number {
  return state.finance.valuation;
}

/** Same as `valuation` (finance.md §6 export name). */
export function companyValue(state: GameState): number {
  return state.finance.valuation;
}

/** revenueEma × weeksPerYear: the annual revenue investors, targets, credit and the IPO look at. */
export function annualRevenue(state: GameState, balance: DeepReadonly<Balance> = BALANCE): number {
  return annualRevenueOf(state.finance, balance);
}

// --- company value breakdown (M27 §2) ---------------------------------------------------------------------------

export type ValuationRowId = 'operating' | 'sentiment' | 'cash' | 'excessCash' | 'stakes' | 'debt' | 'minimum';

export interface ValuationRow {
  id: ValuationRowId;
  label: string;
  /** Signed $ contribution; the rows add up to `total`. */
  amount: number;
  /** One-line explanation for a tooltip (null = none). */
  note: string | null;
}

export interface CompanyValueRows {
  isPublic: boolean;
  rows: ValuationRow[];
  /** The company value the rows add up to (parts.value: finance.valuation as of the last mark). */
  total: number;
}

const pctOf = (x: number): string => `${String(Math.round(100 * x))}%`;

/**
 * The Market cap / Valuation tooltip rows (M27 §2, finance.md 7d), which add up to the value exactly:
 * operating value (revenue × multiple, or the floor); × sentiment on that value (public); cash up to the working
 * level (public) or all cash (private); excess cash and stakes × excessCashWeight (public); stakes; − debt; and a minimum-value
 * adjustment when the floor at minValue binds. Pure: reads the stored parts only.
 */
export function companyValueRows(parts: ValuationParts, isPublicCompany: boolean, balance: DeepReadonly<Balance> = BALANCE): CompanyValueRows {
  const B = balance.finance;
  const rows: ValuationRow[] = [];
  const byRevenue = parts.annualRevenue * parts.multiple >= parts.floor;
  rows.push({
    id: 'operating',
    label: byRevenue ? `Operating value (revenue x${parts.multiple.toFixed(2)})` : 'Operating value (floor: techs and products)',
    amount: parts.operating,
    note: null,
  });
  if (isPublicCompany) {
    rows.push({
      id: 'sentiment',
      label: `Sentiment x${parts.sentiment.toFixed(2)} on operating value`,
      amount: parts.operating * (parts.sentiment - 1),
      note: `Market mood; it drifts back toward x1 by about ${pctOf(B.sentimentRevert)} a week. It never multiplies cash.`,
    });
    // M27 §1.2: cash and stakes are one idle pool; the part above the working cash comes out of cash first, then
    // out of the stakes, so the cash, excess and stake rows add up to cashValue + stakeValue.
    const cashExcess = Math.min(Math.max(0, parts.cash), parts.excessCash);
    const stakeExcess = parts.excessCash - cashExcess;
    const cashRow = parts.cash - cashExcess;
    const stakeRow = parts.stakeValue - stakeExcess;
    const pool = parts.stakeValue !== 0 ? 'cash and stakes' : 'cash';
    rows.push({
      id: 'cash',
      label: parts.cash < 0 ? 'Cash (overdrawn)' : `Cash up to ${String(B.excessCashYears)} year of revenue`,
      amount: cashRow,
      note: null,
    });
    if (parts.excessCash > 0) {
      rows.push({
        id: 'excessCash',
        label: `Excess ${pool} x${String(B.excessCashWeight)}`,
        amount: parts.cashValue + parts.stakeValue - cashRow - stakeRow,
        note: `Idle ${pool} above ${String(B.excessCashYears)} year of revenue counts ${pctOf(B.excessCashWeight)}: invest it, buy back stock, or contract capacity.`,
      });
    }
    if (parts.stakeValue !== 0) {
      rows.push({
        id: 'stakes',
        label: stakeExcess > 0 ? 'Stakes in rivals (the part within the working cash)' : 'Stakes in rivals',
        amount: stakeRow,
        note: 'Stakes count with your cash: above a year of revenue, both count at the excess rate.',
      });
    }
  } else {
    rows.push({ id: 'cash', label: 'Cash', amount: parts.cash, note: null });
    if (parts.stakeValue !== 0) rows.push({ id: 'stakes', label: 'Stakes in rivals', amount: parts.stakeValue, note: null });
  }
  rows.push({ id: 'debt', label: 'Debt', amount: -parts.debt, note: null });
  let sum = 0;
  for (const r of rows) sum += r.amount;
  if (parts.value > sum) rows.push({ id: 'minimum', label: 'Minimum value', amount: parts.value - sum, note: null });
  return { isPublic: isPublicCompany, rows, total: parts.value };
}

/** The street's growth expectation for the player now (finance 7f, M27 §4): market pace + trust × your out-performance, capped. */
export function streetExpectation(state: GameState, balance: DeepReadonly<Balance> = BALANCE): StreetGrowth & { trust: number; min: number; max: number } {
  const G = balance.finance.guidance;
  return { ...streetGrowth(state.finance.revQ, state.world.era, balance.finance), trust: G.trust, min: G.min, max: G.max };
}

const signedPct = (x: number): string => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(1)}%`;

/**
 * "The street expects +g% a quarter = market a% + ½ × (your trailing b% − a%), capped 8%" (M27 §4 UI), for the
 * Finance stock panel. Pure text over streetExpectation.
 */
export function streetExpectationText(state: GameState, balance: DeepReadonly<Balance> = BALANCE): string {
  const e = streetExpectation(state, balance);
  const trust = e.trust === 0.5 ? '½' : String(e.trust);
  const cap = e.capped ? ` (capped at ${signedPct(e.gExp)})` : `, capped at ${signedPct(e.max)}`;
  return (
    `The street expects ${signedPct(e.gExp)} a quarter = market ${signedPct(e.anchor)} + ${trust} x (your trailing ` +
    `${signedPct(e.g4)} - ${signedPct(e.anchor)})${cap}. Beats lift sentiment half as much as misses cut it.`
  );
}

/** The IPO confirm's expectation line (M27 §4 UI): first-quarter revenue and net income, and the honeymoon. */
export function ipoExpectationText(q: IpoQuote, balance: DeepReadonly<Balance> = BALANCE): string {
  const G = balance.finance.guidance;
  return (
    `First-quarter expectation: ${formatMoney(q.expectedRevenue)} revenue, ${formatMoney(q.expectedNetIncome)} net income ` +
    `(${String(Math.round(100 * G.ipoGuide))}% of trend for ${String(G.ipoGraceQuarters)} quarters); market cap on listing about ${formatMoney(q.marketCap)}.`
  );
}

// --- funding -----------------------------------------------------------------------------------------------------

export interface FundingOption {
  roundId: RoundId;
  available: boolean;
  /** Why not (null when a term sheet can be requested now). */
  reason: string | null;
  /** Expected terms (the sheet itself draws ±termNoise on the pre-money). */
  preMoney: number;
  minRaise: number;
  maxRaise: number;
  /**
   * Playtest M38 #25: the whole range a requested sheet can offer, with its pre-money noise (±termNoiseMax): the
   * smallest raise at the lowest pre-money and the largest at the highest. Show this as the card's range.
   */
  offerMinRaise: number;
  offerMaxRaise: number;
  /** Raising maxRaise: investor share of the company and the founder's stake afterwards. */
  dilutionAtMax: number;
  equityAfterMax: number;
  /** Revenue target that comes with raising maxRaise, and its deadline in weeks. */
  targetAtMax: number;
  targetWeeks: number;
  pitchCost: number;
  minRep: number;
  minRevenue: number;
  down: boolean;
}

export interface FundingOptions {
  stage: FinanceStage;
  /** Rounds later than the current stage (empty once public). */
  rounds: FundingOption[];
  /** The open term sheet with quotes at its min and max raise, or null. */
  termSheet: { sheet: TermSheet; atMin: RaiseQuote; atMax: RaiseQuote } | null;
}

/** Funding rounds that can still be raised, with expected terms (amount, dilution, targets) and availability. */
export function fundingOptions(state: GameState, ctx: FinanceCtx): FundingOptions {
  const B = ctx.balance.finance;
  const f = state.finance;
  const scale = eraScale(state.world.era, ctx.balance);
  const pre = expectedPreMoney(state, ctx);
  const rounds = laterRounds(f.stage, ROUND_IDS).map((roundId): FundingOption => {
    const t = sheetTerms(roundId, pre, f, ctx);
    const low = sheetTerms(roundId, Math.max(B.minValue, pre * (1 - B.termNoiseMax)), f, ctx);
    const high = sheetTerms(roundId, Math.max(B.minValue, pre * (1 + B.termNoiseMax)), f, ctx);
    const r = B.rounds[roundId];
    const dilutionAtMax = t.maxRaise / (pre + t.maxRaise);
    const reason = termSheetBlocked(state, roundId, ctx);
    return {
      roundId,
      available: reason === null,
      reason,
      preMoney: pre,
      minRaise: t.minRaise,
      maxRaise: t.maxRaise,
      offerMinRaise: low.minRaise,
      offerMaxRaise: high.maxRaise,
      dilutionAtMax,
      equityAfterMax: f.founderEquity * (1 - Math.min(1, dilutionAtMax * (t.down ? B.downRoundDilutionMult : 1))),
      targetAtMax: ((pre + t.maxRaise) * r.stepUp) / B.baseMultiple,
      targetWeeks: r.targetWeeks,
      pitchCost: B.pitchCost * scale,
      minRep: r.minRep,
      minRevenue: r.minRevenue * scale,
      down: t.down,
    };
  });
  const sheet = f.termSheet;
  const atMin = sheet ? raiseQuote(state, sheet.minRaise, ctx) : null;
  const atMax = sheet ? raiseQuote(state, sheet.maxRaise, ctx) : null;
  return { stage: f.stage, rounds, termSheet: sheet && atMin && atMax ? { sheet, atMin, atMax } : null };
}

// --- IPO ---------------------------------------------------------------------------------------------------------

export interface IpoEligibility {
  eligible: boolean;
  /** Unmet requirements (empty when eligible). */
  reasons: string[];
  minEra: number;
  minRevenue: number;
  minRep: number;
  minMacroValuation: number;
  floatMin: number;
  floatMax: number;
  /** What listing at floatMin / floatMax would bring now. */
  atMin: IpoQuote;
  atMax: IpoQuote;
}

export function ipoEligibility(state: GameState, ctx: FinanceCtx): IpoEligibility {
  const I = ctx.balance.finance.ipo;
  const reasons = ipoBlockers(state, ctx);
  return {
    eligible: reasons.length === 0,
    reasons,
    minEra: I.minEra,
    minRevenue: I.minRevenue * eraScale(state.world.era, ctx.balance),
    minRep: I.minRep,
    minMacroValuation: I.minMacroValuation,
    floatMin: I.floatMin,
    floatMax: I.floatMax,
    atMin: ipoQuote(state, I.floatMin, ctx),
    atMax: ipoQuote(state, I.floatMax, ctx),
  };
}

// --- summary -----------------------------------------------------------------------------------------------------

export interface PressureDriver {
  label: string;
  /** Pressure points (already × M × difficulty for increases); per week or per event as labelled. */
  points: number;
  /** How often the points land: every week, once at a due date, or on each losing/covenant-breaching quarter close. */
  unit: 'week' | 'once' | 'quarter';
}

export interface BoardSummary {
  pressure: number;
  max: number;
  ultimatumAt: number;
  controlEquity: number;
  hasBoard: boolean;
  /** M('boardPressure') × difficulty: multiplies every increase. */
  mult: number;
  /** Pressure at the max with equity below control: the victory step fires the founder this week. */
  fired: boolean;
  /** Equity below controlEquity: firing is possible once pressure reaches the max. */
  firingPossible: boolean;
  /** What moves the meter now (decay, low runway, targets coming due, the last quarter's loss, covenants). */
  drivers: PressureDriver[];
}

export interface TargetStatus {
  roundId: RoundId | null;
  target: number;
  current: number;
  /** current / target */
  ratio: number;
  dueTick: number;
  weeksLeft: number;
  /** Pressure added if it were evaluated now (0 when met or without a board). */
  pressureIfMissed: number;
}

export interface FinanceSummary {
  founderEquity: number;
  stage: FinanceStage;
  valuation: number;
  valuationParts: ValuationParts;
  annualRevenue: number;
  /** Weeks of cash at last week's burn, null when profitable (economy runway). */
  runwayWeeks: number | null;
  board: BoardSummary;
  targets: TargetStatus[];
  debt: number;
  loans: Loan[];
  creditLimit: number;
  interestLastWeek: number;
  covenantBreaches: number;
  /** Public: market cap, share price, sentiment and this quarter's expectations vs the running quarter. */
  stock: {
    marketCap: number;
    /** Shown (split-adjusted, M28 C14): marketCap / shares / ratio^splits and shares × ratio^splits. */
    sharePrice: number;
    shares: number;
    /** Stock splits so far and the split ratio (finance.ipo.split.ratio). */
    splits: number;
    splitRatio: number;
    sentiment: number;
    expectedRevenue: number;
    expectedNetIncome: number;
    quarterRevenue: number;
    quarterNetIncome: number;
    /** Weeks of the running quarter booked so far. */
    quarterWeeks: number;
    weeksPerQuarter: number;
    /** Trend guidance is built on: last quarter's revenue grown by its recent pace, and the margin it earned. */
    trendRevenue: number;
    trendMargin: number;
    /** The quarter that just closed (null before the first close). `surprise` is the combined revenue and net-income surprise. */
    lastQuarter: { endTick: number; revenue: number; netIncome: number; surprise: number | null } | null;
    buybackRoom: number;
  } | null;
  integrations: Integration[];
  startupDeals: (StartupDeal & { blocked: string | null })[];
  buyoutOffer: BuyoutOffer | null;
  /** What soliciting a buyout would bring now, and why it can't (null = it can). */
  buyout: BuyoutQuote & { blocked: string | null };
}

/**
 * What a guidance choice sets as next quarter's expectations (the `guidance` effect: trend revenue x revenueMult,
 * trend margin + marginDelta). Null when the company is not public. Display only; mirrors financeEffects.
 */
export function guidancePreview(state: GameState, revenueMult: number, marginDelta: number): { revenue: number; netIncome: number; trendRevenue: number } | null {
  const pub = state.finance.public;
  if (!pub) return null;
  const revenue = pub.trendRevenue * revenueMult;
  return { revenue, netIncome: revenue * (pub.trendMargin + marginDelta), trendRevenue: pub.trendRevenue };
}

/** Equity, board pressure with drivers, investor targets, stock, debt and deals in one read. */
export function financeSummary(state: GameState, ctx: FinanceCtx): FinanceSummary {
  const B = ctx.balance.finance;
  const L = B.loans;
  const f = state.finance;
  const board = hasBoard(f);
  const mult = pressureMult(state, ctx.diff);
  const annual = annualRevenueOf(f, ctx.balance);
  const runway = runwayWeeks(state.company);
  const debt = debtOf(f);
  const up = (x: number): number => (board ? x * mult : 0);

  const targets: TargetStatus[] = f.targets.map((t) => {
    const ratio = annual / Math.max(1, t.annualRevenue);
    return {
      roundId: t.roundId,
      target: t.annualRevenue,
      current: annual,
      ratio,
      dueTick: t.dueTick,
      weeksLeft: Math.max(0, t.dueTick - state.tick),
      pressureIfMissed: ratio >= 1 ? 0 : up(B.targetMissPressure * (1 - ratio)),
    };
  });

  const drivers: PressureDriver[] = [{ label: 'Weekly cool-off (per week)', points: -B.pressureDecay, unit: 'week' }];
  if (board && runway !== null && runway < B.lowRunwayWeeks) drivers.push({ label: 'Low runway (per week)', points: up(B.lowRunwayPressure), unit: 'week' });
  for (const t of targets) if (t.pressureIfMissed > 0) drivers.push({
      label: `Revenue target: once at ${formatMonthYear(t.dueTick)} if still short (now ${String(Math.round(t.ratio * 100))}% of target)`,
      points: t.pressureIfMissed,
      unit: 'once',
    });
  const last = f.quarters[f.quarters.length - 1];
  if (last && last.netIncome < 0 && hasInvestors(f)) {
    drivers.push({ label: 'Loss-making quarter (per losing quarter)', points: up(B.lossQuarterPressure * (f.public ? B.publicLossMult : 1)), unit: 'quarter' });
  }
  if (f.public && debt > 0) {
    const ok = state.company.cash >= L.covenantCashWeeks * state.company.burn.total && debt <= L.covenantDebtToRevenue * annual;
    if (!ok) drivers.push({ label: 'Loan covenants at risk (at the next quarter close)', points: up(L.breachPressure), unit: 'quarter' });
  }

  const pub = f.public;
  const buyout = buyoutQuote(state, ctx);
  return {
    founderEquity: f.founderEquity,
    stage: f.stage,
    valuation: f.valuation,
    valuationParts: f.valuationParts,
    annualRevenue: annual,
    runwayWeeks: runway,
    board: {
      pressure: f.boardPressure,
      max: B.maxPressure,
      ultimatumAt: B.ultimatumAt,
      controlEquity: B.controlEquity,
      hasBoard: board,
      mult,
      fired: isFired(state, ctx.balance),
      firingPossible: f.founderEquity < B.controlEquity,
      drivers,
    },
    targets,
    debt,
    loans: f.loans,
    creditLimit: creditLimit(state, ctx.balance),
    interestLastWeek: f.interestLastWeek,
    covenantBreaches: f.covenantBreaches,
    stock: pub
      ? {
          marketCap: pub.marketCap,
          sharePrice: pub.marketCap / Math.max(1, pub.shares) / ctx.balance.finance.ipo.split.ratio ** pub.splits,
          shares: pub.shares * ctx.balance.finance.ipo.split.ratio ** pub.splits,
          splits: pub.splits,
          splitRatio: ctx.balance.finance.ipo.split.ratio,
          sentiment: pub.sentiment,
          expectedRevenue: pub.expectedRevenue,
          expectedNetIncome: pub.expectedNetIncome,
          quarterRevenue: f.quarter.revenue,
          quarterNetIncome: f.quarter.netIncome,
          quarterWeeks: f.quarter.weeks,
          weeksPerQuarter: ctx.balance.time.weeksPerQuarter,
          trendRevenue: pub.trendRevenue,
          trendMargin: pub.trendMargin,
          lastQuarter: ((q) => (q ? { endTick: q.endTick, revenue: q.revenue, netIncome: q.netIncome, surprise: q.surprise } : null))(f.quarters[f.quarters.length - 1]),
          buybackRoom: buybackRoom(state, ctx),
        }
      : null,
    integrations: f.integrations,
    startupDeals: f.startupDeals.map((d) => ({ ...d, blocked: buyStartupBlocked(state, d.id) })),
    buyoutOffer: f.buyoutOffer,
    buyout: { ...buyout, blocked: solicitBuyoutBlocked(state) },
  };
}

/** Acquisition quotes for every active rival (cash, plus stock when public), for the M&A screen and bots. */
export function acquisitionOptions(state: GameState, ctx: FinanceCtx): AcquisitionQuote[] {
  const out: AcquisitionQuote[] = [];
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    const cash = acquisitionQuote(state, r.id, { payment: 'cash', price: null }, ctx);
    if (cash) out.push(cash);
    if (isPublic(state)) {
      const stock = acquisitionQuote(state, r.id, { payment: 'stock', price: null }, ctx);
      if (stock) out.push(stock);
    }
  }
  return out;
}
