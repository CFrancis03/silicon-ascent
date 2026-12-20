// StrategyBot (docs/specs/bots.md §2): the shared framework of the four strategy bots and the probe variants.
// Each week, on a scratch state, it runs the modules in the spec's order:
//   (1) events → (2) runway guard → (3) finance → (4) research → (5) products (every 4 weeks) → (6) capacity →
//   (7) hiring and office → (8) quarter close (salary review, pivot check).
// Bots read state only through public selectors, always pass `ctx`, draw randomness only from the harness bot RNG
// and emit only actions that pass `tryAction` (the Turn validates each one).
import type { Action, GameState, Rng, TickContext, VictoryPath } from '../../../src/sim';
import { capacityModule } from './capacity';
import { Turn } from './common';
import { eventsModule } from './events';
import { acquisitionOk, financeModule } from './finance';
import { victoryProgressOf } from './m5';
import { criticalLayoffs, cutLayoffs, peopleModule } from './people';
import { buildPlan } from './plan';
import { BOT_POLICY, FRAMEWORK, MOONSHOT_E6 } from './policy';
import type { Phase, StrategyId } from './policy';
import { poachModule, spamModule } from './probes';
import { criticalRetire, productsModule, productsWeekly } from './products';
import { contractResearchModule, researchModule } from './research';
import { newMemory, resolvePolicy, tierOf } from './runtime';
import type { ResolvedPolicy, Runtime, StrategyConfig, StrategyMemory } from './runtime';
import type { Bot, BotDef, BotOptions } from './types';

export type { StrategyConfig } from './runtime';

/** §2.1 phase: first true condition, never decreasing. */
export function phaseOf(state: GameState, progress: number | null, prev: Phase): Phase {
  const tier = state.company.officeTier;
  const era = state.world.era;
  let p: Phase = 0;
  if (tier >= 1) p = 1;
  if (tier >= 2) p = 2;
  if (tier >= 4 || (era >= 4 && tier >= 3)) p = 3;
  if ((progress !== null && progress >= 0.75) || era >= 6) p = 4;
  return Math.max(prev, p) as Phase;
}

/** Ordinary least squares slope of equally spaced samples (per sample). */
export function olsSlope(ys: readonly number[]): number {
  const n = ys.length;
  if (n < 2) return 0;
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - mx) * ((ys[i] ?? 0) - my);
    den += (i - mx) ** 2;
  }
  return den > 0 ? num / den : 0;
}

/** §2.8 at quarter close from P3: progress history, ETA, pivot once (and the AI bot's moonshot hard block). */
function pivotCheck(rt: Runtime, P: { value: ResolvedPolicy }): void {
  const s = rt.turn.state;
  const mem = rt.mem;
  // AI hard block: a rival owns the moonshot target → the unowned victory moonshot, else Market Cap.
  if (rt.cfg.strategy === 'moonshot' && mem.moonshotTarget !== null && mem.pivotTick === null) {
    const rivalOwns = (id: string): boolean => s.rivals.some((r) => r.owned[id] !== undefined);
    if (rivalOwns(mem.moonshotTarget)) {
      const alt = Object.values(MOONSHOT_E6)
        .map((list) => list[list.length - 1] ?? '')
        .find((id) => id !== '' && id !== mem.moonshotTarget && !rivalOwns(id));
      mem.pivotTick = s.tick;
      if (alt) mem.moonshotTarget = alt;
      else switchPath(rt, P, 'marketCap');
      return;
    }
  }
  const progress = victoryProgressOf(s, rt.turn.ctx);
  if (!progress || mem.phase < 3) return;
  mem.progressHist.push(progress[mem.path]);
  if (mem.progressHist.length > FRAMEWORK.progressHistory) mem.progressHist.shift();
  if (mem.pivotTick !== null) return;
  const slope = olsSlope(mem.progressHist) / 13;
  const eta = (1 - progress[mem.path]) / Math.max(1e-6, slope);
  const end = rt.turn.ctx.balance.time.endTick;
  const late = s.tick >= FRAMEWORK.pivotMinTick && s.tick + eta > end - FRAMEWORK.pivotEndSlack;
  let blocked = false;
  if (s.tick >= FRAMEWORK.hardBlockTick) {
    if (rt.cfg.strategy === 'hardware') blocked = Object.values(s.market.segmentShares).filter((sh) => (sh.player ?? 0) >= 0.6).length < 3;
    if (rt.cfg.strategy === 'platform') blocked = (s.market.legacyShare.player ?? 0) < 0.25;
  }
  if (!late && !blocked) return;
  const options = mem.fallbacks.filter((f) => f !== mem.path);
  const next =
    BOT_POLICY[rt.cfg.strategy].pivotPick === 'progress'
      ? options.reduce<VictoryPath | undefined>((best, f) => (best === undefined || progress[f] > progress[best] ? f : best), undefined)
      : options[0];
  if (next) switchPath(rt, P, next);
}

/** Earnings-call choice indexes (content: earnings_call). */
const CALL_CONSERVATIVE = 0;
const CALL_HYPE = 1;
const CALL_LONG_TERM = 2;

/**
 * §2.6 earnings call: Hype iff path = marketCap ∧ P4 ∧ the last two surprises were ≥ 0; otherwise Conservative, except
 * that after earnings.sandbagFree Conservative answers in a row (M39 E1: the next one would cost investor rep and
 * shrink beats) the bot talks long-term instead. (The investment-quarter rule is not tracked.)
 */
export function earningsAnswer(st: GameState, path: VictoryPath, phase: number, balance: TickContext['balance']): number {
  const qs = st.finance.quarters;
  const last = qs.slice(-2).map((q) => q.surprise);
  const beat = last.length === 2 && last.every((x) => x !== null && x >= 0);
  if (path === 'marketCap' && phase >= 4 && beat) return CALL_HYPE;
  return st.finance.sandbag >= balance.finance.earnings.sandbagFree ? CALL_LONG_TERM : CALL_CONSERVATIVE;
}

function earningsCallChoice(rt: Runtime): number {
  return earningsAnswer(rt.turn.state, rt.mem.path, rt.mem.phase, rt.turn.ctx.balance);
}

function switchPath(rt: Runtime, P: { value: ResolvedPolicy }, path: VictoryPath): void {
  rt.mem.path = path;
  rt.mem.pivotTick = rt.turn.state.tick;
  // Market Cap: revenue first (σ ≤ 0.2) and the IPO in the finance module (phase ≥ 3).
  if (path === 'marketCap') P.value = { ...P.value, shareAppetite: Math.min(P.value.shareAppetite, 0.2), hostShareAppetite: 0.2 };
  // M35b Dominance: share first in the segments it holds (σ ≥ dominancePivotAppetite).
  if (path === 'dominance') P.value = { ...P.value, shareAppetite: Math.max(P.value.shareAppetite, FRAMEWORK.dominancePivotAppetite) };
}

export function createStrategyBot(cfg: StrategyConfig, options: BotOptions = {}): Bot {
  let mem: StrategyMemory | null = null;
  const P: { value: ResolvedPolicy } = { value: resolvePolicy(cfg.strategy, '') };

  return {
    id: cfg.id,
    name: cfg.name,
    tags: (): Record<string, string> =>
      mem ? { archetype: mem.variant, path: mem.path, pivoted: mem.pivotTick === null ? 'no' : 'yes' } : {},
    act(state: GameState, ctx: TickContext, rng: Rng): Action[] {
      if (!mem) {
        const plan = buildPlan(ctx.data, cfg.strategy, rng, state.meta.weekly?.sprint ? state.world.era : null);
        mem = newMemory(plan, cfg.strategy);
        P.value = resolvePolicy(cfg.strategy, plan.archetypeId);
      }
      const turn = new Turn(state, ctx, rng);
      const rt: Runtime = { cfg, P: P.value, mem, turn };
      const m = cfg.modules;
      const quarterClose = state.tick % 13 === 0 && state.tick > 0;
      mem.phase = phaseOf(state, null, mem.phase);

      // (1) events.
      if (m.events) {
        eventsModule(
          turn,
          { P: rt.P, tier: tierOf(rt), dataWeight: cfg.strategy === 'platform' || cfg.strategy === 'moonshot' ? 8 : 2 },
          (rivalId, price) => acquisitionOk(rt, rivalId, price),
          () => earningsCallChoice(rt),
        );
      }
      // (2) runway guard.
      if (tierOf(rt) === 'critical') {
        if (m.hiring) criticalLayoffs(rt);
        if (m.products) criticalRetire(rt);
      } else if (m.hiring) cutLayoffs(rt);
      // (3) finance.
      if (m.finance !== false) financeModule(rt, m.finance);
      // (4) research.
      if (m.research) {
        researchModule(rt);
        if (options.noLabs !== true) contractResearchModule(rt);
      }
      // (5) products.
      if (m.products !== false) productsWeekly(rt);
      if (state.tick % FRAMEWORK.cycleWeeks === 0) {
        if (m.products === true) productsModule(rt);
        else if (m.products === 'spam') spamModule(rt);
      }
      // (6) capacity.
      if (m.capacity) capacityModule(rt, mem.phase >= 4);
      // (7) hiring and office, (8) quarter close.
      if (m.hiring) peopleModule(rt, quarterClose);
      if (m.poach) poachModule(rt);
      if (quarterClose) pivotCheck(rt, P);
      return turn.out;
    },
  };
}

export function strategyBotDef(cfg: StrategyConfig): BotDef {
  return {
    id: cfg.id,
    name: cfg.name,
    kind: cfg.kind,
    status: 'ready',
    description: cfg.description,
    ...(cfg.parent !== undefined ? { parent: cfg.parent } : {}),
    create: (options?: BotOptions) => createStrategyBot(cfg, options),
  };
}

export const ALL_MODULES = {
  research: true,
  hiring: true,
  products: true,
  capacity: true,
  finance: true,
  events: true,
  poach: false,
} as const satisfies StrategyConfig['modules'];

/** The four strategy bots (§3). */
export function strategyConfig(id: StrategyId, name: string, description: string): StrategyConfig {
  return { id, name, description, kind: 'strategy', strategy: id, modules: { ...ALL_MODULES }, maxStaff: null, maxProducts: null, productPlan: null };
}
