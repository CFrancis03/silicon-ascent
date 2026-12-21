// Weekly challenge (docs/specs/weekly-m36.md): the rotation, the mutated scenario start, the run's timed
// `weekly:<id>` modifiers and its bans. Pure: no clock and no global randomness. The UI passes the current time to
// weekIndexAt; every draw uses an RNG keyed by (BALANCE.weekly.salt, week or deck block).
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { clamp } from '../math';
import { eraScale } from '../scale';
import { createRng, keyedRngState, seedRngState } from '../rng';
import type { Rng } from '../rng';
import type {
  ActiveModifier,
  Balance,
  Channel,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  GameData,
  Reputation,
  ScenarioDef,
  WeeklyBans,
  WeeklyChallenge,
  WeeklyDifficulty,
  WeeklyMutatorDef,
  WeeklySprint,
} from '../types';

/** Key prefixes of the weekly draws (identifiers, not tunables). */
const DECK_KEY = 'silicon-ascent:weekly:deck:';
const WEEK_KEY = 'silicon-ascent:weekly:';
/** `events.activeMods` eventId prefix of a weekly twist. */
export const WEEKLY_EVENT_PREFIX = 'weekly:';

type WeeklyData = Pick<GameData, 'weeklyMutators' | 'weeklyBannedPairs'>;

/** M39 G: weekly runs are sprints (BALANCE.weekly.sprint.weeks > 0; 0 = off, the M36 weekly). */
export function sprintsOn(balance: DeepReadonly<Balance> = BALANCE): boolean {
  return balance.weekly.sprint.weeks > 0;
}

// --- clock helpers (the caller supplies the time) ------------------------------------------------------

/** Whole weeks since the weekly epoch at `ms` (UTC; negative before the epoch). */
export function weekIndexAt(ms: number, balance: DeepReadonly<Balance> = BALANCE): number {
  const W = balance.weekly;
  return Math.floor((ms - W.epochMs) / W.weekMs);
}

/** Start (Monday 00:00 UTC) of week `w` in ms since 1970. */
export function weekStartMs(w: number, balance: DeepReadonly<Balance> = BALANCE): number {
  const W = balance.weekly;
  return W.epochMs + w * W.weekMs;
}

// --- rotation --------------------------------------------------------------------------------------------

function keyedRng(key: string, balance: DeepReadonly<Balance>): Rng {
  return createRng(keyedRngState(seedRngState(balance.weekly.salt), key));
}

function rawDeck(b: number, balance: DeepReadonly<Balance>): string[] {
  return keyedRng(`${DECK_KEY}${b}`, balance).shuffle(balance.weekly.scenarioPool);
}

/**
 * Deck block `b` (§2 step 1): the pool shuffled, with its first two entries swapped when the first equals the
 * previous block's last, so no scenario runs two weeks in a row. O(1) for pools of 3+ (the swap never touches the
 * last entry); smaller pools recurse.
 */
export function weeklyDeck(b: number, balance: DeepReadonly<Balance> = BALANCE): string[] {
  const deck = rawDeck(b, balance);
  const n = deck.length;
  if (b > 0 && n >= 2) {
    const prevLast = n >= 3 ? rawDeck(b - 1, balance)[n - 1] : weeklyDeck(b - 1, balance)[n - 1];
    if (deck[0] === prevLast) [deck[0], deck[1]] = [deck[1] as string, deck[0] as string];
  }
  return deck;
}

/** Severity budget of a challenge: the total severity allowed and the lowest severity drawn (per-scenario overrides apply). */
export function weeklyBudget(
  scenarioId: string,
  difficulty: WeeklyDifficulty,
  balance: DeepReadonly<Balance> = BALANCE,
): { budget: number; minSeverity: number } {
  const W = balance.weekly;
  const o = W.scenarioBudget[scenarioId]?.[difficulty];
  return { budget: o?.budget ?? W.severityBudget[difficulty], minSeverity: o?.minSeverity ?? 1 };
}

/** Mutators that may be drawn for this scenario and difficulty, in content order. */
export function eligibleMutators(
  scenarioId: string,
  difficulty: WeeklyDifficulty,
  data: WeeklyData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): WeeklyMutatorDef[] {
  const { budget, minSeverity } = weeklyBudget(scenarioId, difficulty, balance);
  const sprint = sprintsOn(balance);
  return data.weeklyMutators.filter(
    (m) =>
      !m.excludeScenarios.includes(scenarioId) &&
      m.severity <= budget &&
      m.severity >= minSeverity &&
      (sprint
        ? !(m.excludeSprintScenarios ?? []).includes(scenarioId) && !(difficulty === 'hard' && (m.excludeSprintHard ?? []).includes(scenarioId))
        : m.sprintOnly !== true),
  );
}

/** True when `a` and `b` are a banned pair (either order). */
export function isBannedPair(a: string, b: string, data: WeeklyData = gameData): boolean {
  return data.weeklyBannedPairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** Partners `first` may be drawn with (§2 step 3), in content order. */
function partnersOf(first: WeeklyMutatorDef, eligible: readonly WeeklyMutatorDef[], budget: number, data: WeeklyData, firstCost: number = first.severity): WeeklyMutatorDef[] {
  return eligible.filter((m) => m.id !== first.id && !isBannedPair(first.id, m.id, data) && firstCost + m.severity <= budget);
}

/** Every mutator set a challenge may draw for this scenario and difficulty: each single and each legal pair. */
export function legalMutatorSets(
  scenarioId: string,
  difficulty: WeeklyDifficulty,
  data: WeeklyData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): WeeklyMutatorDef[][] {
  const eligible = eligibleMutators(scenarioId, difficulty, data, balance);
  const { budget } = weeklyBudget(scenarioId, difficulty, balance);
  const closers = sprintsOn(balance) && balance.weekly.sprint.closerFirst ? eligible.filter((m) => m.sprintOnly === true) : [];
  if (closers.length > 0) {
    // M39 G: a closer alone, or a closer and an M36 twist (the closer costs closerBudgetCost), as weeklyChallenge draws.
    const rest = eligible.filter((m) => m.sprintOnly !== true);
    const cost = balance.weekly.sprint.closerBudgetCost;
    return closers.flatMap((c) => [[c], ...partnersOf(c, rest, budget, data, cost).map((m) => [c, m])]);
  }
  const out: WeeklyMutatorDef[][] = eligible.map((m) => [m]);
  for (let i = 0; i < eligible.length; i++) {
    const a = eligible[i] as WeeklyMutatorDef;
    for (const b of partnersOf(a, eligible.slice(i + 1), budget, data)) out.push([a, b]);
  }
  return out;
}

/**
 * The challenge of week `w` (§2): the scenario from the deck, then seed, difficulty, mutator count and mutators
 * from the week's own keyed stream. Pure and O(1) per week. Throws on a bad `w` or when no mutator is eligible
 * (the validator rules that out for shipped content).
 */
export function weeklyChallenge(w: number, data: WeeklyData = gameData, balance: DeepReadonly<Balance> = BALANCE): WeeklyChallenge {
  if (!Number.isSafeInteger(w) || w < 0) throw new Error(`Weekly: the week index must be a whole number ≥ 0, got ${String(w)}.`);
  const W = balance.weekly;
  const n = W.scenarioPool.length;
  if (n === 0) throw new Error('Weekly: the scenario pool is empty.');
  const scenarioId = weeklyDeck(Math.floor(w / n), balance)[w % n] as string;

  const rng = keyedRng(`${WEEK_KEY}${w}`, balance);
  const seed = rng.int(1, balance.replay.rankedSeedMax);
  const difficulty = rng.weighted(W.difficulties, (d) => d.weight).id;
  // M39 G: sprints use their own per-difficulty chance of a second twist (one draw either way).
  const count = rng.chance(sprintsOn(balance) ? W.sprint.twoTwistChance[difficulty] : W.twoMutatorChance) ? 2 : 1;
  const eligible = eligibleMutators(scenarioId, difficulty, data, balance);
  if (eligible.length === 0) throw new Error(`Weekly: no mutator is eligible for ${scenarioId} on ${difficulty}.`);
  // M39 G: a sprint's first twist closes an obvious route (the sprint-only twists), when one is eligible.
  const closers = sprintsOn(balance) && W.sprint.closerFirst ? eligible.filter((m) => m.sprintOnly === true) : [];
  const first = rng.pick(closers.length > 0 ? closers : eligible);
  const chosen = new Set<string>([first.id]);
  if (count === 2) {
    const budget = weeklyBudget(scenarioId, difficulty, balance).budget;
    // M39 G: after a closer, the second twist is an M36 one and the closer costs closerBudgetCost of the budget.
    const pool =
      closers.length > 0
        ? partnersOf(first, eligible.filter((m) => m.sprintOnly !== true), budget, data, W.sprint.closerBudgetCost)
        : partnersOf(first, eligible, budget, data);
    if (pool.length > 0) chosen.add(rng.pick(pool).id);
  }
  const mutatorIds = data.weeklyMutators.filter((m) => chosen.has(m.id)).map((m) => m.id);
  return { weekIndex: w, scenarioId, mutatorIds, seed, difficulty };
}

// --- the run ----------------------------------------------------------------------------------------------

/** The mutator defs for `ids` in the given order. Throws `Weekly: …` on an unknown id. */
export function mutatorsByIds(ids: readonly string[], data: WeeklyData = gameData): WeeklyMutatorDef[] {
  return ids.map((id) => {
    const m = data.weeklyMutators.find((x) => x.id === id);
    if (!m) throw new Error(`Weekly: unknown mutator "${id}".`);
    return m;
  });
}

/**
 * M39 G: the scenario as a weekly sprint starts it: `sprintStart.ownedTechs` added (once each) and
 * `sprintStart.rules` appended to its rules when sprints are on; otherwise the scenario itself.
 */
export function withSprintStart(scenario: ScenarioDef, balance: DeepReadonly<Balance> = BALANCE): ScenarioDef {
  const extra = scenario.sprintStart;
  if (!sprintsOn(balance) || extra === undefined) return scenario;
  const owned = new Set(scenario.ownedTechs);
  return {
    ...scenario,
    ownedTechs: [...scenario.ownedTechs, ...extra.ownedTechs.filter((id) => !owned.has(id))],
    rules: [...scenario.rules, ...(extra.rules ?? [])],
  };
}

/**
 * The scenario with the mutators' start tweaks applied (§5.1). Pure: the input is not modified. `null` cash and
 * reputation resolve to the BALANCE defaults first; a `null` founder equity stays null unless a mutator adds equity.
 */
export function applyMutators(scenario: ScenarioDef, mutators: readonly WeeklyMutatorDef[], balance: DeepReadonly<Balance> = BALANCE): ScenarioDef {
  if (mutators.length === 0) return scenario;
  const B = balance.economy;
  let cashMult = 1;
  let staffMult = 1;
  let loanFrac = 0;
  let techDebtAdd = 0;
  let equityAdd = 0;
  let rivalCashMult = 1;
  const rep: Reputation = { consumer: 0, enterprise: 0, investor: 0 };
  for (const m of mutators) {
    const s = m.start;
    cashMult *= s.cashMult ?? 1;
    staffMult *= s.staffMult ?? 1;
    loanFrac += s.loanFrac ?? 0;
    techDebtAdd += s.techDebtAdd ?? 0;
    equityAdd += s.equityAdd ?? 0;
    rivalCashMult *= s.rivalCashMult ?? 1;
    rep.consumer += s.rep?.consumer ?? 0;
    rep.enterprise += s.rep?.enterprise ?? 0;
    rep.investor += s.rep?.investor ?? 0;
  }
  const baseCash = scenario.cash ?? B.startCash;
  const baseRep = scenario.reputation ?? B.startReputation;
  const F = scenario.finance;
  const founderEquity =
    equityAdd === 0 ? F.founderEquity : Math.min(1, (F.founderEquity ?? balance.finance.startingFounderEquity) + equityAdd);
  return {
    ...scenario,
    cash: baseCash * cashMult,
    reputation: {
      consumer: clamp(baseRep.consumer + rep.consumer, 0, B.scaleMax),
      enterprise: clamp(baseRep.enterprise + rep.enterprise, 0, B.scaleMax),
      investor: clamp(baseRep.investor + rep.investor, 0, B.scaleMax),
    },
    techDebt: scenario.techDebt + techDebtAdd,
    staff: scenario.staff.map((s) => ({ ...s, count: Math.floor(s.count * staffMult) })),
    finance: { ...F, founderEquity, loanScaled: F.loanScaled + Math.round(loanFrac * baseCash) },
    rivals: { ...scenario.rivals, cashMult: scenario.rivals.cashMult * rivalCashMult },
  };
}

/**
 * The mutators' rules as timed modifiers from `startTick` (`'run'` lasts to endTick), eventId `weekly:<id>`. A rule
 * with `eras` applies only when `era` (the start era) is within them.
 */
export function weeklyActiveMods(mutators: readonly WeeklyMutatorDef[], startTick: number, balance: DeepReadonly<Balance> = BALANCE, era: number | null = null): ActiveModifier[] {
  const out: ActiveModifier[] = [];
  const runWeeks = balance.time.endTick - startTick;
  for (const m of mutators) {
    for (const r of m.rules) {
      if (r.eras !== undefined && (era === null || era < r.eras[0] || era > r.eras[1])) continue;
      out.push({ eventId: `${WEEKLY_EVENT_PREFIX}${m.id}`, key: r.key, op: r.op, value: r.value, untilTick: startTick + (r.weeks === 'run' ? runWeeks : r.weeks) });
    }
  }
  return out;
}

/**
 * The mutators' bans resolved for a start in `era` (ipoBeforeEra is absolute; 0 = none). `sprint` (M39 G): a sprint
 * bans the sale. Contract channels are the union over the mutators, in CHANNELS order of first mention.
 */
export function weeklyBansOf(mutators: readonly WeeklyMutatorDef[], era: number, sprint = false): WeeklyBans {
  let loans = false;
  let rounds = false;
  let offset = 0;
  const contracts: Channel[] = [];
  for (const m of mutators) {
    loans ||= m.bans.loans === true;
    rounds ||= m.bans.rounds === true;
    offset = Math.max(offset, m.bans.ipoEraOffset ?? 0);
    for (const c of m.bans.contracts ?? []) if (!contracts.includes(c)) contracts.push(c);
  }
  return { loans, rounds, ipoBeforeEra: offset > 0 ? era + offset : 0, sale: sprint, contracts };
}

/**
 * M39 G (m39-living-market.md §G): the sprint of a weekly on `scenario` at `difficulty`, or null when sprints are off:
 * endTick = startTick + weekly.sprint.weeks, target = scenario.sprintTarget × eraScale(scenario.era) ×
 * DIFFICULTY[difficulty].sprintTargetMult. Throws `Weekly: …` when the scenario has no positive sprint target.
 */
export function weeklySprintOf(
  scenario: Pick<ScenarioDef, 'id' | 'era' | 'startTick' | 'sprintTarget'>,
  difficulty: Difficulty,
  balance: DeepReadonly<Balance> = BALANCE,
  diffTable: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
): WeeklySprint | null {
  if (!sprintsOn(balance)) return null;
  const base = scenario.sprintTarget;
  if (base === undefined || !(base > 0) || !Number.isFinite(base)) throw new Error(`Weekly: scenario "${scenario.id}" has no sprint target.`);
  return {
    endTick: scenario.startTick + balance.weekly.sprint.weeks,
    target: base * eraScale(scenario.era, balance) * diffTable[difficulty].sprintTargetMult,
  };
}

/** The sprint of week `c` (its scenario from `data`), or null when sprints are off. */
export function challengeSprint(
  c: Pick<WeeklyChallenge, 'scenarioId' | 'difficulty'>,
  data: Pick<GameData, 'scenarios'> = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  diffTable: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
): WeeklySprint | null {
  if (!sprintsOn(balance)) return null;
  const scenario = data.scenarios.find((x) => x.id === c.scenarioId);
  if (!scenario) throw new Error(`Weekly: unknown scenario "${c.scenarioId}".`);
  return weeklySprintOf(scenario, c.difficulty, balance, diffTable);
}

/** Mutator id of a `weekly:<id>` activeMods entry (null for other entries). */
export function weeklyMutatorIdOf(eventId: string): string | null {
  return eventId.startsWith(WEEKLY_EVENT_PREFIX) ? eventId.slice(WEEKLY_EVENT_PREFIX.length) : null;
}
