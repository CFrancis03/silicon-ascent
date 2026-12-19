// One "net per week / runway" for every screen (M24 F2). Display only: pure reads of GameState, no rule, no state.
// The booked figures are the Finance "Where your money goes" ones (`cashFlow`: revenue minus every outflow, loan
// interest and principal included). The committed figures swap in what the company is paying *right now*
// (current salaries, rent, compute, marketing budgets), so a hire, an office move or a budget change shows at once
// instead of a week later. `economy.ts:weeklyNet` / `runwayWeeks` stay as they are: events and the harness read them.
import { ALERTS, BALANCE, DIFFICULTY } from '../data/balance';
import { contractResearchQuote } from './contractResearch';
import { runDifficulty } from './easeIn';
import { computeBurn } from './economy';
import { eraScale } from './scale';
import type { Balance, DeepReadonly, GameState, VictoryPath } from './types';
import { victoryPaths } from './victorySelectors';

export interface MoneyLines {
  /** $/week. */
  salaries: number;
  rent: number;
  compute: number;
  other: number;
  /** Fulfilment contract retainer (burn.contracts); contract fees stay in cogs. */
  contracts: number;
  marketing: number;
  cogs: number;
  interest: number;
  principal: number;
  integrations: number;
  listing: number;
  /** M30 D15 contract research ($/week; booked: last week's spend, committed: what the budget buys next week). */
  contractResearch: number;
}

export interface MoneyFigures {
  revenue: number;
  outflow: number;
  net: number;
  /** Weeks of cash at this pace; null when not losing money. */
  runway: number | null;
  lines: MoneyLines;
}

export interface MoneyView {
  /** What the finance step booked last week; identical to `cashFlow(state).net`. */
  booked: MoneyFigures;
  /** The same with today's staff, office, compute and marketing budgets. */
  committed: MoneyFigures;
  /** committed.net - booked.net: what decisions since the last tick change per week. */
  decisionDelta: number;
}

/** What a decision would change before it is booked (all optional). */
export interface MoneyWhatIf {
  /** Extra salaries ($/week), each extra head also adds the per-head overhead. */
  addSalary?: number;
  addHeads?: number;
  /** Replace the office tier (moving). */
  officeTier?: number;
  /** Change in the sum of product marketing budgets ($/week). */
  addMarketing?: number;
  /** One-off cash change before the pace starts (a hiring fee is negative). */
  cashDelta?: number;
}

const runwayOf = (cash: number, net: number): number | null => (net < 0 ? Math.max(0, cash) / -net : null);

function loanFlow(state: GameState, balance: DeepReadonly<Balance>): { interest: number; principal: number } {
  const W = balance.time.weeksPerYear;
  let interest = 0;
  let principal = 0;
  for (const l of state.finance.loans) {
    interest += (l.principal * l.rateAnnual) / W;
    const called = l.calledDueTick !== null && l.calledDueTick <= state.tick;
    principal += called ? l.principal : Math.min(l.principal, l.original / l.termWeeks);
  }
  return { interest, principal };
}

function figures(revenue: number, cash: number, lines: MoneyLines): MoneyFigures {
  const outflow =
    lines.salaries +
    lines.rent +
    lines.compute +
    lines.other +
    lines.contracts +
    lines.marketing +
    lines.cogs +
    lines.interest +
    lines.principal +
    lines.integrations +
    lines.listing +
    lines.contractResearch;
  const net = revenue - outflow;
  return { revenue, outflow, net, runway: runwayOf(cash, net), lines };
}

/** Sum of live product marketing budgets (what the market step books as `marketingLastWeek` next tick). */
export function committedMarketing(state: GameState): number {
  let total = 0;
  for (const p of state.products) if (p.stage !== 'development' && p.stage !== 'retired') total += p.marketingBudget;
  return total;
}

export function moneyView(state: GameState, balance: DeepReadonly<Balance> = BALANCE, whatIf: MoneyWhatIf = {}): MoneyView {
  const co = state.company;
  const { interest, principal } = loanFlow(state, balance);
  let integrations = 0;
  for (const it of state.finance.integrations) integrations += it.weeklyCost;
  const listing = state.finance.public ? balance.finance.ipo.publicCost * eraScale(state.world.era, balance) : 0;
  const shared = { cogs: co.cogsLastWeek, interest, principal, integrations, listing };

  const booked = figures(co.revenueLastWeek, co.cash, {
    salaries: co.burn.salaries,
    rent: co.burn.rent,
    compute: co.burn.compute,
    other: co.burn.other,
    contracts: co.burn.contracts,
    marketing: co.marketingLastWeek,
    contractResearch: co.contractResearch.spend,
    ...shared,
  });

  const heads = whatIf.addHeads ?? 0;
  const now = computeBurn(
    {
      staff: co.staff,
      officeTier: whatIf.officeTier ?? co.officeTier,
      compute: co.compute,
      unitSize: co.unitSize,
      wageIndex: co.wageIndex,
      contractRetainerLastWeek: co.contractRetainerLastWeek,
    },
    state.world.era,
    balance.economy,
    state.research.modifiers,
  );
  const perHead = co.staff.length > 0 ? now.other / co.staff.length : 0;
  const withHeads =
    heads > 0
      ? { other: now.other + (perHead > 0 ? perHead * heads : headOverhead(state, balance) * heads) }
      : { other: now.other };
  const committed = figures(co.revenueLastWeek, co.cash + (whatIf.cashDelta ?? 0), {
    salaries: now.salaries + (whatIf.addSalary ?? 0),
    rent: now.rent,
    compute: now.compute,
    other: withHeads.other,
    contracts: now.contracts,
    marketing: committedMarketing(state) + (whatIf.addMarketing ?? 0),
    contractResearch: contractResearchQuote(state, state.company.contractResearch.budget, state.company.contractResearch.discipline, {
      balance,
      diff: runDifficulty(state, DIFFICULTY[state.difficulty]),
    }).spend,
    ...shared,
  });
  return { booked, committed, decisionDelta: committed.net - booked.net };
}

/** Overhead per head ($/week) when the company has nobody to average over. */
function headOverhead(state: GameState, balance: DeepReadonly<Balance>): number {
  return balance.economy.otherOpexPerHead * state.company.wageIndex * state.company.unitSize;
}

/** Headline net per week: the committed pace (equal to the booked one right after a tick). */
export function displayNet(state: GameState, balance: DeepReadonly<Balance> = BALANCE): number {
  return moneyView(state, balance).committed.net;
}

/** Headline runway in weeks (committed pace, loans included); null when not losing money. */
export function displayRunway(state: GameState, balance: DeepReadonly<Balance> = BALANCE): number | null {
  return moneyView(state, balance).committed.runway;
}

export type MoneyTone = 'ok' | 'warn' | 'danger';

/** Colour of the runway readout, on the committed runway (same thresholds as `runwayTone`). */
export function displayRunwayTone(state: GameState, balance: DeepReadonly<Balance> = BALANCE): MoneyTone {
  const B = balance.economy;
  if (state.company.negativeCashWeeks > 0) return 'danger';
  const rw = displayRunway(state, balance);
  if (rw === null) return 'ok';
  if (rw < B.alertRunwayWeeks) return 'danger';
  return rw < B.runwayCautionWeeks ? 'warn' : 'ok';
}

export interface RunwayChange {
  before: number | null;
  after: number | null;
  /** committed net after - before ($/week). */
  deltaNet: number;
}

/** Committed runway before and after a state change; null when the committed pace did not change. */
export function runwayChange(before: GameState, after: GameState, balance: DeepReadonly<Balance> = BALANCE): RunwayChange | null {
  const a = moneyView(before, balance).committed;
  const b = moneyView(after, balance).committed;
  const deltaNet = b.net - a.net;
  if (Math.abs(deltaNet) < 1 && a.runway === b.runway) return null;
  return { before: a.runway, after: b.runway, deltaNet };
}

/** Money warnings worth stopping the clock for (M24 F1). */
export interface MoneyTrouble {
  /** Cash is at or below zero and the bankruptcy countdown has started. */
  broke: boolean;
  /** Runway (committed) is under the alert threshold. */
  lowRunway: boolean;
}

export function moneyTrouble(state: GameState, balance: DeepReadonly<Balance> = BALANCE): MoneyTrouble {
  const rw = displayRunway(state, balance);
  return {
    broke: state.company.negativeCashWeeks > 0,
    lowRunway: rw !== null && rw < balance.economy.alertRunwayWeeks,
  };
}

/** Which new trouble appeared between two consecutive states (edge only), or null. */
export function newMoneyTrouble(prev: GameState, next: GameState, balance: DeepReadonly<Balance> = BALANCE): 'broke' | 'lowRunway' | null {
  const a = moneyTrouble(prev, balance);
  const b = moneyTrouble(next, balance);
  if (b.broke && !a.broke) return 'broke';
  if (b.lowRunway && !a.lowRunway && !b.broke) return 'lowRunway';
  return null;
}

// --- defeat post-mortem -----------------------------------------------------------------------------------

export interface PostMortem {
  lines: string[];
}

const EDGE = 4;

const avg = (xs: readonly number[]): number => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

function trend(label: string, from: number, to: number, fmt: (n: number) => string): string {
  const rel = from === 0 ? (to === 0 ? 0 : 1) : (to - from) / Math.abs(from);
  if (Math.abs(rel) < 0.05) return `${label} held near ${fmt(to)} a week`;
  return `${label} ${rel > 0 ? 'rose' : 'fell'} from ${fmt(from)} to ${fmt(to)} a week`;
}

const median = (xs: readonly number[]): number => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};

const PATH_NAME: Record<VictoryPath, string> = {
  marketCap: 'Market cap',
  dominance: 'Dominance',
  moonshot: 'Moonshot',
  legacy: 'Legacy',
};

/** "Cash ran out over N weeks: from $A to $B." over a cash window (from its last peak to its end). */
function cashRanOutText(c: readonly number[], fmt: (n: number) => string): string {
  const n = c.length;
  let peak = 0;
  for (let i = 0; i < n; i++) if ((c[i] ?? 0) >= (c[peak] ?? 0)) peak = i;
  const weeks = n - 1 - peak;
  return `Cash ran out over ${String(weeks)} week${weeks === 1 ? '' : 's'}: from ${fmt(c[peak] ?? 0)} to ${fmt(c[n - 1] ?? 0)}.`;
}

/** The bankruptcy headline over the post-mortem window (null when the history is too short). */
export function cashRanOutLine(state: GameState, fmt: (n: number) => string): string | null {
  const cash = state.history.cash;
  const n = Math.min(ALERTS.postMortem.window, cash.length, state.history.revenue.length);
  if (n < 2 * EDGE + 1) return null;
  return cashRanOutText(cash.slice(-n), fmt);
}

/**
 * Two or three plain lines on how the run got here, from the last half-year of `history.cash` and
 * `history.revenue`. Weekly spending is revenue minus the change in cash; the first and last four weeks are
 * summarised by their median, so a one-off charge (an event, a deal, severance) or a funding round does not read as
 * a change in weekly spending (M26 L13); a big one-off gets its own line. A time-out defeat leads with how close each
 * victory path got, and the "costs grew" cause is only given while the company was losing money.
 */
export function postMortem(state: GameState, fmt: (n: number) => string): PostMortem {
  const lines: string[] = [];
  const out = state.outcome;
  if (out && out.kind === 'defeat' && out.reason === 'timeout') {
    const paths = victoryPaths(state).slice().sort((a, b) => b.progress - a.progress);
    lines.push(
      `Time ran out before any victory path finished. How close each got: ${paths
        .map((p) => `${PATH_NAME[p.path]} ${String(Math.round(p.progress * 100))}%${p.blocker ? ` (${p.blocker.replace(/\.$/, '')})` : ''}`)
        .join('; ')}.`,
    );
  }
  const cash = state.history.cash;
  const rev = state.history.revenue;
  const n = Math.min(ALERTS.postMortem.window, cash.length, rev.length);
  if (n < 2 * EDGE + 1) return { lines };
  const c = cash.slice(-n);
  const r = rev.slice(-n);
  const spend: number[] = [];
  for (let i = 1; i < n; i++) spend.push(Math.max(0, (r[i] ?? 0) - ((c[i] ?? 0) - (c[i - 1] ?? 0))));
  const spendFrom = median(spend.slice(0, EDGE));
  const spendTo = median(spend.slice(-EDGE));
  const revFrom = avg(r.slice(0, EDGE));
  const revTo = avg(r.slice(-EDGE));
  if (out && out.kind === 'defeat' && out.reason === 'bankruptcy') lines.push(cashRanOutText(c, fmt));
  lines.push(`${trend('Spending', spendFrom, spendTo, fmt)}; ${trend('revenue', revFrom, revTo, fmt)}.`);
  const typical = median(spend);
  let oneOff = 0;
  for (const x of spend) if (typical > 0 && x > ALERTS.postMortem.oneOffMult * typical) oneOff += x - typical;
  if (oneOff > 0) lines.push(`One-off charges of about ${fmt(oneOff)} (events, deals, severance) also hit in the last half-year; they are not counted as weekly spending.`);
  const losing = spendTo > revTo;
  const spendGrew = spendTo - spendFrom;
  const revFell = revFrom - revTo;
  if (losing && (spendGrew > 0 || revFell > 0)) {
    lines.push(
      spendGrew >= revFell
        ? 'Costs grew faster than sales could cover. Hiring, rent and marketing add up fast against a thin product line.'
        : 'Sales fell away while costs stayed up. A price war, an ageing product or a lost event can do that: check the Products and Market screens.',
    );
  }
  return { lines };
}
