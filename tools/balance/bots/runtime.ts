// Shared state of one StrategyBot game (docs/specs/bots.md §2 "StrategyMemory") and the per-week runtime the
// modules (research, products, people, capacity, finance, events) receive. Closure memory: one game per instance.
import type { Channel, VictoryPath } from '../../../src/sim';
import type { Money, RunwayTier, Turn } from './common';
import { moneyOf, runwayOf, runwayTier } from './common';
import type { StrategyPlan } from './plan';
import { BOT_POLICY } from './policy';
import type { Phase, PolicyRow, ProductIntent, StrategyId } from './policy';

/** Which modules a config plays (probes disable some, §5). */
export interface ModuleSwitches {
  research: boolean;
  hiring: boolean;
  /** 'spam': probe-spam's cheapest-design-in-every-pool product module. */
  products: boolean | 'spam';
  capacity: boolean;
  /** 'money': probe-money's raise-everything finance; false: never raises. */
  finance: boolean | 'money';
  events: boolean;
  /** probe-poach: headhunt from rivals at every opportunity. */
  poach: boolean;
}

export interface StrategyConfig {
  id: string;
  name: string;
  description: string;
  kind: 'strategy' | 'probe';
  /** The playbook (BOT_POLICY row, plans, doctrine draws). */
  strategy: StrategyId;
  modules: ModuleSwitches;
  /** Hard cap on headcount incl. founder (probe-garage: 1); null = office cap only. */
  maxStaff: number | null;
  /** Hard cap on live + in-development products (probe-garage / probe-money: 1); null = BALANCE maxProducts. */
  maxProducts: number | null;
  /** Replaces the playbook's product table (probes). */
  productPlan: readonly ProductIntent[] | null;
  /** Probes that run the whole parent bot and add one behaviour: the parent strategy bot's id (BotDef.parent). */
  parent?: string;
}

/** A BOT_POLICY row with the run's variant overrides applied. */
export type ResolvedPolicy = PolicyRow;

export function resolvePolicy(bot: StrategyId, variant: string): ResolvedPolicy {
  const row = BOT_POLICY[bot];
  const v = row.variants[variant];
  return v ? { ...row, quality: v.quality, priceGrid: v.priceGrid, costAversion: v.costAversion } : row;
}

/** Per-product memory. */
export interface ProductMemo {
  /** `${category}|${segment}` of the playbook line it fulfils (null = bootstrap / spam). */
  intentKey: string | null;
  strategic: boolean;
  /** Weekly revenue EMA (incl. platform fees). */
  revEma: number;
  /** Consecutive weeks of negative contribution. */
  lossWeeks: number;
  /** Revenue estimate R̂ at design time (capacity "hire ahead"). */
  revenueEstimate: number;
  /** Tick the bot last repriced it. */
  lastReprice: number;
  /** Was it live last week (to release the dev team at launch). */
  wasLive: boolean;
}

export interface StrategyMemory {
  plan: StrategyPlan;
  variant: string;
  phase: Phase;
  path: VictoryPath;
  fallbacks: VictoryPath[];
  pivotTick: number | null;
  moonshotTarget: string | null;
  dominanceSet: string[];
  dominanceSetTick: number;
  chOver: Record<Channel, number>;
  chUnder: Record<Channel, number>;
  products: Record<string, ProductMemo>;
  crunchUntil: number;
  crunchCooldownUntil: number;
  /** victoryProgress[path] at the last quarter closes (≤ FRAMEWORK.progressHistory). */
  progressHist: number[];
  lastDealTick: number;
  lastRaiseTick: number;
  /** Runway tier when the open term sheet was requested (sized at the worse of it and the current tier). */
  raiseTier: RunwayTier | null;
  lastLoanTick: number;
  computeDemandEma: number;
  /** Doctrine id → earliest tick to retry queueing it (§4 timing). */
  doctrineRetry: Record<string, number>;
  /** Intent/pool key → earliest tick to evaluate a design for it again (failed go/no-go). */
  designRetry: Record<string, number>;
  /** Research fill signature at which the last fill queued nothing. */
  stuckSignature: string | null;
  lastPlanTick: number;
  lastRebalanceTick: number;
  lastPoachTick: number;
  /** Round-robin cursor for product reviews. */
  reviewCursor: number;
  /** Ticks of weeks with each module's last run (bookkeeping). */
  firstHireDone: boolean;
}

export function newMemory(plan: StrategyPlan, bot: StrategyId): StrategyMemory {
  const row = BOT_POLICY[bot];
  return {
    plan,
    variant: plan.archetypeId,
    phase: 0,
    path: row.path,
    fallbacks: [...row.fallbacks],
    pivotTick: null,
    moonshotTarget: plan.moonshotTarget,
    dominanceSet: [],
    dominanceSetTick: -1,
    chOver: { ops: 0, sales: 0, support: 0 },
    chUnder: { ops: 0, sales: 0, support: 0 },
    products: {},
    crunchUntil: -1,
    crunchCooldownUntil: -1,
    progressHist: [],
    lastDealTick: Number.NEGATIVE_INFINITY,
    lastRaiseTick: Number.NEGATIVE_INFINITY,
    raiseTier: null,
    lastLoanTick: Number.NEGATIVE_INFINITY,
    computeDemandEma: 0,
    doctrineRetry: {},
    designRetry: {},
    stuckSignature: null,
    lastPlanTick: Number.NEGATIVE_INFINITY,
    lastRebalanceTick: 0,
    lastPoachTick: Number.NEGATIVE_INFINITY,
    reviewCursor: 0,
    firstHireDone: false,
  };
}

/** What every module gets each week. */
export interface Runtime {
  cfg: StrategyConfig;
  P: ResolvedPolicy;
  mem: StrategyMemory;
  turn: Turn;
}

export function money(rt: Runtime): Money {
  return moneyOf(rt.turn.state, rt.turn.pendingWeekly, rt.turn.ctx);
}

export function tierOf(rt: Runtime): RunwayTier {
  return runwayTier(rt.turn.state, rt.P.minRunway, rt.turn.pendingWeekly, rt.turn.ctx);
}

export function runway(rt: Runtime): number {
  return runwayOf(money(rt));
}

/** Doctrine owned by the player (affects dev mode, crunch, finance timing). */
export function hasDoctrine(rt: Runtime, id: string): boolean {
  return rt.turn.state.research.owned[id] !== undefined;
}
