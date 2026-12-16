// Pure read-only derivations of GameState for the UI and bots. Never mutate; never draw randomness.
import { easedDifficulty } from './easeIn';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { boardWarning } from './boardWarning';
import { dateOfTick } from './calendar';
import type { CalendarDate } from './calendar';
import {
  runwayWeeks as economyRunway,
  baseOutput,
  employeeOutput,
  employeeQuitTerms,
  eraValue,
  hireFee,
  marketSalary,
  officeMoveCost,
  offerAcceptChance,
  passiveRp,
  quotedAsk,
  researchEfficiency,
  rosterSeatWeights,
  seatValue,
  teamCoordination,
  teamKey,
  weeklyNet,
} from './economy';
import { decodeMarketSegment } from './marketHistory';
import type { MarketHistorySeries } from './marketHistory';
import { mod } from './modifiers';
import {
  COMPLETE_EPS,
  blockReasons,
  costBreakdown,
  isStartable,
  moonshotChance,
  nodeById,
  nodeCost,
  researchSlotCount,
  techIndex,
  victoryMoonshotKnobs,
} from './research';
import type { BlockReason, CostBreakdown } from './research';
import { DISCIPLINES, ROLES } from './types';
import type {
  Assignment,
  Balance,
  Burn,
  Candidate,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  Discipline,
  Employee,
  GameData,
  GameState,
  Reputation,
  Role,
  RpSource,
  TechNode,
} from './types';

export type { BlockReason, CostBreakdown };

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
/**
 * Difficulty input of a selector: the DIFFICULTY table (indexed by the run's difficulty) or the mods
 * themselves (`ctx.diff`), so harness overrides reach bots and UI alike (docs/specs/bot-api.md).
 */
export type DifficultyInput = DifficultyTable | Readonly<DifficultyMods>;

/**
 * The run's difficulty mods from a table or from mods passed directly, eased to the state's week of the run
 * (economy.md §9) when the state carries its tick and start.
 */
export function diffModsOf(
  state: Pick<GameState, 'difficulty'> & Partial<Pick<GameState, 'tick' | 'meta'>>,
  input: DifficultyInput,
): Readonly<DifficultyMods> {
  const mods = 'researchCostMult' in input ? input : input[state.difficulty];
  return state.tick === undefined || state.meta === undefined ? mods : easedDifficulty(mods, state.tick - state.meta.startTick);
}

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
  difficulty: DifficultyInput = DIFFICULTY,
): number {
  return marketSalary(
    who.role,
    who.skill,
    state.world.era,
    state.company.unitSize,
    balance.economy,
    state.research.modifiers,
    diffModsOf(state, difficulty),
  );
}

/** salary / market salary (1 = paid at market). */
export function payRatio(
  state: GameState,
  e: Pick<Employee, 'role' | 'skill' | 'salary'>,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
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
    minOffer: quotedAsk(cand.askSalary) * B.minOfferFrac,
    acceptChance: offerAcceptChance(salary, cand.askSalary, B),
  };
}

export type RunwayTone = 'ok' | 'warn' | 'danger';

/**
 * Colour of the runway readout: 'danger' while cash is at/below zero or runway < alertRunwayWeeks,
 * 'warn' below runwayCautionWeeks, otherwise (or when profitable) 'ok'.
 */
export function runwayTone(state: GameState, balance: DeepReadonly<Balance> = BALANCE): RunwayTone {
  const B = balance.economy;
  if (state.company.negativeCashWeeks > 0) return 'danger';
  const rw = runwayWeeks(state);
  if (rw === null) return 'ok';
  if (rw < B.alertRunwayWeeks) return 'danger';
  return rw < B.runwayCautionWeeks ? 'warn' : 'ok';
}

export interface FireQuote {
  severance: number;
  cashAfter: number;
  /** Morale/loyalty lost by every other (non-founder) employee. */
  moraleHit: number;
  loyaltyHit: number;
  affected: number;
  /** null if firing is allowed, else why not. Severance may take cash to or below zero (bankruptcy counter). */
  blockedReason: string | null;
}

/** What firing an employee would cost (mirrors the fire action). Null if no such employee. */
export function fireQuote(state: GameState, employeeId: string, balance: DeepReadonly<Balance> = BALANCE): FireQuote | null {
  const B = balance.economy;
  const e = state.company.staff.find((x) => x.id === employeeId);
  if (!e) return null;
  const severance = e.isFounder ? 0 : B.severanceWeeks * e.salary;
  return {
    severance,
    cashAfter: state.company.cash - severance,
    moraleHit: B.fireMoraleHit,
    loyaltyHit: B.fireLoyaltyHit,
    affected: state.company.staff.filter((x) => x.id !== e.id && !x.isFounder).length,
    blockedReason: e.isFounder ? 'The founder cannot be fired.' : null,
  };
}

export interface QuitRiskEntry {
  employeeId: string;
  name: string;
  role: Role;
  /** Weekly quit chance at current morale/loyalty/burnout. */
  pQuit: number;
  /** Part from low morale (damped by loyalty). */
  fromMorale: number;
  /** Part from burnout above the burnout-quit threshold. */
  fromBurnout: number;
}

export interface QuitRisk {
  /** Σ weekly quit chances: expected quits per week. */
  expectedPerWeek: number;
  /** Employees with a non-zero chance, highest first. */
  employees: QuitRiskEntry[];
}

/** Weekly quit risk per employee (founder and people on leave never quit) with its breakdown. */
export function quitRisk(
  state: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): QuitRisk {
  const B = balance.economy;
  const quitMult = mod(state, 'quitChance') * diffModsOf(state, difficulty).quitChanceMult;
  const employees: QuitRiskEntry[] = [];
  let expectedPerWeek = 0;
  for (const e of state.company.staff) {
    const t = employeeQuitTerms(e, quitMult, B);
    if (t.total <= 0) continue;
    expectedPerWeek += t.total;
    employees.push({ employeeId: e.id, name: e.name, role: e.role, pQuit: t.total, fromMorale: t.morale, fromBurnout: t.burnout });
  }
  employees.sort((a, b) => b.pQuit - a.pQuit || (a.employeeId < b.employeeId ? -1 : 1));
  return { expectedPerWeek, employees };
}

/** One row of the staff table (People screen): every sortable stat, derived ones included. */
export interface StaffRow {
  id: string;
  name: string;
  role: Role;
  isFounder: boolean;
  /** Engineers' discipline, else null. */
  specialty: Discipline | null;
  assignment: Assignment;
  /** Team key: 'company', 'research:<discipline>' or 'product:<productId>' (group/sort by team). */
  team: string;
  skill: number;
  /** $/week. */
  salary: number;
  /** Market salary for this role and skill now, $/week. */
  marketSalary: number;
  /** salary / marketSalary (1 = at market); null for the founder, who draws no salary. */
  payRatio: number | null;
  morale: number;
  burnout: number;
  loyalty: number;
  /** Weekly quit probability (0 for the founder and people on leave), as in `quitRisk`. */
  quitRisk: number;
  /** Weeks since hired (founder: since the start of the run). */
  tenureWeeks: number;
  rampWeeksLeft: number;
  leaveWeeksLeft: number;
  crunch: boolean;
  /** Team coordination multiplier (1 = no overload). */
  coordination: number;
  /**
   * Weight of this person's seat in their team (held-fixes.md A4): the best contributors take the first seats, each
   * worth 1 inside the coordination span and less past it. Their routed output (RP, DP, QP, function) = value × seat.
   * 0 for managers, people on leave and benched engineers/designers.
   */
  seat: number;
  /** Individual weekly output (skill, morale, burnout, crunch, ramp; 0 on leave or for managers). */
  output: number;
  /** Discipline this person's RP goes to (research team, or passive RP from a product team), else null. */
  rpDiscipline: Discipline | null;
  /**
   * RP per week this person adds at their current stats, with last week's RP multipliers for that discipline
   * (tech modifiers, data, compute: `rpBreakdown`). Σ over a discipline ≈ `rpRates` (the Research screen).
   */
  rpPerWeek: number;
}

/** Every employee as a StaffRow, in roster order. Derived with the same economy formulas the staff system uses. */
export function staffRows(
  state: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): StaffRow[] {
  const B = balance.economy;
  const co = state.company;
  const diff = diffModsOf(state, difficulty);
  const quitMult = mod(state, 'quitChance') * diff.quitChanceMult;
  const crunchMult = B.crunchOutput * mod(state, 'crunchOutput');
  const baseOut = baseOutput(co.unitSize, state.world.era, co.officeMoveWeeksLeft > 0, B);
  const spanMod = mod(state, 'managerSpan');
  const coord = teamCoordination(co.staff, spanMod, B);
  const rpMult = (d: Discipline): number => {
    const src = co.rpBreakdown[d];
    return src.modMult * src.dataMult * src.computeMult;
  };
  const outputs = co.staff.map((e) => employeeOutput(e, baseOut, crunchMult, B));
  const values = co.staff.map((e, i) => seatValue(e.role, e.assignment, outputs[i] as number, B));
  const seats = rosterSeatWeights(co.staff, values, spanMod, B);
  return co.staff.map((e, i): StaffRow => {
    const team = teamKey(e.assignment);
    const teamCoord = coord.get(team) ?? 1;
    const output = outputs[i] as number;
    const seat = seats[i] as number;
    let rpDiscipline: Discipline | null = null;
    let rpPerWeek = 0;
    const a = e.assignment;
    if (a.kind === 'research') {
      const eff = researchEfficiency(e.role, a.discipline, B);
      if (eff > 0) {
        rpDiscipline = a.discipline;
        rpPerWeek = (values[i] as number) * seat * rpMult(a.discipline);
      }
    } else if (a.kind === 'product') {
      const passive = passiveRp(e.role, e.specialty, B);
      if (passive) {
        rpDiscipline = passive.discipline;
        rpPerWeek = output * passive.rate * rpMult(passive.discipline);
      }
    }
    const mkt = marketSalary(e.role, e.skill, state.world.era, co.unitSize, B, state.research.modifiers, diff);
    return {
      id: e.id,
      name: e.name,
      role: e.role,
      isFounder: e.isFounder,
      specialty: e.specialty,
      assignment: a,
      team,
      skill: e.skill,
      salary: e.salary,
      marketSalary: mkt,
      payRatio: e.isFounder ? null : mkt > 0 ? e.salary / mkt : 1,
      morale: e.morale,
      burnout: e.burnout,
      loyalty: e.loyalty,
      quitRisk: employeeQuitTerms(e, quitMult, B).total,
      tenureWeeks: Math.max(0, state.tick - e.hiredTick),
      rampWeeksLeft: e.rampWeeksLeft,
      leaveWeeksLeft: e.leaveWeeksLeft,
      crunch: e.crunch,
      coordination: teamCoord,
      seat,
      output,
      rpDiscipline,
      rpPerWeek,
    };
  });
}

export type { MarketHistorySeries };

/**
 * One segment's recorded market history (history.market), decoded for charts: owner shares, segment size and
 * the player's revenue there, aligned with `ticks` (older samples every olderEveryWeeks weeks, then weekly for
 * the last recentWeeks). Null when the segment has no history yet.
 */
export function marketHistory(
  state: GameState,
  segmentId: string,
  balance: DeepReadonly<Balance> = BALANCE,
): MarketHistorySeries | null {
  return decodeMarketSegment(state.history.market, segmentId, balance.history.market);
}

/** marketHistory for every recorded segment, by segment id. */
export function marketHistoryAll(state: GameState, balance: DeepReadonly<Balance> = BALANCE): Record<string, MarketHistorySeries> {
  const out: Record<string, MarketHistorySeries> = {};
  for (const id in state.history.market.segments) {
    const h = decodeMarketSegment(state.history.market, id, balance.history.market);
    if (h) out[id] = h;
  }
  return out;
}

export interface DebtInfo {
  debt: number;
  /** Debt the team can carry (grows with engineering output and ops). */
  capacity: number;
  /** debt / capacity: drags dev speed and morale. */
  ratio: number;
  paydownFrac: number;
  maxPaydownFrac: number;
}

export function debtInfo(state: GameState, balance: DeepReadonly<Balance> = BALANCE): DebtInfo {
  const co = state.company;
  return {
    debt: co.techDebt,
    capacity: co.debtCapacity,
    ratio: co.debtRatio,
    paydownFrac: co.debtPaydownFrac,
    maxPaydownFrac: balance.economy.maxPaydownFrac,
  };
}

export interface Alert {
  id: string;
  level: 'warn' | 'bad';
  text: string;
}

/** Dashboard alerts: bankruptcy countdown, low runway, low morale, board control (finance.md §3 7g′), pending event. */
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
  const board = boardWarning(state, balance);
  if (board) out.push(board.alert);
  if (state.events.pending) out.push({ id: 'event', level: 'warn', text: 'An event needs your decision.' });
  return out;
}

/** M(key): combined tech/doctrine modifier. */
export { mod };

// --- research (docs/specs/research.md) -----------------------------------------------------------
// Research selectors take the content (`data`) as a defaulted parameter as well.

type ResearchConfig = DeepReadonly<Balance['research']>;

export type NodeStatusKind = 'owned' | 'available' | 'locked' | 'doctrineLocked';

export interface NodeStatus {
  nodeId: string;
  status: NodeStatusKind;
  /** Why the node can't be started now (empty when owned or available). */
  reasons: BlockReason[];
  /** The same reasons as player-facing text. */
  reasonText: string[];
  queued: boolean;
  queueIndex: number | null;
  active: boolean;
  /** RP already spent on it. */
  progress: number;
}

function nodeName(data: GameData, id: string): string {
  return nodeById(data, id)?.name ?? id;
}

/** Player-facing text for a block reason. */
export function describeBlockReason(reason: BlockReason, data: GameData = gameData): string {
  switch (reason.kind) {
    case 'owned':
      return 'Already researched.';
    case 'doctrineLocked':
      return reason.chosenId === null
        ? 'Locked out by another doctrine.'
        : `Locked out by the ${nodeName(data, reason.chosenId)} doctrine.`;
    case 'missingAll':
      return `Requires ${reason.nodeIds.map((id) => nodeName(data, id)).join(', ')}.`;
    case 'missingAny':
      return `Requires one of ${reason.nodeIds.map((id) => nodeName(data, id)).join(' / ')}.`;
    case 'eraGate':
      return `Available from era ${reason.era}.`;
    case 'tooFarAhead':
      return `Too far ahead of the world (era ${reason.era}).`;
    case 'cooldown':
      return `Retry possible from week ${reason.untilTick}.`;
  }
}

function statusOf(node: TechNode, state: GameState, B: ResearchConfig, data: GameData): NodeStatus {
  const r = state.research;
  const reasons = blockReasons(node, state, B);
  const owned = reasons.length === 1 && reasons[0]?.kind === 'owned';
  const status: NodeStatusKind = owned
    ? 'owned'
    : reasons.some((x) => x.kind === 'doctrineLocked')
      ? 'doctrineLocked'
      : reasons.length === 0
        ? 'available'
        : 'locked';
  const queueIndex = r.queue.indexOf(node.id);
  return {
    nodeId: node.id,
    status,
    reasons: owned ? [] : reasons,
    reasonText: owned ? [] : reasons.map((x) => describeBlockReason(x, data)),
    queued: queueIndex >= 0,
    queueIndex: queueIndex >= 0 ? queueIndex : null,
    active: r.active.includes(node.id),
    progress: r.progress[node.id] ?? 0,
  };
}

/** Status of one node: owned / available / locked (with reasons) / doctrine-locked. Null if unknown. */
export function nodeStatus(
  state: GameState,
  nodeId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): NodeStatus | null {
  const node = nodeById(data, nodeId);
  return node ? statusOf(node, state, balance.research, data) : null;
}

/** Status kind of every node in one pass (tree view colouring). */
export function nodeStatuses(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): Record<string, NodeStatusKind> {
  const out: Record<string, NodeStatusKind> = {};
  const r = state.research;
  for (const n of data.techTree) {
    out[n.id] =
      r.owned[n.id] !== undefined
        ? 'owned'
        : r.locked[n.id] !== undefined
          ? 'doctrineLocked'
          : isStartable(n, r, state.world.era, state.tick, balance.research)
            ? 'available'
            : 'locked';
  }
  return out;
}

/** Current RP cost of a node with its multiplier breakdown (tooltips). Null if unknown. */
export function researchCost(
  state: GameState,
  nodeId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): CostBreakdown | null {
  const node = nodeById(data, nodeId);
  if (!node) return null;
  return costBreakdown(node, state.research, state.world.era, balance.research, diffModsOf(state, difficulty), victoryMoonshotKnobs(state, balance));
}

/**
 * Estimated weeks to finish a node if it were researched from now at the current RP rate of its
 * discipline (using banked RP, at most cost/minWeeks per week; ignores other projects sharing the bank
 * and future cost increases). 0 if owned, null if it would never finish at current rates.
 */
export function researchEta(
  state: GameState,
  nodeId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): number | null {
  const node = nodeById(data, nodeId);
  if (!node) return null;
  if (state.research.owned[node.id] !== undefined) return 0;
  const B = balance.research;
  const cost = nodeCost(node, state.research, state.world.era, B, diffModsOf(state, difficulty), victoryMoonshotKnobs(state, balance));
  const remaining = Math.max(0, cost - (state.research.progress[node.id] ?? 0));
  const perWeekCap = cost / B.minWeeks;
  const rate = state.company.rpRate[node.discipline];
  const bank = state.research.banks[node.discipline];
  const weeksAtCap = Math.ceil(remaining / perWeekCap - COMPLETE_EPS);
  let weeksForRp = 0;
  if (bank < remaining) {
    if (rate <= 0) return null;
    weeksForRp = Math.ceil((remaining - bank) / rate - COMPLETE_EPS);
  }
  return Math.max(1, weeksAtCap, weeksForRp);
}

export interface ResearchPath {
  target: string;
  /** False if the target (or every way to it) is locked out. */
  reachable: boolean;
  /** Missing nodes in a valid research order (prerequisites first, target last); [] if owned. */
  nodes: string[];
  /** Σ current cost of those nodes (an estimate: each purchase raises later costs by k). */
  totalCost: number;
  costByDiscipline: Record<Discipline, number>;
  /** Locked nodes that stand in the way (when unreachable). */
  blockedBy: string[];
}

interface Plan {
  order: string[];
  set: ReadonlySet<string>;
  cost: number;
  /** Doctrine group → node chosen by this plan. */
  groups: ReadonlyMap<string, string>;
}

/**
 * "What do I need for X?": the missing prerequisites of `targetId`, taking for each OR (`any`) list the
 * branch that adds the least cost on top of what the path already needs. Respects doctrine lock-outs
 * (never plans two options of one doctrine group).
 */
export function pathToTarget(
  state: GameState,
  targetId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): ResearchPath {
  const r = state.research;
  const B = balance.research;
  const diff = diffModsOf(state, difficulty);
  const index = techIndex(data);
  const costCache = new Map<string, number>();
  const costOf = (n: TechNode): number => {
    let c = costCache.get(n.id);
    if (c === undefined) {
      c = nodeCost(n, r, state.world.era, B, diff, victoryMoonshotKnobs(state, balance));
      costCache.set(n.id, c);
    }
    return c;
  };
  const blocked = new Set<string>();
  const EMPTY: Plan = { order: [], set: new Set(), cost: 0, groups: new Map() };
  const standaloneMemo = new Map<string, Plan | null>();

  const conflicts = (plan: Plan, extra: Plan): boolean => {
    for (const [group, id] of extra.groups) {
      const mine = plan.groups.get(group);
      if (mine !== undefined && mine !== id) return true;
    }
    return false;
  };

  const standalone = (id: string): Plan | null => {
    if (standaloneMemo.has(id)) return standaloneMemo.get(id) ?? null;
    standaloneMemo.set(id, null); // cycle guard
    const plan = extend(EMPTY, id, new Set());
    standaloneMemo.set(id, plan);
    return plan;
  };

  function extend(plan: Plan, id: string, stack: Set<string>): Plan | null {
    if (r.owned[id] !== undefined || plan.set.has(id)) return plan;
    const node = index.byId.get(id);
    if (!node || stack.has(id)) return null;
    if (r.locked[id] !== undefined) {
      blocked.add(id);
      return null;
    }
    const group = node.doctrineGroup;
    if (group !== null) {
      const planned = plan.groups.get(group);
      const chosen = r.doctrines[group];
      if ((planned !== undefined && planned !== id) || (chosen !== undefined && chosen !== id)) {
        blocked.add(id);
        return null;
      }
    }
    stack.add(id);
    let p: Plan | null = plan;
    for (const pre of node.prereqs.all) {
      p = extend(p, pre, stack);
      if (!p) break;
    }
    if (p && node.prereqs.any.length > 0 && !node.prereqs.any.some((o) => r.owned[o] !== undefined || p?.set.has(o))) {
      const base: Plan = p;
      let best: string | null = null;
      let bestCost = Number.POSITIVE_INFINITY;
      for (const option of node.prereqs.any) {
        const alone = standalone(option);
        if (!alone || conflicts(base, alone)) continue;
        let marginal = 0;
        for (const x of alone.order) {
          if (base.set.has(x)) continue;
          const xn = index.byId.get(x);
          if (xn) marginal += costOf(xn);
        }
        if (marginal < bestCost) {
          bestCost = marginal;
          best = option;
        }
      }
      p = best === null ? null : extend(base, best, stack);
    }
    stack.delete(id);
    if (!p) return null;
    const set = new Set(p.set);
    set.add(id);
    const groups = group === null ? p.groups : new Map(p.groups).set(group, id);
    return { order: [...p.order, id], set, cost: p.cost + costOf(node), groups };
  }

  const plan = extend(EMPTY, targetId, new Set());
  const costByDiscipline = { hardware: 0, software: 0, networking: 0, data: 0, design: 0 };
  if (!plan) {
    return { target: targetId, reachable: false, nodes: [], totalCost: 0, costByDiscipline, blockedBy: [...blocked] };
  }
  for (const id of plan.order) {
    const n = index.byId.get(id);
    if (n) costByDiscipline[n.discipline] += costOf(n);
  }
  return { target: targetId, reachable: true, nodes: plan.order, totalCost: plan.cost, costByDiscipline, blockedBy: [] };
}

export interface QueueEntry {
  nodeId: string;
  name: string;
  discipline: Discipline;
  cost: number;
  progress: number;
  /** Being worked on this week (within the research slots). */
  active: boolean;
  startable: boolean;
  reasonText: string[];
  etaWeeks: number | null;
}

/** The research queue in priority order, with cost, progress, state and ETA per entry. */
export function researchQueue(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): QueueEntry[] {
  const out: QueueEntry[] = [];
  for (const id of state.research.queue) {
    const node = nodeById(data, id);
    if (!node) continue;
    const reasons = blockReasons(node, state, balance.research);
    out.push({
      nodeId: id,
      name: node.name,
      discipline: node.discipline,
      cost: nodeCost(node, state.research, state.world.era, balance.research, diffModsOf(state, difficulty), victoryMoonshotKnobs(state, balance)),
      progress: state.research.progress[id] ?? 0,
      active: state.research.active.includes(id),
      startable: reasons.length === 0,
      reasonText: reasons.map((x) => describeBlockReason(x, data)),
      etaWeeks: researchEta(state, id, data, balance, difficulty),
    });
  }
  return out;
}

/** Parallel research slots available now. */
export function researchSlots(state: GameState, balance: DeepReadonly<Balance> = BALANCE): number {
  let researchers = 0;
  for (const e of state.company.staff) if (e.role === 'researcher') researchers += 1;
  return researchSlotCount(researchers, state.research.modifiers, balance.research);
}

/** Research slots in use (active projects this week) and available. */
export function activeResearchSlots(state: GameState, balance: DeepReadonly<Balance> = BALANCE): { used: number; total: number } {
  return { used: state.research.active.length, total: researchSlots(state, balance) };
}

/** Moonshot success chance if it completed now. Null if not a moonshot. */
export function moonshotSuccessChance(
  state: GameState,
  nodeId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): number | null {
  const node = nodeById(data, nodeId);
  return node?.moonshot ? moonshotChance(node, state.research, victoryMoonshotKnobs(state, balance)) : null;
}

/** Keeps an unowned node's progress fraction strictly below 1 (display rounding never shows 100%). */
const RESEARCH_PROGRESS_CAP_EPS = 1e-6;

/**
 * Research progress of a node as a fraction 0..1 of its current cost: 1 only once owned; an unowned
 * node is capped just below 1 (its cost keeps rising with every purchase, so "100%" would be a lie
 * until the completion step runs). 0 for unknown nodes.
 */
export function researchProgress(
  state: GameState,
  nodeId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: DifficultyInput = DIFFICULTY,
): number {
  if (state.research.owned[nodeId] !== undefined) return 1;
  const node = nodeById(data, nodeId);
  if (!node) return 0;
  const cost = nodeCost(node, state.research, state.world.era, balance.research, diffModsOf(state, difficulty), victoryMoonshotKnobs(state, balance));
  const done = state.research.progress[nodeId] ?? 0;
  if (cost <= 0) return 0;
  return Math.min(1 - RESEARCH_PROGRESS_CAP_EPS, Math.max(0, done / cost));
}
