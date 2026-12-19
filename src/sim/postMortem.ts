// M31 bankruptcy post-mortem (docs/specs/first-hour-m31.md §3): the three costs that sank the company, with the week
// each started, from what is already in state (weekly cash and revenue history, staff hire weeks and salaries, product
// launch weeks and budgets, loans, rounds, era changes). Display only: no rule, no state. Known approximation: staff
// who were fired or quit are not in the payroll estimate, and salaries are today's.
import { ALERTS, BALANCE } from '../data/balance';
import type { AlertKnobs } from '../data/balance';
import { gameData } from '../data';
import type { AdviceScreen } from './advisor';
import { eraValue, rampWageIndex } from './economy';
import { cashRanOutLine } from './moneyView';
import { isLiveStage } from './products';
import { officeInfo } from './selectors';
import type { Balance, DeepReadonly, GameData, GameState } from './types';

export type DeathCauseId = 'payroll' | 'no-product' | 'office' | 'marketing' | 'debt' | 'revenue-drop' | 'era-costs' | 'one-off';

export interface DeathCause {
  cause: DeathCauseId;
  /** The week it started (clamped to the first history week). */
  startTick: number;
  /** Started before the history window: show "before {date}". */
  clipped: boolean;
  /** $ it cost over the window, to the end: the ranking key. */
  cost: number;
  /** ≤ 24 words with the numbers. */
  text: string;
  numbers: Record<string, number>;
  screen: AdviceScreen;
}

export interface BankruptcyPostMortem {
  /** "Cash ran out over N weeks: from $A to $B." ('' when the history is too short). */
  headline: string;
  /** ≤ maxCauses, largest cost first. */
  causes: DeathCause[];
}

export type PostMortemKnobs = AlertKnobs['postMortem'];

/** Table order (the tie-break). */
export const DEATH_CAUSE_ORDER: readonly DeathCauseId[] = ['payroll', 'no-product', 'office', 'marketing', 'debt', 'revenue-drop', 'era-costs', 'one-off'];

/** Fewest baseline weeks before a week can count as a one-off (as the defeat summary's edge). */
const ONE_OFF_MIN_WEEKS = 4;

/** Weeks of revenue averaged for the drop's peak and final level (a quarter). */
const QUARTER_WEEKS = 13;

const median = (xs: readonly number[]): number => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};

const plural = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

interface Window {
  n: number;
  /** Tick of sample i. */
  tickAt: (i: number) => number;
  /** First sample index at or after tick t (n when none). */
  indexOf: (t: number) => number;
  cash: number[];
  rev: number[];
  /** Weekly spend (index 0 is 0: no previous week). */
  spend: number[];
  /** Non-founder salaries of today's staff hired by each week. */
  payroll: number[];
}

function windowOf(state: GameState, balance: DeepReadonly<Balance>): Window | null {
  const n = Math.min(state.history.cash.length, state.history.revenue.length);
  if (n < 2) return null;
  const cash = state.history.cash.slice(-n);
  const rev = state.history.revenue.slice(-n);
  const first = state.tick - (n - 1);
  const tickAt = (i: number): number => first + i;
  const indexOf = (t: number): number => Math.min(n, Math.max(0, t - first));
  const inflow = new Map<number, number>();
  const add = (t: number, x: number): void => {
    inflow.set(t, (inflow.get(t) ?? 0) + x);
  };
  for (const r of state.finance.rounds) add(r.tick, r.raised * (1 - balance.finance.roundFee));
  for (const l of state.finance.loans) add(l.takenTick, l.original);
  const spend = [0];
  for (let i = 1; i < n; i++) spend.push(Math.max(0, (rev[i] ?? 0) - ((cash[i] ?? 0) - (cash[i - 1] ?? 0)) + (inflow.get(tickAt(i)) ?? 0)));
  const hires = state.company.staff.filter((e) => !e.isFounder).map((e) => ({ t: e.hiredTick, s: e.salary }));
  hires.sort((a, b) => a.t - b.t);
  const scale = payScale(state, first, balance);
  const payroll: number[] = [];
  let h = 0;
  let p = 0;
  for (let i = 0; i < n; i++) {
    while (h < hires.length && (hires[h]?.t ?? Infinity) <= tickAt(i)) {
      p += hires[h]?.s ?? 0;
      h += 1;
    }
    payroll.push(p * (scale[i] ?? 1));
  }
  return { n, tickAt, indexOf, cash, rev, spend, payroll };
}

/**
 * Pay level of each week from `from` to now relative to today's (salaries are re-indexed to wageIndex × unitSize
 * every week, so today's salaries overstate earlier weeks after an era change). Replays the staff step's ramps from
 * `world.eraHistory`: the pay level climbs linearly over wageRampWeeks, the unit size lerps toward its era target.
 */
function payScale(state: GameState, from: number, balance: DeepReadonly<Balance>): number[] {
  const B = balance.economy;
  const eras = [...state.world.eraHistory].sort((a, b) => a.tick - b.tick);
  const eraAt = (t: number): number => {
    let era = 1;
    for (const e of eras) if (e.tick <= t) era = e.era;
    return era;
  };
  const start = Math.min(from, state.meta.startTick);
  let era = eraAt(start);
  let wage = eraValue(B.wageIndex, era);
  let unit = eraValue(B.unitSizeByEra, era);
  const levels: number[] = [];
  for (let t = start; t <= state.tick; t++) {
    era = eraAt(t);
    wage = rampWageIndex(wage, era, B);
    const target = eraValue(B.unitSizeByEra, era);
    const lerped = unit + (target - unit) * B.unitSizeLerp;
    unit = Math.abs(target - lerped) < B.unitSizeSnap ? target : lerped;
    if (t >= from) levels.push(wage * unit);
  }
  const now = levels[levels.length - 1] ?? 1;
  return levels.map((x) => (now > 0 ? x / now : 1));
}

type Draft = Omit<DeathCause, 'clipped'>;

interface Input {
  state: GameState;
  w: Window;
  k: PostMortemKnobs;
  fmt: (n: number) => string;
  balance: DeepReadonly<Balance>;
  data: GameData;
}

function payrollCause({ w, k, fmt }: Input): Draft | null {
  const over = (i: number): boolean => (w.payroll[i] ?? 0) > k.payrollMult * (w.rev[i] ?? 0);
  let last = w.n - 1;
  while (last >= 0 && !over(last)) last -= 1;
  if (last < 0) return null;
  let s = last;
  while (s > 0 && over(s - 1)) s -= 1;
  let cost = 0;
  for (let i = s; i < w.n; i++) cost += Math.max(0, (w.payroll[i] ?? 0) - k.payrollMult * (w.rev[i] ?? 0));
  const weeks = last - s + 1;
  const payroll = w.payroll[last] ?? 0;
  let revenue = 0;
  for (let i = s; i <= last; i++) revenue += w.rev[i] ?? 0;
  revenue /= weeks;
  return {
    cause: 'payroll',
    startTick: w.tickAt(s),
    cost,
    text: `Payroll outran revenue for ${plural(weeks, 'week', 'weeks')}: ${fmt(payroll)}/wk of salaries against ${fmt(revenue)}/wk of sales, ${fmt(cost)} in all.`,
    numbers: { weeks, payroll, revenue, cost },
    screen: 'people',
  };
}

function noProductCause({ state, w, fmt }: Input): Draft | null {
  let firstLaunch: number | null = null;
  for (const p of state.products) if (p.launchedTick !== null && (firstLaunch === null || p.launchedTick < firstLaunch)) firstLaunch = p.launchedTick;
  const due = state.meta.startTick + ALERTS.advisor.noProductWeeks;
  if (firstLaunch !== null && firstLaunch <= due) return null;
  const end = firstLaunch ?? state.tick + 1;
  let cost = 0;
  for (let i = Math.max(1, w.indexOf(due)); i < w.n && w.tickAt(i) < end; i++) cost += w.spend[i] ?? 0;
  const weeks = end - due;
  return {
    cause: 'no-product',
    startTick: due,
    cost,
    text:
      firstLaunch === null
        ? `Nothing was ever on sale: ${fmt(cost)} spent after week ${String(ALERTS.advisor.noProductWeeks)} with no product to pay for it.`
        : `The first product shipped ${plural(weeks, 'week', 'weeks')} late: ${fmt(cost)} spent before anything was on sale.`,
    numbers: { weeks, cost },
    screen: 'products',
  };
}

function officeCause({ state, w, k, fmt, balance }: Input): Draft | null {
  const tier = state.company.officeTier;
  const prev = balance.economy.officeTiers[tier - 1];
  if (tier < 1 || !prev) return null;
  const staff = [...state.company.staff].sort((a, b) => a.hiredTick - b.hiredTick || (a.id < b.id ? -1 : 1));
  const needed = staff[prev.cap]?.hiredTick ?? w.tickAt(0);
  const info = officeInfo(state, balance);
  let cost = 0;
  let weeks = 0;
  for (let i = w.indexOf(needed); i < w.n; i++) {
    const x = info.rent - k.officeRentFrac * (w.rev[i] ?? 0);
    if (x > 0) {
      cost += x;
      weeks += 1;
    }
  }
  return {
    cause: 'office',
    startTick: needed,
    cost,
    text: `The ${info.name} cost ${fmt(info.rent)}/wk in rent, over ${String(Math.round(k.officeRentFrac * 100))}% of revenue for ${plural(weeks, 'week', 'weeks')}: ${fmt(cost)}.`,
    numbers: { rent: info.rent, weeks, cost },
    screen: 'people',
  };
}

function marketingCause({ state, w, k, fmt }: Input): Draft | null {
  const mult = ALERTS.advisor.marketingRevenueMult;
  let cost = 0;
  let start: number | null = null;
  let budget = 0;
  let revenue = 0;
  const firstTick = w.tickAt(0);
  for (const p of state.products) {
    if (!isLiveStage(p.stage) || p.launchedTick === null) continue;
    const from = Math.max(p.launchedTick + k.ramp, firstTick);
    const weeks = state.tick - from;
    const rev = p.last.revenue + p.last.feeRevenue;
    const excess = p.marketingBudget - mult * rev;
    if (weeks <= 0 || excess <= 0) continue;
    cost += excess * weeks;
    budget += p.marketingBudget;
    revenue += rev;
    if (start === null || from < start) start = from;
  }
  if (start === null) return null;
  return {
    cause: 'marketing',
    startTick: start,
    cost,
    text: `Marketing ran at ${fmt(budget)}/wk against ${fmt(revenue)}/wk of sales: about ${fmt(cost)} more than it earned back.`,
    numbers: { budget, revenue, cost },
    screen: 'products',
  };
}

function debtCause({ state, w, fmt, balance }: Input): Draft | null {
  const loans = state.finance.loans;
  if (loans.length === 0) return null;
  const W = balance.time.weeksPerYear;
  const firstTick = w.tickAt(0);
  let cost = 0;
  let start = Infinity;
  let borrowed = 0;
  for (const l of loans) {
    start = Math.min(start, l.takenTick);
    borrowed += l.original;
    const step = l.termWeeks > 0 ? l.original / l.termWeeks : l.original;
    for (let t = Math.max(l.takenTick, firstTick); t < state.tick; t++) {
      const owed = Math.max(0, l.original - (t - l.takenTick) * step);
      if (owed <= 0) break;
      cost += (owed * l.rateAnnual) / W + Math.min(owed, step);
    }
  }
  const weeks = state.tick - Math.max(start, firstTick);
  return {
    cause: 'debt',
    startTick: start,
    cost,
    text: `Loan payments took ${fmt(cost)} over ${plural(weeks, 'week', 'weeks')}: interest and repayments on ${fmt(borrowed)} borrowed.`,
    numbers: { cost, weeks, borrowed },
    screen: 'finance',
  };
}

function revenueDropCause({ state, w, k, fmt }: Input): Draft | null {
  if (w.n < QUARTER_WEEKS + 1) return null;
  const mean: number[] = [];
  let run = 0;
  for (let i = 0; i < w.n; i++) {
    run += w.rev[i] ?? 0;
    if (i >= QUARTER_WEEKS) run -= w.rev[i - QUARTER_WEEKS] ?? 0;
    mean.push(i >= QUARTER_WEEKS - 1 ? run / QUARTER_WEEKS : Number.NaN);
  }
  let peakIdx = -1;
  for (let i = QUARTER_WEEKS - 1; i < w.n; i++) if (peakIdx < 0 || (mean[i] ?? 0) >= (mean[peakIdx] ?? 0)) peakIdx = i;
  const peak = mean[peakIdx] ?? 0;
  const final = mean[w.n - 1] ?? 0;
  if (peak <= 0 || final >= (1 - k.dropFrac) * peak) return null;
  let cost = 0;
  for (let i = peakIdx + 1; i < w.n; i++) cost += Math.max(0, peak - (w.rev[i] ?? 0));
  const start = w.tickAt(peakIdx);
  const move = state.rivalActivity.moves.find((m) => (m.kind === 'priceWar' || m.kind === 'copy') && Math.abs(m.tick - start) <= QUARTER_WEEKS);
  const rival = move ? state.rivals.find((r) => r.id === move.rivalId)?.name : undefined;
  const after = move && rival ? ` after ${rival}'s ${move.kind === 'priceWar' ? 'price war' : 'copy'}` : '';
  const weeks = w.n - 1 - peakIdx;
  return {
    cause: 'revenue-drop',
    startTick: start,
    cost,
    text: `Revenue fell from ${fmt(peak)}/wk to ${fmt(final)}/wk over ${plural(weeks, 'week', 'weeks')}${after}: ${fmt(cost)} of sales lost.`,
    numbers: { peak, final, weeks, cost },
    screen: move ? 'rivals' : 'market',
  };
}

function eraCostsCause({ state, w, fmt, balance, data }: Input): Draft | null {
  const firstTick = w.tickAt(0);
  const entry = [...state.world.eraHistory].reverse().find((e) => e.era >= 2 && e.tick >= firstTick);
  if (!entry) return null;
  const B = balance.economy;
  const wPrev = eraValue(B.wageIndex, entry.era - 1);
  const wNew = eraValue(B.wageIndex, entry.era);
  if (!(wNew > wPrev)) return null;
  let cost = 0;
  for (let i = w.indexOf(entry.tick); i < w.n; i++) {
    const ramp = B.wageRampWeeks > 0 ? Math.min(1, (w.tickAt(i) - entry.tick) / B.wageRampWeeks) : 1;
    const wt = wPrev + (wNew - wPrev) * ramp;
    cost += (w.payroll[i] ?? 0) * (1 - wPrev / wt);
  }
  if (cost <= 0) return null;
  const factor = Math.round((wNew / wPrev) * 10) / 10;
  const name = data.eras.find((e) => e.era === entry.era)?.name ?? `Era ${String(entry.era)}`;
  const weeks = state.tick - entry.tick;
  return {
    cause: 'era-costs',
    startTick: entry.tick,
    cost,
    text: `${name} raised pay ×${factor.toFixed(1)}: about ${fmt(cost)} more in salaries over ${plural(weeks, 'week', 'weeks')}.`,
    numbers: { factor, cost, weeks },
    screen: 'finance',
  };
}

/**
 * Weeks whose spend is over oneOffMult × the median of the `window` weeks before them (a trailing median, so a growing
 * company's normal spending does not read as one-off), counting at least ONE_OFF_MIN_WEEKS of baseline.
 */
function oneOffCause({ w, k, fmt }: Input): Draft | null {
  let cost = 0;
  let first = -1;
  let count = 0;
  for (let i = 1 + ONE_OFF_MIN_WEEKS; i < w.n; i++) {
    const typical = median(w.spend.slice(Math.max(1, i - k.window), i));
    const x = w.spend[i] ?? 0;
    if (typical <= 0 || x <= k.oneOffMult * typical) continue;
    if (first < 0) first = i;
    cost += x - typical;
    count += 1;
  }
  if (first < 0) return null;
  return {
    cause: 'one-off',
    startTick: w.tickAt(first),
    cost,
    text: `One-off charges (events, severance, deals, moves) took ${fmt(cost)} in ${plural(count, 'week', 'weeks')}.`,
    numbers: { cost, weeks: count },
    screen: 'events',
  };
}

const CAUSES: Record<DeathCauseId, (input: Input) => Draft | null> = {
  payroll: payrollCause,
  'no-product': noProductCause,
  office: officeCause,
  marketing: marketingCause,
  debt: debtCause,
  'revenue-drop': revenueDropCause,
  'era-costs': eraCostsCause,
  'one-off': oneOffCause,
};

/**
 * What sank a bankrupt company: the existing "Cash ran out" headline and up to three causes, largest cost first
 * (ties: table order); causes under `minShare` of the summed cost are dropped. Works on any state (a running one
 * reads as "what is sinking it").
 */
export function bankruptcyCauses(
  state: GameState,
  fmt: (n: number) => string,
  k: PostMortemKnobs = ALERTS.postMortem,
  balance: DeepReadonly<Balance> = BALANCE,
  data: GameData = gameData,
): BankruptcyPostMortem {
  const headline = cashRanOutLine(state, fmt) ?? '';
  const w = windowOf(state, balance);
  if (!w) return { headline, causes: [] };
  const input: Input = { state, w, k, fmt, balance, data };
  const firstTick = w.tickAt(0);
  const all: DeathCause[] = [];
  for (const id of DEATH_CAUSE_ORDER) {
    const d = CAUSES[id](input);
    if (!d || !(d.cost > 0)) continue;
    const clipped = d.startTick < firstTick || (d.startTick === firstTick && firstTick > state.meta.startTick);
    all.push({ ...d, startTick: Math.max(d.startTick, firstTick), clipped });
  }
  let total = 0;
  for (const c of all) total += c.cost;
  const kept = all.filter((c) => c.cost >= k.minShare * total);
  kept.sort((a, b) => b.cost - a.cost || DEATH_CAUSE_ORDER.indexOf(a.cause) - DEATH_CAUSE_ORDER.indexOf(b.cause));
  return { headline, causes: kept.slice(0, k.maxCauses) };
}
