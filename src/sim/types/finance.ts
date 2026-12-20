// Finance slice (docs/specs/finance.md §2): funding, equity, board, loans, IPO/stock, M&A, company value.
// Field names follow the spec exactly (the events/victory work reads them).
import type { Discipline } from './state';

export const ROUND_IDS = ['angel', 'seed', 'seriesA', 'seriesB', 'seriesC', 'seriesD'] as const;
export type RoundId = (typeof ROUND_IDS)[number];
/** Funding stage: the last round taken, or 'public' after the IPO (finance.md `Stage`). */
export type FinanceStage = 'bootstrap' | RoundId | 'public';
/** Stages in order (a later round has a higher index). */
export const FINANCE_STAGES = ['bootstrap', ...ROUND_IDS, 'public'] as const satisfies readonly FinanceStage[];

export interface FundingRound {
  roundId: RoundId;
  tick: number;
  raised: number;
  preMoney: number;
  postMoney: number;
  /** Fraction of the founder's stake given up (raised / postMoney, × downRoundDilutionMult for a down round). */
  dilution: number;
  down: boolean;
}

export interface TermSheet {
  roundId: RoundId;
  preMoney: number;
  minRaise: number;
  maxRaise: number;
  stepUp: number;
  targetWeeks: number;
  down: boolean;
  /** Dropped at the end of this tick (acceptable up to and including it). */
  expiresTick: number;
}

/** Revenue promised to investors; evaluated (and removed) at dueTick. */
export interface InvestorTarget {
  /** The round that set it; null = a promise made in an event (e.g. the board ultimatum). */
  roundId: RoundId | null;
  /** Annual revenue $ (revenueEma × 52) to reach by dueTick. */
  annualRevenue: number;
  dueTick: number;
}

export interface Loan {
  id: string;
  principal: number;
  original: number;
  rateAnnual: number;
  termWeeks: number;
  takenTick: number;
  /** Covenant call: the whole principal falls due at this tick (null = not called). */
  calledDueTick: number | null;
}

/** One closed quarter of the ledger. */
export interface QuarterRecord {
  endTick: number;
  weeks: number;
  revenue: number;
  cogs: number;
  /** Marketing + burn + integration cost + listing cost. */
  opex: number;
  interest: number;
  netIncome: number;
  /** Earnings surprise s (public only), else null. */
  surprise: number | null;
}

/** The running quarter (accumulated weekly, reset at the quarter close). */
export interface QuarterLedger {
  weeks: number;
  revenue: number;
  cogs: number;
  opex: number;
  interest: number;
  netIncome: number;
}

export interface PublicState {
  ipoTick: number;
  shares: number;
  /** operating × sentiment + cashValue + stakeValue − debt (M27 §2, marketCapOf). */
  marketCap: number;
  sentiment: number;
  /** Basis for guidance (set at each quarter close). */
  trendRevenue: number;
  trendMargin: number;
  /** Expectations for the running quarter ($ per quarter). */
  expectedRevenue: number;
  expectedNetIncome: number;
  buybackThisQuarter: number;
  /**
   * Stock splits so far (M28 C14, display only): shown price = marketCap / shares / ratio^splits, shown shares =
   * shares × ratio^splits (ratio = finance.ipo.split.ratio). Only ever rises.
   */
  splits: number;
}

/** What moved the founder's stake (M28 C13). Retention grants and other event effects are 'event'. */
export type EquityChangeKind = 'round' | 'ipo' | 'stockDeal' | 'buyback' | 'event';

/** One change to the founder's equity (M28 C13): the round id, rival id or event id in `ref`. */
export interface EquityLogEntry {
  tick: number;
  kind: EquityChangeKind;
  ref: string | null;
  before: number;
  after: number;
}

/** Acquired research capacity: RP per week per discipline that decays (attrition) and costs salaries. */
export interface Integration {
  id: string;
  /** Rival id, or the startup deal's name. */
  source: string;
  rpRate: Record<Discipline, number>;
  initialRp: number;
  weeklyCost: number;
}

export interface StartupDeal {
  id: string;
  name: string;
  discipline: Discipline;
  nodeIds: string[];
  rpRate: number;
  weeklyCost: number;
  /** max(rulePrice, valueFrac × company value × share of RP) (M27 §1.3). */
  price: number;
  /** The rule price (tech cost + RP weeks, × premium). Absent on deals from before M27 chunk 3 (price = rule price). */
  rulePrice?: number;
  expiresTick: number;
}

/** A strategic minority stake in a rival (M27 §1.2): a secondary purchase, so the rival's cash never moves. */
export interface Stake {
  rivalId: string;
  /** Fraction owned, a multiple of mna.stakes.step, at most mna.stakes.max. */
  frac: number;
  /** Total $ paid for it. */
  cost: number;
  /** Tick of the first purchase. */
  tick: number;
}

export interface BuyoutOffer {
  /** null = a private-equity bidder. */
  rivalId: string | null;
  price: number;
  expiresTick: number;
}

/** Valuation breakdown (finance.md §3 7d), for tooltips. */
export interface ValuationParts {
  annualRevenue: number;
  /**
   * Revenue growth vs the quarter close a year back (vs the oldest close while revQ is still filling; the base
   * slides week by week toward the next close); 0 while it does not count yet (growthPhase 0).
   */
  growth: number;
  /** How much of the growth premium counts, 0..1: it phases in as quarter closes build up a year of history (M25 F11). */
  growthPhase: number;
  /** 1 + growthPhase × (clamp(1 + growthWeight × growth, growthAdjMin, growthAdjMax) − 1). */
  growthAdj: number;
  repAdj: number;
  marginAdj: number;
  /** world.macro.valuation used. */
  macro: number;
  multiple: number;
  floor: number;
  /** cash − debt */
  netCash: number;
  /** max(minValue, operating + cash + stakeValue − debt): the value with every dollar of cash at 1× and no sentiment (private mark; rivals). */
  fundamental: number;
  /** Operating value: max(floor, annualRevenue × multiple). The only part sentiment multiplies (M27 §2). */
  operating: number;
  /** Cash on hand (may be negative). */
  cash: number;
  /** Σ loan principal. */
  debt: number;
  /** What the cash counts for: cash (private, or ≤ 0), else min(cash, X) + excessCashWeight × excessCash with X = excessCashYears × annualRevenue. */
  cashValue: number;
  /** Public only: cash above X (counted at excessCashWeight); 0 when private. */
  excessCash: number;
  /** Σ stake.frac × rival.valuation (M27 §1.2; 0 until stakes exist). Counts 1×, outside sentiment. */
  stakeValue: number;
  /** Sentiment applied to `operating` (1 when private). */
  sentiment: number;
  /** The company value these parts add up to: max(minValue, operating × sentiment + cashValue + stakeValue − debt). */
  value: number;
  /** M30 L3: 1 + investorRelations.maxLift × ir.level, a factor of `multiple` (1 for rivals and without a programme). */
  irAdj: number;
}

/** M30 L3 investor relations (design-m30-a.md §2). */
export interface InvestorRelations {
  /** Budget, $/week (setInvestorRelations); spent only while public. */
  weekly: number;
  /** 0..1: moves toward 1 − exp(−(spend / revenueEma) / refFrac) at rise (up) or decay (down) per week. */
  level: number;
  /** $ spent in the last finance step (outside net income). */
  spentLastWeek: number;
}

export interface FinanceState {
  /** 0..1 */
  founderEquity: number;
  stage: FinanceStage;
  lastRoundTick: number | null;
  /** Post-money of the last round (a lower pre-money makes a down round). */
  lastPostMoney: number;
  rounds: FundingRound[];
  termSheet: TermSheet | null;
  termSheetCooldownUntil: number;
  targets: InvestorTarget[];
  /** 0..maxPressure */
  boardPressure: number;
  ultimatumCooldownUntil: number;
  /** $/week incl. fee revenue, α = revenueAlpha. */
  revenueEma: number;
  /** revenueEma at the last revQKept quarter closes, oldest first (YoY growth). */
  revQ: number[];
  /** Company value this tick: the private mark, or the market cap when public. */
  valuation: number;
  valuationParts: ValuationParts;
  quarter: QuarterLedger;
  /** Last quartersKept closed quarters, oldest first. */
  quarters: QuarterRecord[];
  loans: Loan[];
  covenantBreaches: number;
  interestLastWeek: number;
  public: PublicState | null;
  integrations: Integration[];
  startupDeals: StartupDeal[];
  /** Strategic stakes in rivals (M27 §1.2). */
  stakes: Stake[];
  buyoutOffer: BuyoutOffer | null;
  buyoutCooldownUntil: number;
  /** Every change to founderEquity, oldest first (M28 C13; written only by withFounderEquity). */
  equityLog: EquityLogEntry[];
  /** M30 L3 investor-relations programme. */
  ir: InvestorRelations;
  /** M39 E1: Conservative earnings-call answers in a row (Hype or Long-term resets it). */
  sandbag: number;
}
