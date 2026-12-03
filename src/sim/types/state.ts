// Top-level game state, per docs/specs/architecture.md ("State rules").
// Plain JSON only: no classes, Maps, Sets, functions, undefined, NaN or Infinity; `null` for "none".
// Slices below are minimal M0 placeholders; each system extends its own slice (bump SAVE_VERSION in
// save.ts and add a migration whenever the shape changes).
import type { RngState } from '../rng';

export const DIFFICULTY_LEVELS = ['story', 'normal', 'hard', 'brutal'] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

export const DISCIPLINES = ['hardware', 'software', 'networking', 'dataAi', 'design'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export type GameStatus = 'running' | 'won' | 'lost';
export type VictoryPath = 'marketCap' | 'dominance' | 'moonshot' | 'legacy';
export type DefeatReason = 'bankruptcy' | 'fired' | 'timeout';
export type Outcome =
  | { kind: 'victory'; path: VictoryPath; tick: number }
  | { kind: 'defeat'; reason: DefeatReason; tick: number };

// --- company -----------------------------------------------------------------------------------
export type Role = 'engineer' | 'researcher' | 'designer' | 'sales' | 'marketing' | 'support' | 'manager' | 'ops';

export interface Employee {
  id: string;
  name: string;
  role: Role;
  skill: number; // 1..100
  salary: number; // $/year
  morale: number;
  burnout: number;
  loyalty: number;
  hiredTick: number;
}

export interface Candidate {
  id: string;
  name: string;
  role: Role;
  skill: number;
  salary: number; // asking, $/year
}

export interface Reputation {
  consumer: number;
  enterprise: number;
  investor: number;
}

export interface CompanyState {
  name: string;
  cash: number;
  staff: Employee[];
  candidates: Candidate[];
  office: string; // office tier id
  reputation: Reputation;
  techDebt: number;
  morale: number;
  compute: number;
  data: number;
}

// --- research ----------------------------------------------------------------------------------
export interface ResearchProject {
  techId: string;
  progress: number; // RP invested so far
}

export interface ResearchState {
  owned: string[];
  active: ResearchProject[];
  rp: Record<Discipline, number>;
  doctrines: { chosen: string[]; locked: string[] };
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
  zeroCashWeeks: number;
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
