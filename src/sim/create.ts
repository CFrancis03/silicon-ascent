// createGame (docs/specs/architecture.md "Core API"; scenario starts and the meta slice per
// docs/specs/progression.md §2.2 and §6.3). Every start, the default garage included, is built by the same
// fixed 8-step order, drawing from the seeded RNG only in that order: 1 world, 2 research, 3 company (staff
// names, then the candidate pool), 4 products, 5 finance, 6 rivals, 7 market, 8 meta. The market has no
// draws; it is built before the rivals because founding a rival reads segment sizes.
// Ranked runs then switch to a stream keyed by the player id (after step 6, see 7b below), so the start itself is
// the same for every player on a seed.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { easedDifficulty } from './easeIn';
import { gameData } from '../data';
import { tickOfYear, yearOfTick } from './calendar';
import { computeBurn, defaultAssignment, eraValue, generateCandidates, marketSalary, uniqueCandidateName } from './economy';
import { initialFinance, loanRate } from './finance';
import { segmentSize } from './market';
import { emptyMarketHistory } from './marketHistory';
import { clamp } from './math';
import { founderIndex, resolveStartBonuses } from './meta/bonuses';
import { preSatisfiedAchievements } from './meta/preSatisfied';
import { scenarioErrors, scenarioYear } from './meta/scenario';
import { addFollowers, followersOf } from './meta/sprintStart';
import { applyMutators, mutatorsByIds, withSprintStart, weeklyActiveMods, weeklyBansOf, weeklyChallenge, weeklySprintOf } from './meta/weekly';
import { foldActiveMods } from './modifiers';
import { newProduct } from './productActions';
import { componentsOf, contentIndex, designError, devRequiredFor, eraAt, isUserStock } from './products';
import { playerResearchCache, techIndex } from './research';
import { RIVAL_ARCHETYPES, foundRival, rivalIndex, rivalName } from './rivalCore';
import { newReplayLog } from './replay/log';
import { createRng, keyedRngState, seedRngState } from './rng';
import type { Rng } from './rng';
import { SAVE_VERSION } from './save';
import { initialMilestones } from './systems/victory';
import { worldProgress } from './systems/world';
import { eraScale } from './scale';
import { DIFFICULTY_LEVELS, DISCIPLINES, ROLES } from './types';
import type {
  ActiveModifier,
  Balance,
  ChannelCapacity,
  CompanyState,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  Discipline,
  Employee,
  EventsState,
  FinanceState,
  FounderNodeDef,
  GameData,
  GameState,
  Loadout,
  Loan,
  MarketState,
  ModifierTable,
  ProductDesign,
  ProductState,
  PublicState,
  Reputation,
  ResearchState,
  RivalArchetype,
  RivalMove,
  RivalState,
  Role,
  RpSource,
  RunMetaState,
  ScenarioDef,
  StartBonuses,
  VictoryState,
  WeeklyChallenge,
  WeeklyMutatorDef,
  WorldState,
} from './types';
import { markParts, playerValuationInput, valuationOf } from './valuation';

export interface NewGameOptions {
  seed: number;
  difficulty: Difficulty;
  /** Scenario start (default: BALANCE.meta.defaultScenarioId, the garage). */
  scenarioId?: string;
  /** Founder's role (default `balance.economy.founder.role`); a trait with a founder overrides it. */
  founderRole?: Role;
  founderName?: string;
  /** Founder-tree loadout by content ids (default: the default trait, no passives). Ownership is the UI's job (validateLoadout). */
  loadout?: Loadout;
  /** Profile binding (null/absent = unbound: the run is never credited). */
  runId?: number | null;
  profileId?: string | null;
  /**
   * Ranked run (docs/specs/leaderboard.md §2.2): a ranked difficulty, the default scenario, the default loadout
   * (neutral meta), a seed in [1, rankedSeedMax] and a short founder name, else createGame throws "Ranked: …".
   * Ranked runs are always Ironman.
   */
  ranked?: boolean;
  /**
   * Leaderboard player id (leaderboard.md §7): base64url(SHA-256(playerSecret)[0..16]), 22 characters. Required
   * for ranked runs and recorded in `replay.opts`, which binds the run to its player. It keys the RNG stream a
   * ranked run continues with after its start (step 7b), so the same log under another id is another game.
   * Ignored by unranked runs.
   */
  playerId?: string;
  /**
   * Weekly challenge run (weekly-m36.md §5.1): the week index. The scenario (default: the week's), difficulty,
   * the default loadout and an unranked run are required, else createGame throws "Weekly: …". The seed is not
   * checked here (the harness plays other seeds; the profile credit checks it). Weekly runs are always Ironman.
   */
  weekly?: number;
  /**
   * M39 G, harness and tests only: play the week with these mutators instead of the drawn ones (the weekly sweep's
   * no-twist baseline passes []). meta.weekly.mutatorIds records what was played, so the profile never credits the
   * run to the week's record; not recorded in the replay.
   */
  weeklyMutatorIds?: readonly string[];
}

/** Prefix of the key the ranked per-player stream is derived from (an identifier, not a tunable). */
const RANKED_STREAM_KEY = 'silicon-ascent:ranked-player:';

/** Shape of a leaderboard player id: 16 bytes as base64url, 22 characters (leaderboard.md §7). */
export const PLAYER_ID_RE = /^[A-Za-z0-9_-]{22}$/;

/** Throws `Ranked: …` when the options break a ranked rule (leaderboard.md §2.2). */
function checkRanked(opts: NewGameOptions, balance: DeepReadonly<Balance>): void {
  const R = balance.replay;
  const M = balance.meta;
  if (!R.rankedDifficulties.includes(opts.difficulty)) throw new Error(`Ranked: ${opts.difficulty} difficulty is not ranked.`);
  if (opts.scenarioId !== undefined && opts.scenarioId !== M.defaultScenarioId) throw new Error('Ranked: only the default start is ranked.');
  const l = opts.loadout;
  if (l !== undefined && (l.traitId !== M.defaultTraitId || l.passiveIds.length > 0)) throw new Error('Ranked: founder bonuses are not allowed.');
  if (opts.playerId === undefined || !PLAYER_ID_RE.test(opts.playerId)) throw new Error('Ranked: the run must be bound to a leaderboard player id.');
  if (opts.seed < 1 || opts.seed > R.rankedSeedMax) throw new Error(`Ranked: the seed must be between 1 and ${R.rankedSeedMax}.`);
  if (opts.founderName !== undefined && opts.founderName.length > R.maxFounderNameLength) {
    throw new Error(`Ranked: the founder name must be at most ${R.maxFounderNameLength} characters.`);
  }
}

/** The week's challenge and mutators; throws `Weekly: …` when the options break a weekly rule (§5.1). */
function checkWeekly(
  w: number,
  opts: NewGameOptions,
  data: GameData,
  balance: DeepReadonly<Balance>,
): { challenge: WeeklyChallenge; mutators: WeeklyMutatorDef[] } {
  const M = balance.meta;
  const c = weeklyChallenge(w, data, balance);
  if (opts.scenarioId !== undefined && opts.scenarioId !== c.scenarioId) throw new Error(`Weekly: week ${w} plays ${c.scenarioId}, not ${opts.scenarioId}.`);
  if (opts.difficulty !== c.difficulty) throw new Error(`Weekly: week ${w} is played on ${c.difficulty}, not ${opts.difficulty}.`);
  const l = opts.loadout;
  if (l !== undefined && (l.traitId !== M.defaultTraitId || l.passiveIds.length > 0)) throw new Error('Weekly: founder bonuses are not allowed.');
  if (opts.ranked === true) throw new Error('Weekly: weekly runs are not ranked.');
  if (opts.weeklyMutatorIds === undefined) return { challenge: c, mutators: mutatorsByIds(c.mutatorIds, data) };
  const mutators = mutatorsByIds(opts.weeklyMutatorIds, data);
  return { challenge: { ...c, mutatorIds: mutators.map((m) => m.id) }, mutators };
}

const DEFAULT_FOUNDER_NAME = 'You (founder)';

/**
 * A weekly run's company name (playtest M38: it kept the garage default "Garage Computing"): named after the week, counted
 * from 1 as the challenge is shown to players (week index 0 = "Week 1").
 */
export function weeklyCompanyName(weekIndex: number): string {
  return `Week ${String(weekIndex + 1)} Challenger`;
}

function perDiscipline<T>(make: (d: Discipline) => T): Record<Discipline, T> {
  const out = {} as Record<Discipline, T>;
  for (const d of DISCIPLINES) out[d] = make(d);
  return out;
}

/** The scenario to build: the given id (throws if unknown or inconsistent), else the default one if the content has it. */
function resolveScenario(id: string | undefined, data: GameData, balance: DeepReadonly<Balance>): ScenarioDef | null {
  const wanted = id ?? balance.meta.defaultScenarioId;
  const scenario = data.scenarios.find((s) => s.id === wanted) ?? null;
  if (!scenario) {
    if (id !== undefined) throw new Error(`Unknown scenario "${id}"`);
    return null;
  }
  const errors = scenarioErrors(scenario, data, balance);
  if (errors.length > 0) throw new Error(`Inconsistent scenario: ${errors.join('; ')}`);
  return scenario;
}

/** A weekly run's start: the week's scenario with its mutators applied (§5.1); throws when the result is inconsistent. */
function resolveWeeklyScenario(weekly: { challenge: WeeklyChallenge; mutators: WeeklyMutatorDef[] }, data: GameData, balance: DeepReadonly<Balance>): ScenarioDef {
  const base = resolveScenario(weekly.challenge.scenarioId, data, balance);
  if (base === null) throw new Error(`Unknown scenario "${weekly.challenge.scenarioId}"`);
  const scenario = applyMutators(withSprintStart(base, balance), weekly.mutators, balance);
  const errors = scenarioErrors(scenario, data, balance);
  if (errors.length > 0) throw new Error(`Weekly: inconsistent start: ${errors.join('; ')}`);
  return scenario;
}

/** The loadout with content-level checks (ids exist, kinds match, distinct passives, ≤ maxPassiveSlots). Throws. */
function resolveLoadout(opt: Loadout | undefined, data: GameData, balance: DeepReadonly<Balance>): { loadout: Loadout; trait: FounderNodeDef | null } {
  const M = balance.meta;
  const loadout: Loadout = opt ? { traitId: opt.traitId, passiveIds: [...opt.passiveIds] } : { traitId: M.defaultTraitId, passiveIds: [] };
  const index = founderIndex(data);
  const trait = index.get(loadout.traitId) ?? null;
  if (trait === null ? loadout.traitId !== M.defaultTraitId : trait.kind !== 'trait') throw new Error(`Unknown trait "${loadout.traitId}"`);
  if (loadout.passiveIds.length > M.maxPassiveSlots) throw new Error(`At most ${M.maxPassiveSlots} passives`);
  const seen = new Set<string>();
  for (const id of loadout.passiveIds) {
    if (index.get(id)?.kind !== 'passive') throw new Error(`Unknown passive "${id}"`);
    if (seen.has(id)) throw new Error(`Passive "${id}" listed twice`);
    seen.add(id);
  }
  return { loadout, trait };
}

/** Creates a fresh run. Throws on invalid options (bad seed, unknown difficulty, scenario, loadout or role) or an inconsistent scenario. */
export function createGame(
  opts: NewGameOptions,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
): GameState {
  const { seed } = opts;
  if (!Number.isSafeInteger(seed)) throw new Error(`Seed must be a safe integer, got ${String(seed)}`);
  if (!(DIFFICULTY_LEVELS as readonly string[]).includes(opts.difficulty)) {
    throw new Error(`Unknown difficulty "${String(opts.difficulty)}"`);
  }
  const ranked = opts.ranked === true;
  if (ranked) checkRanked(opts, balance);
  const B = balance.economy;
  const M = balance.meta;
  if (opts.weeklyMutatorIds !== undefined && opts.weekly === undefined) throw new Error('Weekly: weeklyMutatorIds needs a weekly run.');
  const weekly = opts.weekly === undefined ? null : checkWeekly(opts.weekly, opts, data, balance);
  const scenario = weekly === null ? resolveScenario(opts.scenarioId, data, balance) : resolveWeeklyScenario(weekly, data, balance);
  // M39 G: a weekly run is a sprint (null when weekly.sprint.weeks is 0, the M36 weekly).
  const sprint = weekly === null || scenario === null ? null : weeklySprintOf(scenario, opts.difficulty, balance, difficulty);
  const { loadout, trait } = resolveLoadout(opts.loadout, data, balance);
  const founderRole = trait?.founder?.role ?? opts.founderRole ?? B.founder.role;
  if (!(ROLES as readonly string[]).includes(founderRole)) throw new Error(`Unknown founder role "${founderRole}"`);
  const bonuses = resolveStartBonuses(loadout, data, balance);
  if (ranked && bonuses.impact.total !== 0) throw new Error('Ranked: the default loadout must give no meta bonus.');
  const diff = difficulty[opts.difficulty];
  const era = scenario ? scenario.era : balance.world.startEra;
  const startTick = scenario ? scenario.startTick : 0;
  const rng = createRng(seedRngState(seed));

  // 1. World.
  // economy.md §9: eased multipliers start at their week-0 value (Normal when the difficulty eases in).
  const world = startWorld(scenario, era, startTick, easedDifficulty(diff, 0), balance);
  // Scenario rules are timed modifiers from the first tick (folded into the player cache in step 2).
  const activeMods: ActiveModifier[] = (scenario?.rules ?? []).map((r) => ({
    eventId: `scenario:${scenario?.id ?? ''}`,
    key: r.key,
    op: r.op,
    value: r.value,
    untilTick: startTick + r.weeks,
  }));
  if (weekly !== null) activeMods.push(...weeklyActiveMods(weekly.mutators, startTick, balance, era));
  const tempMods = foldActiveMods(activeMods);

  // 2. Research.
  const research = initialResearch(data, startTick, scenario, bonuses.mods, tempMods);

  // 3. Company: founder, scenario staff (names from the pools), then the candidate pool.
  let nextId = 1;
  const specialty = founderRole === 'engineer' ? (trait?.founder?.specialty ?? B.founder.specialty) : null;
  const founder: Employee = {
    id: `emp-${nextId}`,
    name: opts.founderName ?? DEFAULT_FOUNDER_NAME,
    role: founderRole,
    isFounder: true,
    skill: B.founder.skill,
    specialty,
    salary: 0,
    morale: B.founder.morale,
    burnout: 0,
    loyalty: B.founder.loyalty,
    crunch: false,
    hiredTick: startTick,
    rampWeeksLeft: 0,
    leaveWeeksLeft: 0,
    assignment: defaultAssignment(founderRole, specialty, B),
    lastSalaryChangeTick: null,
  };
  nextId += 1;

  const unitSize = eraValue(B.unitSizeByEra, era);
  // M30 E2: a run starts at its era's full pay level (the ramp follows era changes during the run).
  const wageIndex = eraValue(B.wageIndex, era);
  const pay = { wageIndex, unitSize };
  const staff: Employee[] = [founder];
  const takenNames = new Set<string>([founder.name]);
  for (const entry of scenario?.staff ?? []) {
    for (let i = 0; i < entry.count; i++) {
      const id = `emp-${nextId}`;
      nextId += 1;
      const skill = clamp(entry.skill, B.skillMin, B.skillCap);
      const spec = entry.role === 'engineer' ? (entry.specialty ?? B.founder.specialty) : null;
      staff.push({
        id,
        name: uniqueCandidateName(data.names, entry.role, id, rng, takenNames, B.nameRedraws),
        role: entry.role,
        isFounder: false,
        skill,
        specialty: spec,
        salary: marketSalary(entry.role, skill, pay, B, research.modifiers, diff),
        morale: B.hireMorale,
        burnout: 0,
        loyalty: B.startLoyalty,
        crunch: false,
        hiredTick: startTick,
        rampWeeksLeft: 0,
        leaveWeeksLeft: 0,
        assignment: defaultAssignment(entry.role, spec, B),
        lastSalaryChangeTick: null,
      });
    }
  }
  const reputation = startReputation(scenario?.reputation ?? B.startReputation, bonuses, B.scaleMax);
  const gen = generateCandidates(
    eraValue(B.poolSize, era),
    {
      era,
      tick: startTick,
      unitSize,
      wageIndex,
      repAvg: (reputation.consumer + reputation.enterprise + reputation.investor) / 3,
      mods: research.modifiers,
      diff,
      nextId,
      names: data.names,
      takenNames,
      minEngineers: B.openingPool.minEngineers,
      engineerMaxSkill: B.openingPool.engineerMaxSkill,
    },
    B,
    rng,
  );
  nextId = gen.nextId;

  const cash = Math.round((scenario?.cash ?? B.startCash) * eraScale(era, balance) * diff.startingCashMult * bonuses.cashMult);
  const techDebt = scenario?.techDebt ?? 0;
  const company: CompanyState = {
    name: weekly === null ? data.meta.defaultCompanyName : (sprint !== null ? scenario?.companyName : undefined) ?? weeklyCompanyName(weekly.challenge.weekIndex),
    cash,
    negativeCashWeeks: 0,
    staff,
    candidates: gen.candidates,
    nextCandidateRefreshTick: startTick + eraValue(B.refreshWeeks, era),
    officeTier: scenario?.officeTier ?? 0,
    officeMoveWeeksLeft: 0,
    unitSize,
    wageIndex,
    contractResearch: { budget: 0, discipline: B.founder.specialty, spend: 0, rp: 0 },
    wageScale: wageIndex * unitSize,
    reputation,
    techDebt,
    debtPaydownFrac: 0,
    morale: { avg: B.founder.morale, min: B.founder.morale, quitsLast13w: 0 },
    recentQuitTicks: [],
    compute: { owned: 0, building: [], rented: 0, demand: 0, shortfall: 0, bundled: 0 },
    data: { amount: 0, liability: 0 },
    rpRate: perDiscipline(() => 0),
    rpBreakdown: perDiscipline(
      (): RpSource => ({ team: 0, passive: 0, modMult: 1, dataMult: 1, computeMult: 1, contract: 0, total: 0 }),
    ),
    dpByProduct: {},
    qpByProduct: {},
    burn: { salaries: 0, rent: 0, compute: 0, other: 0, contracts: 0, total: 0 },
    revenueLastWeek: 0,
    cogsLastWeek: 0,
    marketingLastWeek: 0,
    contracts: { ops: { target: 0, cap: 0 }, sales: { target: 0, cap: 0 }, support: { target: 0, cap: 0 } },
    contractRetainerLastWeek: 0,
    winsLosses: 0,
    functions: { sales: 0, marketing: 0, support: 0, ops: 0 },
    debtCapacity: B.debtCapBase,
    debtRatio: 0,
    policies: { payFloor: null, rehire: false },
    vacancies: [],
    recruiting: null,
    recruitCooldownUntil: 0,
  };
  company.burn = computeBurn(company, era, B, research.modifiers);

  const events: EventsState = { ...initialEvents(startTick, balance), activeMods, tempMods, fired: firedBefore(scenario, data, balance) };
  const meta: RunMetaState = {
    runId: opts.runId ?? null,
    profileId: opts.profileId ?? null,
    scenarioId: scenario?.id ?? M.defaultScenarioId,
    startTick,
    traitId: loadout.traitId,
    passiveIds: loadout.passiveIds,
    bonuses,
    lpMult: scenario?.lpMult ?? 1,
    ironman: opts.difficulty === 'brutal' || ranked || weekly !== null,
    ironmanBroken: false,
    ranked,
    earned: [],
    preSatisfied: [],
    track: { minCash: cash, maxTechDebt: techDebt, peakStaff: staff.length },
    nextAchievementCheck: startTick,
    // Set from the created company below (step 6c).
    startValueReal: balance.finance.floorBase,
    weekly:
      weekly === null
        ? null
        : {
            weekIndex: weekly.challenge.weekIndex,
            mutatorIds: [...weekly.challenge.mutatorIds],
            bans: weeklyBansOf(weekly.mutators, era, sprint !== null),
            sprint,
          },
  };
  const opening = scenario === null || scenario.id === M.defaultScenarioId ? 'opens its garage door.' : `opens its doors: ${scenario.name}.`;

  let state: GameState = {
    version: SAVE_VERSION,
    seed,
    rng: rng.getState(),
    tick: startTick,
    difficulty: opts.difficulty,
    status: 'running',
    outcome: null,
    nextId,
    company,
    research,
    products: [],
    // 7. Market (no draws; needed by rival founding in step 6).
    market: startMarket(data, era, startTick, world, balance),
    rivals: [],
    rivalActivity: { moves: [], lastEra: era },
    finance: initialFinance(
      { cash: company.cash, investorRep: company.reputation.investor, era, macroValuation: world.macro.valuation, techs: research.purchasedCount },
      balance,
    ),
    events,
    world,
    victory: initialVictory(balance, era),
    meta,
    history: { cash: [], revenue: [], market: emptyMarketHistory() },
    log: [{ tick: startTick, kind: 'info', text: `${company.name} ${opening}` }],
    replay: newReplayLog(opts, startTick, data, balance, difficulty),
  };
  // 4. Products, 5. finance.
  if (scenario) {
    state = addScenarioProducts(state, scenario, data, balance);
    state = applyScenarioFinance(state, scenario, balance);
  }
  // 6. Rivals (M39 G: then a weekly twist's rival copies of the start products, no draws).
  const founded = setupRivals(state, data, balance, easedDifficulty(diff, 0), rng, scenario);
  const withRivals = weekly === null ? founded : addFollowers(founded, followersOf(weekly.mutators), data, balance);
  // 7b. Ranked runs: from here on the run draws from a stream keyed by the player id (leaderboard.md §2.2,
  // "Player-bound randomness"). The start above (world, staff, candidates, rivals) is the seed's alone, so a
  // daily seed gives every player the same opening; every later draw differs per player, so a log re-bound to
  // another id replays to a different game. Unranked runs keep the seed's stream unchanged.
  const runRng = ranked ? keyedRngState(rng.getState(), `${RANKED_STREAM_KEY}${opts.playerId ?? ''}`) : rng.getState();
  // 6b. World progress (no draws): the discovery counts and era progress the world step computes, now that the
  // start's techs and the rivals' head-start nodes are known, so week 0 already uses the era progress (and the
  // drifted segment mixes) of the first tick (M25 F13). The rivals above were founded at progress 0, as before.
  const progressed: GameState = { ...withRivals, rng: runRng, world: worldProgress(withRivals, data, balance).world };
  // 6c. M39 A: the start value in real dollars (one valuationOf on the created state, no draws), the reference exit
  // points grow from (score.ts exitGrowth).
  const created: GameState = { ...progressed, meta: { ...progressed.meta, startValueReal: startValueRealOf(progressed, balance) } };
  // 8. Meta: the tick achievements this start already satisfies are never earned in the run (§4.2).
  const preSatisfied = preSatisfiedAchievements(created, data, balance, difficulty);
  return preSatisfied.length === 0 ? created : { ...created, meta: { ...created.meta, preSatisfied } };
}

/**
 * M39 A: companyValue(state) ÷ eraScale(world.era), the value recomputed with valuationOf (marked at sentiment 1, as
 * a public start is). Falls back to finance.floorBase if the value is not positive.
 */
function startValueRealOf(state: GameState, balance: DeepReadonly<Balance>): number {
  const parts = markParts(
    valuationOf(playerValuationInput(state, balance), state.world.era, state.world.macro.valuation, balance),
    1,
    state.finance.public !== null,
    balance,
  );
  const v = parts.value / eraScale(state.world.era, balance);
  return Number.isFinite(v) && v > 0 ? v : balance.finance.floorBase;
}

/** Start reputation: base + meta deltas, within 0..scaleMax. */
function startReputation(base: Readonly<Reputation>, bonuses: StartBonuses, max: number): Reputation {
  return {
    consumer: clamp(base.consumer + bonuses.rep.consumer, 0, max),
    enterprise: clamp(base.enterprise + bonuses.rep.enterprise, 0, max),
    investor: clamp(base.investor + bonuses.rep.investor, 0, max),
  };
}

/** Fire-once events forced in a year before the scenario's start year (they are history now). */
function firedBefore(scenario: ScenarioDef | null, data: GameData, balance: DeepReadonly<Balance>): string[] {
  if (scenario === null || scenario.startTick === 0) return [];
  const year = scenarioYear(scenario.startTick, balance) ?? yearOfTick(scenario.startTick, balance.time.epoch);
  const out: string[] = [];
  for (const e of data.events) if (e.trigger.once && e.trigger.forceYear !== null && e.trigger.forceYear < year) out.push(e.id);
  return out;
}

/**
 * The world at a scenario start (§6.3 step 1): eras 1..era at their nominal years (the last capped at the start),
 * episodes whose window ended before the start year done, the scenario's macro episode installed.
 */
function startWorld(
  scenario: ScenarioDef | null,
  era: number,
  startTick: number,
  diff: Readonly<DifficultyMods>,
  balance: DeepReadonly<Balance>,
): WorldState {
  const base = initialWorld(era, startTick, diff.marketDemandMult, balance);
  if (scenario === null || (startTick === 0 && scenario.macro === null)) return base;
  const W = balance.world;
  const epoch = balance.time.epoch;
  const eraHistory: WorldState['eraHistory'] = [];
  for (let e = 1; e <= era; e++) {
    const nominal = tickOfYear(W.eraYears[e - 1] ?? epoch.year, epoch);
    const prev = eraHistory[eraHistory.length - 1]?.tick ?? 0;
    eraHistory.push({ era: e, tick: e === era ? Math.min(startTick, Math.max(prev, nominal)) : clamp(nominal, prev, startTick) });
  }
  const eraStartTick = eraHistory[eraHistory.length - 1]?.tick ?? startTick;
  const year = scenarioYear(startTick, balance) ?? yearOfTick(startTick, epoch);
  const episodesDone: string[] = [];
  for (const [id, ep] of Object.entries(W.episodes)) if ((ep.window[1] ?? Infinity) < year) episodesDone.push(id);
  let macro = { ...base.macro, episodesDone };
  let macroDemand = base.macroDemand;
  const m = scenario.macro;
  if (m !== null) {
    const ep = (W.episodes as Readonly<Record<string, DeepReadonly<WorldEpisode>>>)[m.episodeId];
    const levels = m.phase === 'bubble' ? (ep?.bubble ?? W.normalLevels) : m.phase === 'recession' ? (ep?.bust ?? W.normalLevels) : W.normalLevels;
    if (!episodesDone.includes(m.episodeId)) episodesDone.push(m.episodeId);
    macro = { ...macro, ...levels, phase: m.phase, episodeId: m.episodeId, weeksLeft: m.weeksLeft, phaseStartTick: startTick };
    macroDemand = levels.demand * diff.marketDemandMult;
  }
  return { ...base, eraStartTick, eraHistory, macro, macroDemand };
}

type WorldEpisode = Balance['world']['episodes'][keyof Balance['world']['episodes']];

/** Segments at the start: sizes at the era's age at the start tick (step 7). */
function startMarket(data: GameData, era: number, startTick: number, world: WorldState, balance: DeepReadonly<Balance>): MarketState {
  const market = initialMarket(data, era, world.macroDemand);
  const weeks = startTick - world.eraStartTick;
  if (weeks <= 0) return market;
  const segments: MarketState['segments'] = {};
  for (const seg of data.segments) {
    const size = seg.eras.length > 0 ? segmentSize(seg, era, weeks, world.macroDemand, balance.time.weeksPerYear) : 0;
    segments[seg.id] = { size, weeksInEra: weeks };
  }
  return { ...market, segments };
}

/** Step 4: scenario products through the design legality check, launched scenarioProductAgeWeeks ago (or still in development). */
function addScenarioProducts(state: GameState, scenario: ScenarioDef, data: GameData, balance: DeepReadonly<Balance>): GameState {
  if (scenario.products.length === 0) return state;
  const index = contentIndex(data);
  const era = state.world.era;
  const scale = eraScale(era, balance);
  const unitSize = eraValue(balance.economy.unitSizeByEra, era);
  const launchedTick = state.tick - balance.meta.scenarioProductAgeWeeks;
  let s = state;
  const ids: string[] = [];
  for (const sp of scenario.products) {
    const cat = index.categories.get(sp.categoryId);
    const refPrice = cat ? eraAt(cat.refPrice, era) : 0;
    const design: ProductDesign = {
      name: sp.name,
      categoryId: sp.categoryId,
      componentIds: [...sp.componentIds],
      qualityTarget: sp.quality,
      price: sp.businessModel === 'ads' ? 0 : refPrice * sp.priceMult,
      businessModel: sp.businessModel,
      targetSegmentId: sp.segmentId,
      marketingBudget: sp.marketingScaled * scale,
      platformId: sp.hostIndex === null ? null : (ids[sp.hostIndex] ?? null),
      devMode: 'normal',
    };
    const err = designError(s, design, data, balance);
    if (err !== null) throw new Error(`Inconsistent scenario: scenario ${scenario.id}: product ${sp.name}: ${err}`);
    const id = `prod-${s.nextId}`;
    const required = cat ? devRequiredFor(cat, componentsOf(design.componentIds, index), design.qualityTarget, balance.products) : 0;
    const fresh = newProduct(id, design, launchedTick, required, null);
    let p: ProductState;
    if (sp.stage === 'development') {
      p = { ...fresh, createdTick: state.tick, devProgress: clamp(sp.devFrac, 0, 1) * required };
    } else {
      const base = Math.max(0, sp.installedBaseScaled) * unitSize;
      p = {
        ...fresh,
        stage: sp.stage,
        devProgress: required,
        launchedTick,
        quality: sp.quality,
        awareness: clamp(sp.awareness, 0, 1),
        freshness: 1,
        installedBase: base,
        users: isUserStock(sp.businessModel) ? base : 0,
      };
    }
    ids.push(id);
    s = { ...s, nextId: s.nextId + 1, products: [...s.products, p] };
  }
  return s;
}

/** Step 5: rounds, equity, IPO record, board pressure and loan, then the valuation recomputed with valuationOf. */
function applyScenarioFinance(state: GameState, scenario: ScenarioDef, balance: DeepReadonly<Balance>): GameState {
  const F = scenario.finance;
  if (F.rounds.length === 0 && !F.public && F.loanScaled <= 0 && F.founderEquity === null && F.boardPressure === 0 && state.products.length === 0) {
    return state;
  }
  const B = balance.finance;
  const tick = state.tick;
  let s = state;
  let f: FinanceState = {
    ...s.finance,
    founderEquity: F.founderEquity ?? s.finance.founderEquity,
    rounds: F.rounds.map((roundId) => ({ roundId, tick, raised: 0, preMoney: 0, postMoney: 0, dilution: 0, down: false })),
    stage: F.public ? 'public' : (F.rounds[F.rounds.length - 1] ?? 'bootstrap'),
    lastRoundTick: F.rounds.length > 0 ? tick : null,
    boardPressure: clamp(F.boardPressure, 0, B.maxPressure),
  };
  s = { ...s, finance: f };
  if (F.loanScaled > 0) {
    const terms = B.loans.terms;
    const principal = F.loanScaled * eraScale(s.world.era, balance);
    const loan: Loan = {
      id: `loan-${s.nextId}`,
      principal,
      original: principal,
      rateAnnual: loanRate(s, balance),
      termWeeks: terms[terms.length - 1] ?? 0,
      takenTick: tick,
      calledDueTick: null,
    };
    f = { ...f, loans: [loan] };
    s = { ...s, nextId: s.nextId + 1, finance: f };
  }
  // M27 §2: a public start is marked with marketCapOf at sentiment 1 (excess cash at excessCashWeight).
  const parts = markParts(valuationOf(playerValuationInput(s, balance), s.world.era, s.world.macro.valuation, balance), 1, F.public, balance);
  let pub: PublicState | null = null;
  if (F.public) {
    // No revenue history yet: expectations stay 0, so the first close only sets the bar (no surprise; M27 §4).
    pub = {
      ipoTick: tick,
      shares: parts.value / B.ipo.sharePrice,
      marketCap: parts.value,
      sentiment: 1,
      trendRevenue: 0,
      trendMargin: 0,
      expectedRevenue: 0,
      expectedNetIncome: 0,
      buybackThisQuarter: 0,
      splits: 0,
    };
  }
  f = { ...f, valuation: parts.value, valuationParts: parts, lastPostMoney: F.rounds.length > 0 ? parts.fundamental : 0, public: pub };
  return { ...s, finance: f };
}

/** No events yet; random events may fire from the first week. */
export function initialEvents(startTick: number, balance: DeepReadonly<Balance>): EventsState {
  return {
    pending: null,
    queue: [],
    scheduled: [],
    cooldowns: {},
    fired: [],
    lastFired: {},
    lastRandomTick: startTick - balance.events.minRandomGap,
    activeMods: [],
    tempMods: {},
    history: [],
  };
}

/** The world at the start of a run: `era` began at `startTick`, normal macro levels; a recession may come at any time. */
export function initialWorld(era: number, startTick: number, marketDemandMult: number, balance: DeepReadonly<Balance>): WorldState {
  const W = balance.world;
  return {
    era,
    eraStartTick: startTick,
    eraProgress: 0,
    techFrac: 0,
    timeFrac: 0,
    discoveredByEra: Array.from({ length: W.eraCount }, () => 0),
    // −1: not counted yet (createGame and the world step recount when the signature differs).
    discoveredSig: -1,
    eraHistory: [{ era, tick: startTick }],
    macroDemand: W.normalLevels.demand * marketDemandMult,
    macro: {
      phase: 'normal',
      episodeId: null,
      weeksLeft: 0,
      phaseStartTick: startTick,
      noise: 0,
      ...W.normalLevels,
      lastEndTick: startTick - W.recession.cooldownWeeks,
      episodesDone: [],
    },
  };
}

/** No progress toward any victory yet; era milestones before `startEra` are skipped (M27 §1.7). */
export function initialVictory(balance: DeepReadonly<Balance>, startEra: number): VictoryState {
  return {
    marketCapWeeks: 0,
    dominanceWeeks: 0,
    dominated: [],
    legacyWeeks: 0,
    thirdPartyEma: 0,
    ecosystemEma: 0,
    deviceShareEma: 0,
    hostedFracEma: 0,
    progress: { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 },
    stats: { peakValuation: 0, peakAnnualRevenue: 0, segmentWeeksLed: 0, peakLegacyShare: 0, peakDominated: 0, moonshotsCompleted: 0, peakLead: 0, peakProgress: 0 },
    score: null,
    milestones: initialMilestones(balance, startEra),
    pressure: 0,
    dominanceArmWeeks: 0,
  };
}

/** A channel with no capacity, no load and no contracts (fill 1: nothing is turned away). */
export function idleChannel(): ChannelCapacity {
  return { cap: 0, inHouse: 0, contract: 0, limit: 0, fee: 0, load: 0, fill: 1, outsourced: 0, serviceCost: 0, outsourcedCost: 0 };
}

/** Market at the start of a run: every segment at its era-start size, no shares yet, idle channels. */
export function initialMarket(data: GameData, era: number, macroDemand: number): MarketState {
  const segments: MarketState['segments'] = {};
  for (const seg of data.segments) {
    const def = seg.eras.length > 0 ? eraValue(seg.eras, era) : null;
    segments[seg.id] = { size: (def ? def.size : 0) * macroDemand, weeksInEra: 0 };
  }
  return {
    segments,
    segmentShares: {},
    legacyShare: {},
    stockoutEma: {},
    capacity: { ops: idleChannel(), sales: idleChannel(), support: idleChannel() },
    hostedRevenue: {},
    hostedTotal: 0,
    revenueAll: 0,
    playerSegmentRevenue: {},
  };
}

/**
 * Research state at the start of a run (§6.3 step 2): starting nodes plus the scenario's techs and doctrines,
 * all owned at `startTick`; doctrine siblings locked; every non-starting owned node counts as a purchase (cost
 * scaling stays honest, as if researched). The cache is the player fold: techs ⊗ meta ⊗ timed scenario rules.
 */
function initialResearch(
  data: GameData,
  startTick: number,
  scenario: ScenarioDef | null,
  metaMods: Readonly<Partial<ModifierTable>>,
  tempMods: Readonly<Partial<ModifierTable>>,
): ResearchState {
  const owned: Record<string, number> = {};
  for (const node of data.techTree) if (node.starting) owned[node.id] = startTick;
  let purchasedCount = 0;
  const doctrines: Record<string, string> = {};
  const locked: Record<string, string> = {};
  if (scenario) {
    const tech = techIndex(data);
    for (const id of [...scenario.ownedTechs, ...scenario.doctrines]) {
      const node = tech.byId.get(id);
      if (!node || owned[id] !== undefined) continue;
      owned[id] = startTick;
      if (!node.starting) purchasedCount += 1;
      if (node.type === 'doctrine' && node.doctrineGroup !== null) {
        doctrines[node.doctrineGroup] = id;
        for (const sib of tech.groupOptions.get(node.doctrineGroup) ?? []) if (sib !== id) locked[sib] = node.doctrineGroup;
      }
    }
  }
  const { modifiers, unlocked } = playerResearchCache(owned, metaMods, tempMods, data);
  return {
    owned,
    purchasedCount,
    banks: perDiscipline(() => 0),
    queue: [],
    active: [],
    progress: {},
    doctrines,
    locked,
    moonshots: {},
    observed: {},
    modifiers,
    unlocked,
    computeDemand: 0,
    lastBreakthrough: null,
    victoryMoonshot: null,
    lanes: perDiscipline(() => null),
    grants: {},
    capFreeTick: -1,
  };
}

/**
 * The starting rivals (rivals.md §2 setup; progression.md §6.3 step 6): `diff.rivalCount` of them; ≥ 5 → one
 * per archetype plus extras by extraArchetypeWeights; fewer → the scenario's required archetypes and the
 * Incumbent, plus a random draw of the others. Founded in archetype order (so hosted products find a
 * platform). After era 1 they are founded as entrants of the start era (rivals.md §3.10 tech budget), with
 * cash × the scenario's cashMult. Their head-start nodes are written to research.observed.
 */
function setupRivals(
  state: GameState,
  data: GameData,
  balance: DeepReadonly<Balance>,
  diff: Readonly<DifficultyMods>,
  rng: Rng,
  scenario: ScenarioDef | null,
): GameState {
  const B = balance.rivals;
  const ri = rivalIndex(data);
  const kinds = RIVAL_ARCHETYPES.filter((a) => ri.defs.has(a));
  const count = Math.max(0, Math.floor(diff.rivalCount));
  if (kinds.length === 0 || count === 0) return state;
  let chosen: RivalArchetype[];
  if (count >= kinds.length) {
    chosen = [...kinds];
    const extra = kinds.filter((a) => B.extraArchetypeWeights[a] > 0);
    while (chosen.length < count && extra.length > 0) chosen.push(rng.weighted(extra, (a) => B.extraArchetypeWeights[a]));
  } else {
    const head: RivalArchetype[] = [];
    for (const a of [...(scenario?.rivals.required ?? []), 'incumbent' as const]) {
      if (head.length < count && kinds.includes(a) && !head.includes(a)) head.push(a);
    }
    const rest = rng.shuffle(kinds.filter((a) => !head.includes(a))).slice(0, count - head.length);
    chosen = [...head, ...rest].sort((x, y) => RIVAL_ARCHETYPES.indexOf(x) - RIVAL_ARCHETYPES.indexOf(y));
  }
  const entrant = state.world.era > 1;
  const rivalDiff = { rivalCashMult: diff.rivalCashMult * (scenario?.rivals.cashMult ?? 1), rivalCompetence: diff.rivalCompetence };
  let nextId = state.nextId;
  const rivals: RivalState[] = [];
  const observed: Record<string, number> = { ...state.research.observed };
  const moves: RivalMove[] = [];
  for (let k = 0; k < chosen.length; k++) {
    const archetype = chosen[k] as RivalArchetype;
    const name = rivalName(ri.defs.get(archetype), rivals, rng);
    const id = `rival-${nextId}`;
    nextId += 1;
    const res = foundRival(
      { ...state, rivals },
      { id, name, archetype, tick: state.tick, order: k, entrant, nextId, diff: rivalDiff },
      data,
      balance,
      rng,
    );
    nextId = res.nextId;
    for (const n of res.seeded) observed[n.id] ??= state.tick;
    rivals.push(res.rival);
    moves.push({ tick: state.tick, rivalId: id, kind: 'founded', text: `${name} is in the market.` });
  }
  return {
    ...state,
    nextId,
    rivals,
    research: { ...state.research, observed },
    rivalActivity: { ...state.rivalActivity, moves },
  };
}
