// Pure read-only derivations of GameState for the UI and bots. Never mutate; never draw randomness.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { dateOfTick } from './calendar';
import type { CalendarDate } from './calendar';
import {
  runwayWeeks as economyRunway,
  eraValue,
  hireFee,
  marketSalary,
  officeMoveCost,
  offerAcceptChance,
  weeklyNet,
} from './economy';
import { mod } from './modifiers';
import { DISCIPLINES, ROLES } from './types';
import type {
  Balance,
  Burn,
  Candidate,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  Discipline,
  Employee,
  GameState,
  Reputation,
  Role,
  RpSource,
} from './types';

export type { CalendarDate };

type TimeConfig = Pick<typeof BALANCE.time, 'epoch' | 'endTick'>;

const MONTH_ABBREVIATIONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTHS_PER_QUARTER = 3;

export function tickToDate(tick: number, time: TimeConfig = BALANCE.time): CalendarDate {
  return dateOfTick(tick, time.epoch);
}

export function currentDate(state: GameState, time: TimeConfig = BALANCE.time): CalendarDate {
  return tickToDate(state.tick, time);
}

/** ISO-style `YYYY-MM-DD`. */
export function formatDate(tick: number, time: TimeConfig = BALANCE.time): string {
  const { year, month, day } = tickToDate(tick, time);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** e.g. `Jan 1978`. */
export function formatMonthYear(tick: number, time: TimeConfig = BALANCE.time): string {
  const { year, month } = tickToDate(tick, time);
  return `${MONTH_ABBREVIATIONS[month - 1] ?? '???'} ${year}`;
}

/** Calendar quarter (1..4) the tick's Monday falls in. */
export function quarterOf(tick: number, time: TimeConfig = BALANCE.time): { year: number; quarter: number } {
  const { year, month } = tickToDate(tick, time);
  return { year, quarter: Math.floor((month - 1) / MONTHS_PER_QUARTER) + 1 };
}

export function weeksRemaining(state: GameState, time: TimeConfig = BALANCE.time): number {
  return Math.max(0, time.endTick - state.tick);
}

export function isGameOver(state: GameState): boolean {
  return state.status !== 'running';
}

// --- economy (docs/specs/economy.md) -------------------------------------------------------------
// Selectors take the balance/difficulty tables as defaulted parameters (like the calendar ones above) so
// tests and the balance harness can pass overrides.

type EconomyConfig = DeepReadonly<Balance['economy']>;
type DifficultyTable = Readonly<Record<Difficulty, DifficultyMods>>;

export function cash(state: GameState): number {
  return state.company.cash;
}

/** Net cash flow per week (revenue − COGS − marketing − burn), last tick. Negative = burning. */
export function netWeekly(state: GameState): number {
  return weeklyNet(state.company);
}

/** Weeks of runway at last week's net outflow, or null when the company is profitable (net ≥ 0). */
export function runwayWeeks(state: GameState): number | null {
  return economyRunway(state.company);
}

export interface BurnBreakdown extends Burn {
  /** Product costs booked by the cash-flow step alongside burn. */
  cogs: number;
  marketing: number;
  revenue: number;
  /** revenue − cogs − marketing − burn.total */
  net: number;
}

/** Weekly burn by line item plus the product costs and revenue that make up net cash flow. */
export function weeklyBurn(state: GameState): BurnBreakdown {
  const co = state.company;
  return {
    ...co.burn,
    cogs: co.cogsLastWeek,
    marketing: co.marketingLastWeek,
    revenue: co.revenueLastWeek,
    net: weeklyNet(co),
  };
}

/** RP produced per discipline last tick, with where it came from (tooltips). */
export function rpBreakdown(state: GameState): Record<Discipline, RpSource> {
  return state.company.rpBreakdown;
}

export function rpRates(state: GameState): Record<Discipline, number> {
  return state.company.rpRate;
}

export function totalRpRate(state: GameState): number {
  let total = 0;
  for (const d of DISCIPLINES) total += state.company.rpRate[d];
  return total;
}

/** Employee objects per role (each represents `company.unitSize` people). */
export function headcountByRole(state: GameState): Record<Role, number> {
  const out = {} as Record<Role, number>;
  for (const r of ROLES) out[r] = 0;
  for (const e of state.company.staff) out[e.role] += 1;
  return out;
}

/** Roster size (objects, which the office cap counts) and the people they represent. */
export function headcount(state: GameState): { staff: number; people: number } {
  const staff = state.company.staff.length;
  return { staff, people: Math.round(staff * state.company.unitSize) };
}

export function averageMorale(state: GameState): number {
  return state.company.morale.avg;
}

export function reputation(state: GameState): Reputation {
  return state.company.reputation;
}

export interface OfficeOption {
  tier: number;
  name: string;
  cap: number;
  /** Scaled cost of moving there now. */
  moveCost: number;
  /** Rent per week there now. */
  rent: number;
  /** null if the move is allowed right now, else why not. */
  blockedReason: string | null;
}

export interface OfficeInfo {
  tier: number;
  name: string;
  cap: number;
  headcount: number;
  rent: number;
  moveWeeksLeft: number;
  up: OfficeOption | null;
  down: OfficeOption | null;
}

/** Current office, its rent and the up/down move options (validation mirrors the moveOffice action). */
export function officeInfo(state: GameState, balance: DeepReadonly<Balance> = BALANCE): OfficeInfo {
  const B = balance.economy;
  const co = state.company;
  const era = state.world.era;
  const rentOf = (tier: number): number =>
    (B.officeTiers[tier]?.rent ?? 0) * eraValue(B.wageIndex, era) * co.unitSize * mod(state, 'rentCost');
  const option = (tier: number): OfficeOption | null => {
    const t = B.officeTiers[tier];
    if (!t) return null;
    const moveCost = officeMoveCost(B, tier, era, co.unitSize);
    let blockedReason: string | null = null;
    if (co.officeMoveWeeksLeft > 0) blockedReason = 'A move is already in progress.';
    else if (tier < co.officeTier && co.staff.length > t.cap) blockedReason = `Too many staff for the ${t.name}.`;
    else if (co.cash < moveCost) blockedReason = 'Not enough cash.';
    return { tier, name: t.name, cap: t.cap, moveCost, rent: rentOf(tier), blockedReason };
  };
  const cur = B.officeTiers[co.officeTier];
  return {
    tier: co.officeTier,
    name: cur?.name ?? '?',
    cap: cur?.cap ?? 0,
    headcount: co.staff.length,
    rent: rentOf(co.officeTier),
    moveWeeksLeft: co.officeMoveWeeksLeft,
    up: option(co.officeTier + 1),
    down: co.officeTier > 0 ? option(co.officeTier - 1) : null,
  };
}

/** Current market salary for someone of this role and skill (the pay benchmark for morale and asks). */
export function marketSalaryFor(
  state: GameState,
  who: Pick<Employee, 'role' | 'skill'>,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyTable = DIFFICULTY,
): number {
  return marketSalary(
    who.role,
    who.skill,
    state.world.era,
    state.company.unitSize,
    balance.economy,
    state.research.modifiers,
    difficulty[state.difficulty],
  );
}

/** salary / market salary (1 = paid at market). */
export function payRatio(
  state: GameState,
  e: Pick<Employee, 'role' | 'skill' | 'salary'>,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyTable = DIFFICULTY,
): number {
  const mkt = marketSalaryFor(state, e, balance, difficulty);
  return mkt > 0 ? e.salary / mkt : 1;
}

export interface HireQuote {
  fee: number;
  /** Lowest offer the candidate will consider. */
  minOffer: number;
  /** Probability they accept this salary. */
  acceptChance: number;
}

/** Hiring fee and acceptance odds of offering `salary` to a candidate. */
export function hireQuote(
  state: GameState,
  cand: Pick<Candidate, 'askSalary'>,
  salary: number,
  balance: DeepReadonly<Balance> = BALANCE,
): HireQuote {
  const B: EconomyConfig = balance.economy;
  return {
    fee: hireFee(salary, B, state.research.modifiers),
    minOffer: cand.askSalary * B.minOfferFrac,
    acceptChance: offerAcceptChance(salary, cand.askSalary, B),
  };
}

export interface Alert {
  id: string;
  level: 'warn' | 'bad';
  text: string;
}

/** Dashboard alerts: bankruptcy countdown, low runway, low morale, pending event. */
export function alerts(state: GameState, balance: DeepReadonly<Balance> = BALANCE): Alert[] {
  const B = balance.economy;
  const co = state.company;
  const out: Alert[] = [];
  if (co.negativeCashWeeks > 0) {
    const left = Math.max(0, B.bankruptWeeks - co.negativeCashWeeks);
    out.push({
      id: 'bankrupt',
      level: 'bad',
      text: `Out of cash: bankruptcy in ${left} week${left === 1 ? '' : 's'} unless cash turns positive.`,
    });
  } else {
    const rw = runwayWeeks(state);
    if (rw !== null && rw < B.alertRunwayWeeks) {
      out.push({ id: 'runway', level: 'warn', text: `Runway is under ${B.alertRunwayWeeks} weeks (${rw.toFixed(1)}).` });
    }
  }
  if (co.staff.some((e) => !e.isFounder) && co.morale.avg < B.alertMorale) {
    out.push({ id: 'morale', level: 'warn', text: `Average morale is low (${Math.round(co.morale.avg)}); expect quits.` });
  }
  if (state.events.pending) out.push({ id: 'event', level: 'warn', text: 'An event needs your decision.' });
  return out;
}

/** M(key): combined tech/doctrine modifier. */
export { mod };
