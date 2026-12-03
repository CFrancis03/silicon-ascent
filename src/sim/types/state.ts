// Top-level game state, per docs/specs/architecture.md ("State rules").
// Plain JSON only: no classes, Maps, Sets, functions, undefined, NaN or Infinity; `null` for "none".
// Slices below are minimal M0 placeholders; each system extends its own slice (bump SAVE_VERSION in
// save.ts and add a migration whenever the shape changes).
import type { RngState } from '../rng';
import type { ModifierTable } from './modifiers';
import type { BusinessModel, FeatureFlag, VictoryMoonshot } from './content';

export const DIFFICULTY_LEVELS = ['story', 'normal', 'hard', 'brutal'] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

export const DISCIPLINES = ['hardware', 'software', 'networking', 'data', 'design'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export type GameStatus = 'running' | 'won' | 'lost';
export type VictoryPath = 'marketCap' | 'dominance' | 'moonshot' | 'legacy';
export type DefeatReason = 'bankruptcy' | 'fired' | 'timeout';
export type Outcome =
  | { kind: 'victory'; path: VictoryPath; tick: number }
  | { kind: 'defeat'; reason: DefeatReason; tick: number };

// --- company (docs/specs/economy.md §2) ----------------------------------------------------------
export const ROLES = ['engineer', 'researcher', 'designer', 'sales', 'marketing', 'support', 'manager', 'ops'] as const;
export type Role = (typeof ROLES)[number];

export type Assignment =
  | { kind: 'product'; productId: string } // engineers, designers, managers
  | { kind: 'research'; discipline: Discipline } // researchers; engineers (reduced eff.), designers (design only), managers
  | { kind: 'company' }; // sales/marketing/support/ops; also the "bench"

export interface Employee {
  id: string;
  name: string;
  role: Role;
  /** Founder: salary 0, cannot quit, be fired or be poached. Morale fixed at max. */
  isFounder: boolean;
  /** 1..100, float internally; the UI rounds. */
  skill: number;
  /** Engineers: hardware | software | networking. Everyone else: null (focus comes from the assignment). */
  specialty: Discipline | null;
  /** $/week, nominal current-era dollars. Indexed automatically with wageIndex × unitSize. */
  salary: number;
  morale: number; // 0..100
  burnout: number; // 0..100
  loyalty: number; // 0..100
  crunch: boolean;
  hiredTick: number;
  /** New-hire / refocus ramp: output × rampMult while > 0. */
  rampWeeksLeft: number;
  /** Burnout leave: produces nothing, still paid. */
  leaveWeeksLeft: number;
  assignment: Assignment;
  /** Tick of the last setSalary change (cooldown), null if never changed. */
  lastSalaryChangeTick: number | null;
}

export interface Candidate {
  id: string;
  name: string;
  role: Role;
  skill: number;
  specialty: Discipline | null;
  askSalary: number; // $/week
  expiresTick: number;
}

export interface Reputation {
  consumer: number;
  enterprise: number;
  investor: number;
}

export interface ComputeState {
  owned: number; // compute units (CU)
  building: { units: number; readyTick: number }[];
  rented: number;
  /** Requested this tick (market writes it: research moonshots + hosted products). */
  demand: number;
  shortfall: number;
}

export interface DataPool {
  amount: number;
  liability: number; // 0..100
}

export interface MoraleSummary {
  avg: number;
  min: number;
  quitsLast13w: number;
}

export interface Burn {
  salaries: number;
  rent: number;
  compute: number;
  other: number;
  total: number;
}

export interface CompanyFunctions {
  sales: number;
  marketing: number;
  support: number; // support capacity in users
  ops: number;
}

/** Where a discipline's weekly RP came from (tooltips). total = (team + passive) × modMult × dataMult × computeMult. */
export interface RpSource {
  /** Research teams' output (role efficiency and coordination applied). */
  team: number;
  /** Passive RP from engineers/designers on product teams. */
  passive: number;
  /** Tech/doctrine modifiers: M('rp.<d>') × M('rp.all'). */
  modMult: number;
  /** Data pool bonus (data discipline only, else 1). */
  dataMult: number;
  /** Compute shortfall throttle (data discipline from computeEraGate, else 1). */
  computeMult: number;
  total: number;
}

export interface CompanyState {
  name: string;
  cash: number; // $; may go negative
  /** Consecutive ticks ending with cash <= 0 (bankruptcy at bankruptWeeks). */
  negativeCashWeeks: number;
  staff: Employee[];
  candidates: Candidate[];
  nextCandidateRefreshTick: number;
  officeTier: number; // index into BALANCE.economy.officeTiers
  officeMoveWeeksLeft: number;
  /** People represented by one Employee object; lerps to unitSizeByEra. */
  unitSize: number;
  /** wageIndex × unitSize last applied to salaries (salaries are re-indexed when it changes). */
  wageScale: number;
  reputation: Reputation;
  techDebt: number;
  debtPaydownFrac: number;
  morale: MoraleSummary;
  /** Ticks of recent quits (within quitWindowWeeks), oldest first. */
  recentQuitTicks: number[];
  compute: ComputeState;
  data: DataPool;
  rpRate: Record<Discipline, number>;
  rpBreakdown: Record<Discipline, RpSource>;
  dpByProduct: Record<string, number>;
  qpByProduct: Record<string, number>;
  /** Last tick, $/week. */
  burn: Burn;
  /** Written by market (step 5). */
  revenueLastWeek: number;
  /** Written by market (step 5): cost of goods sold + platform fees paid. */
  cogsLastWeek: number;
  /** Written by market (step 5): Σ product marketing budgets. */
  marketingLastWeek: number;
  /** Decaying morale event score, −20..+20. */
  winsLosses: number;
  functions: CompanyFunctions;
  debtCapacity: number;
  debtRatio: number;
}

// --- research (docs/specs/research.md §3) ---------------------------------------------------------
export interface MoonshotRecord {
  attempts: number;
  cooldownUntil: number;
  completed: boolean;
}

export interface ResearchUnlocks {
  components: string[];
  categories: string[];
  businessModels: BusinessModel[];
  segments: string[];
  features: FeatureFlag[];
}

export interface ResearchState {
  /** nodeId → tick acquired (including starting nodes). */
  owned: Record<string, number>;
  /** techsOwned in the cost formula (excludes starting nodes). */
  purchasedCount: number;
  /** Unspent RP per discipline. */
  banks: Record<Discipline, number>;
  /** Player order. */
  queue: string[];
  /** Derived each tick: the first `slots` startable queue entries. */
  active: string[];
  /** RP spent per node; kept when dequeued. */
  progress: Record<string, number>;
  /** groupId → chosen nodeId. */
  doctrines: Record<string, string>;
  /** nodeId → groupId that locked it. */
  locked: Record<string, string>;
  moonshots: Record<string, MoonshotRecord>;
  /** nodeId → tick a rival first owned it (written by rivals). */
  observed: Record<string, number>;
  /** Cache of folded tech/doctrine modifiers; recomputed only when a node is acquired. */
  modifiers: ModifierTable;
  unlocked: ResearchUnlocks;
  /** CU requested this tick by active moonshots (market adds it to company.compute.demand). */
  computeDemand: number;
  lastBreakthrough: { nodeId: string; tick: number } | null;
  victoryMoonshot: VictoryMoonshot | null;
}

// --- products & market -------------------------------------------------------------------------
export type ProductStage = 'development' | 'launch' | 'growth' | 'maturity' | 'decline' | 'retired';

export interface ProductState {
  id: string;
  name: string;
  stage: ProductStage;
}

export interface SegmentState {
  size: number;
  shares: Record<string, number>; // productId -> share 0..1
}

export interface MarketState {
  segments: Record<string, SegmentState>;
}

// --- rivals ------------------------------------------------------------------------------------
export type RivalArchetype = 'incumbent' | 'fastFollower' | 'blitzscaler' | 'openCollective' | 'hardwareTitan';

export interface RivalState {
  id: string;
  name: string;
  archetype: RivalArchetype;
  cash: number;
}

// --- finance -----------------------------------------------------------------------------------
export interface FinanceState {
  founderEquity: number; // 0..1
  boardPressure: number;
}

// --- events ------------------------------------------------------------------------------------
export interface PendingEvent {
  eventId: string;
  firedTick: number;
}

export interface EventsState {
  pending: PendingEvent | null;
  cooldowns: Record<string, number>; // eventId -> tick when it may fire again
  fired: string[]; // fire-once event ids
}

// --- world -------------------------------------------------------------------------------------
export type MacroPhase = 'normal' | 'bubble' | 'recession';

export interface WorldState {
  era: number; // 1..6
  techProgress: number;
  macro: {
    phase: MacroPhase;
    /** Small mean-reverting random walk; placeholder demand/valuation noise until M5. */
    noise: number;
  };
}

// --- history & log -----------------------------------------------------------------------------
export interface HistoryState {
  /** Weekly cash, oldest first, bounded to balance.history.maxWeeks. */
  cash: number[];
}

export type LogKind = 'info' | 'good' | 'bad' | 'warning';

export interface LogEntry {
  tick: number;
  kind: LogKind;
  text: string;
}

// --- root --------------------------------------------------------------------------------------
export interface GameState {
  version: number;
  seed: number;
  rng: RngState;
  tick: number; // weeks since 1978-01-02
  difficulty: Difficulty;
  status: GameStatus;
  outcome: Outcome | null;
  nextId: number;
  company: CompanyState;
  research: ResearchState;
  products: ProductState[];
  market: MarketState;
  rivals: RivalState[];
  finance: FinanceState;
  events: EventsState;
  world: WorldState;
  history: HistoryState;
  log: LogEntry[];
}
