// Pipeline step 9 — world (docs/specs/events-eras.md §3 step 9): world tech discovery, era progress and
// transitions, and the macro cycle (anchored episodes, random recessions, noise) behind the market contract
// `world.eraProgress` / `world.macroDemand` and finance's `world.macro.valuation/rateAdd/credit`.
//
// Era progress: techFrac = (discovered[E] + aheadWeight × discovered[E+1]) / (eraTechTarget[E] × nodesInEra[E]),
// timeFrac = time through the era's window; eraProgress = max(eraProgress, min(1, max(techFrac, timeFrac))).
// The world moves on when the tech target is met inside the next era's window, or at the window's last year.
// Discoveries are recounted only when the player's or rivals' known node sets grow (a few hundred times per game).
import * as calendarModule from '../calendar';
import * as logModule from '../log';
import * as mathModule from '../math';
import type { DeepReadonly, GameData, GameState, MacroEpisodeParams, MacroLevels, MacroState, System, TickContext, WorldState } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { tickOfYear, yearOfTick } = calendarModule;
const { appendLog } = logModule;
const { clamp } = mathModule;

// --- discovery ----------------------------------------------------------------------------------------------

interface DiscoveryIndex {
  /** id → era of nodes that count (non-starting, non-moonshot). */
  eraOf: ReadonlyMap<string, number>;
  /** Counting nodes per era (index era − 1). */
  nodesInEra: readonly number[];
}

const DISCOVERY_CACHE = new WeakMap<object, DiscoveryIndex>();

/** Nodes that count toward world progress, by era (built once per GameData). */
export function discoveryIndex(data: GameData, eraCount: number): DiscoveryIndex {
  const cached = DISCOVERY_CACHE.get(data.techTree);
  if (cached && cached.nodesInEra.length === eraCount) return cached;
  const eraOf = new Map<string, number>();
  const nodesInEra = Array.from({ length: eraCount }, () => 0);
  for (const n of data.techTree) {
    if (n.starting || n.type === 'moonshot') continue;
    eraOf.set(n.id, n.era);
    if (n.era >= 1 && n.era <= eraCount) nodesInEra[n.era - 1] = (nodesInEra[n.era - 1] ?? 0) + 1;
  }
  const index: DiscoveryIndex = { eraOf, nodesInEra };
  DISCOVERY_CACHE.set(data.techTree, index);
  return index;
}

const KEY_COUNT = new WeakMap<object, number>();

/** Number of keys of an (immutable) record, memoized by identity. */
function keyCount(rec: Readonly<Record<string, unknown>>): number {
  let n = KEY_COUNT.get(rec);
  if (n === undefined) {
    n = 0;
    for (const k in rec) if (Object.hasOwn(rec, k)) n += 1;
    KEY_COUNT.set(rec, n);
  }
  return n;
}

/** Distinct counting nodes owned by the player or first owned by a rival (`research.observed`), by era. */
export function countDiscovered(state: GameState, data: GameData, eraCount: number): number[] {
  const { eraOf } = discoveryIndex(data, eraCount);
  const out = Array.from({ length: eraCount }, () => 0);
  const { owned, observed } = state.research;
  const add = (id: string): void => {
    const e = eraOf.get(id);
    if (e !== undefined && e >= 1 && e <= eraCount) out[e - 1] = (out[e - 1] ?? 0) + 1;
  };
  for (const id in owned) add(id);
  for (const id in observed) if (owned[id] === undefined) add(id);
  return out;
}

// --- era progress ---------------------------------------------------------------------------------------------

/** Share of era E's counting nodes the world must discover to leave it (eraTechTarget[E − 1]; the last entry beyond). */
export function eraTechTargetOf(W: DeepReadonly<TickContext['balance']['world']>, era: number): number {
  const t = W.eraTechTarget;
  return t[Math.min(Math.max(0, era - 1), t.length - 1)] ?? 0;
}

export interface EraProgressParts {
  techFrac: number;
  timeFrac: number;
  eraProgress: number;
  /** The world moves to era + 1 at the end of this tick. */
  transition: boolean;
}

/** Era progress and the transition test for `world` at `tick` (events-eras.md §3 (b)). */
export function eraProgressOf(world: Readonly<WorldState>, tick: number, data: GameData, balance: DeepReadonly<TickContext['balance']>): EraProgressParts {
  const W = balance.world;
  const E = world.era;
  if (E >= W.eraCount) {
    const end = balance.time.endTick;
    const p = clamp((tick - world.eraStartTick) / Math.max(1, end - world.eraStartTick), 0, 1);
    return { techFrac: 0, timeFrac: p, eraProgress: Math.max(world.eraProgress, p), transition: false };
  }
  const epoch = balance.time.epoch;
  // [earliest, latest] start year of era E + 1; no window → the era never ends.
  const [yMin, yMax] = W.eraWindow[E - 1] ?? [];
  const tMin = yMin === undefined ? Infinity : tickOfYear(yMin, epoch);
  const tMax = yMax === undefined ? Infinity : tickOfYear(yMax, epoch);
  const target = eraTechTargetOf(W, E) * (discoveryIndex(data, W.eraCount).nodesInEra[E - 1] ?? 0);
  const found = (world.discoveredByEra[E - 1] ?? 0) + W.aheadWeight * (world.discoveredByEra[E] ?? 0);
  const techFrac = target > 0 ? found / target : 0;
  const timeFrac = Number.isFinite(tMax) ? clamp((tick - world.eraStartTick) / Math.max(1, tMax - world.eraStartTick), 0, 1) : 0;
  const eraProgress = Math.max(world.eraProgress, Math.min(1, Math.max(techFrac, timeFrac)));
  const transition = (techFrac >= 1 && tick >= tMin) || tick >= tMax;
  return { techFrac, timeFrac, eraProgress, transition };
}

/**
 * Steps (a) and (b) of the world step without the transition itself: discovery counts (recounted only when the
 * known node sets grew) and era progress for `state` at `state.tick`. createGame stores this at the start, so
 * week 0 shows the era progress (and segment mixes) the first tick will use (M25 F13).
 */
export function worldProgress(
  state: GameState,
  data: GameData,
  balance: DeepReadonly<TickContext['balance']>,
): { world: WorldState; transition: boolean } {
  let world = state.world;
  const sig = keyCount(state.research.owned) + keyCount(state.research.observed);
  if (sig !== world.discoveredSig) world = { ...world, discoveredSig: sig, discoveredByEra: countDiscovered(state, data, balance.world.eraCount) };
  const parts = eraProgressOf(world, state.tick, data, balance);
  return { world: { ...world, techFrac: parts.techFrac, timeFrac: parts.timeFrac, eraProgress: parts.eraProgress }, transition: parts.transition };
}

// --- macro cycle ----------------------------------------------------------------------------------------------

type Episodes = DeepReadonly<Record<string, MacroEpisodeParams>>;

/** The first episode (in BALANCE order) not yet done whose era has come and whose start window is open. */
export function openEpisode(macro: Readonly<MacroState>, era: number, year: number, episodes: Episodes): string | null {
  for (const id in episodes) {
    const ep = episodes[id];
    if (!ep || macro.episodesDone.includes(id)) continue;
    const [from, to] = ep.window;
    if (from !== undefined && to !== undefined && era >= ep.era && year >= from && year <= to) return id;
  }
  return null;
}

/** Target levels of the current phase. */
export function macroTarget(macro: Readonly<MacroState>, balance: DeepReadonly<TickContext['balance']>): DeepReadonly<MacroLevels> {
  const W = balance.world;
  if (macro.phase === 'normal') return W.normalLevels;
  const ep = macro.episodeId === null ? undefined : (W.episodes as Episodes)[macro.episodeId];
  if (macro.phase === 'bubble') return ep?.bubble ?? W.normalLevels;
  return ep ? ep.bust : W.recession.levels;
}

function lerpLevels(m: MacroState, target: DeepReadonly<MacroLevels>, k: number): MacroState {
  return {
    ...m,
    demand: m.demand + (target.demand - m.demand) * k,
    valuation: m.valuation + (target.valuation - m.valuation) * k,
    rateAdd: m.rateAdd + (target.rateAdd - m.rateAdd) * k,
    credit: m.credit + (target.credit - m.credit) * k,
  };
}

interface MacroStep {
  macro: MacroState;
  log: { kind: 'warning' | 'info'; text: string } | null;
}

function episodeName(data: GameData, id: string): string {
  return data.macroEpisodes.find((e) => e.id === id)?.name ?? id;
}

/** One week of the macro phase machine and level lerp (events-eras.md §3 (c)). */
export function stepMacro(m0: Readonly<MacroState>, era: number, tick: number, ctx: TickContext): MacroStep {
  const W = ctx.balance.world;
  const episodes = W.episodes as Episodes;
  const { persistence, sd, maxAbs } = W.macroNoise;
  let m: MacroState = { ...m0, noise: clamp(m0.noise * persistence + ctx.rng.normal(0, sd), -maxAbs, maxAbs) };
  let log: MacroStep['log'] = null;

  if (m.phase === 'normal') {
    const year = yearOfTick(tick, ctx.balance.time.epoch);
    const id = openEpisode(m, era, year, episodes);
    const ep = id === null ? undefined : episodes[id];
    if (id !== null && ep) {
      // An open episode window holds off random recessions so the episode always gets its start.
      if (ctx.rng.chance(ep.startChance) || year >= (ep.window[1] ?? year)) {
        const bubble = ep.bubble !== null && ep.bubbleWeeks > 0;
        m = { ...m, phase: bubble ? 'bubble' : 'recession', episodeId: id, weeksLeft: bubble ? ep.bubbleWeeks : ep.bustWeeks, phaseStartTick: tick };
        log = { kind: bubble ? 'info' : 'warning', text: bubble ? `${episodeName(ctx.data, id)}: a boom is under way.` : `${episodeName(ctx.data, id)}: the economy turns down.` };
      }
    } else if (tick - m.lastEndTick >= W.recession.cooldownWeeks && ctx.rng.chance(W.recession.chance * ctx.diff.recessionChanceMult)) {
      const R = W.recession;
      const weeks = Math.round(clamp(ctx.rng.normal(R.meanWeeks, R.sdWeeks), R.minWeeks, R.maxWeeks));
      m = { ...m, phase: 'recession', episodeId: null, weeksLeft: weeks, phaseStartTick: tick };
      log = { kind: 'warning', text: 'The economy slides into recession.' };
    }
  } else if (m.weeksLeft > 1) {
    m = { ...m, weeksLeft: m.weeksLeft - 1 };
  } else if (m.phase === 'bubble') {
    const ep = m.episodeId === null ? undefined : episodes[m.episodeId];
    m = { ...m, phase: 'recession', weeksLeft: ep ? ep.bustWeeks : W.recession.meanWeeks, phaseStartTick: tick };
    log = { kind: 'warning', text: `${m.episodeId === null ? 'The boom' : episodeName(ctx.data, m.episodeId)} is over: the bust begins.` };
  } else {
    const done = m.episodeId !== null && !m.episodesDone.includes(m.episodeId) ? [...m.episodesDone, m.episodeId] : m.episodesDone;
    m = { ...m, phase: 'normal', episodeId: null, weeksLeft: 0, phaseStartTick: tick, lastEndTick: tick, episodesDone: done };
    log = { kind: 'info', text: 'The economy recovers.' };
  }

  const k = m.phase === 'recession' ? W.crashLerp : W.macroLerp;
  return { macro: lerpLevels(m, macroTarget(m, ctx.balance), k), log };
}

// --- the system -----------------------------------------------------------------------------------------------

export const worldSystem: System = (state, ctx) => {
  const tick = state.tick;
  // (a) Discovery: recount only when the known node sets grew. (b) Era progress and transition.
  const progress = worldProgress(state, ctx.data, ctx.balance);
  let world = progress.world;
  let s: GameState = state;
  if (progress.transition) {
    const era = world.era + 1;
    world = {
      ...world,
      era,
      eraStartTick: tick + 1,
      eraProgress: 0,
      techFrac: 0,
      timeFrac: 0,
      eraHistory: [...world.eraHistory, { era, tick: tick + 1 }],
    };
    const segments: GameState['market']['segments'] = {};
    for (const id in state.market.segments) {
      const seg = state.market.segments[id];
      if (seg) segments[id] = { ...seg, weeksInEra: 0 };
    }
    const name = ctx.data.eras.find((e) => e.era === era)?.name ?? `Era ${era}`;
    s = appendLog({ ...s, market: { ...s.market, segments } }, 'warning', `A new era begins: ${name}.`);
  }

  // (c) Macro cycle and the demand contract.
  const step = stepMacro(world.macro, world.era, tick, ctx);
  world = { ...world, macro: step.macro, macroDemand: step.macro.demand * (1 + step.macro.noise) * ctx.diff.marketDemandMult };
  s = { ...s, world };
  return step.log ? appendLog(s, step.log.kind, step.log.text) : s;
};
