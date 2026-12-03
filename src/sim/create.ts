import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { computeBurn, defaultAssignment, eraValue, generateCandidates } from './economy';
import { initialFinance } from './finance';
import { neutralRunMeta } from './meta/runMeta';
import { deriveResearchCache } from './research';
import { RIVAL_ARCHETYPES, foundRival, rivalIndex, rivalName } from './rivalCore';
import { createRng, seedRngState } from './rng';
import type { Rng } from './rng';
import { SAVE_VERSION } from './save';
import { DIFFICULTY_LEVELS, DISCIPLINES, ROLES } from './types';
import type {
  Balance,
  CompanyState,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  Discipline,
  Employee,
  EventsState,
  GameData,
  GameState,
  MarketState,
  ResearchState,
  RivalArchetype,
  RivalMove,
  RivalState,
  Role,
  RpSource,
  VictoryState,
  WorldState,
} from './types';

export interface NewGameOptions {
  seed: number;
  difficulty: Difficulty;
  scenarioId?: string;
  /** Founder's role (default `balance.economy.founder.role`). */
  founderRole?: Role;
  founderName?: string;
}

const DEFAULT_FOUNDER_NAME = 'You (founder)';

function perDiscipline<T>(make: (d: Discipline) => T): Record<Discipline, T> {
  const out = {} as Record<Discipline, T>;
  for (const d of DISCIPLINES) out[d] = make(d);
  return out;
}

/** Creates a fresh run. Throws on invalid options (bad seed, unknown difficulty, scenario or role). */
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
  const B = balance.economy;
  const founderRole = opts.founderRole ?? B.founder.role;
  if (!(ROLES as readonly string[]).includes(founderRole)) throw new Error(`Unknown founder role "${founderRole}"`);
  let startTick = 0;
  if (opts.scenarioId !== undefined) {
    const scenario = data.scenarios.find((s) => s.id === opts.scenarioId);
    if (!scenario) throw new Error(`Unknown scenario "${opts.scenarioId}"`);
    startTick = scenario.startTick;
  }
  const diff = difficulty[opts.difficulty];
  const era = balance.world.startEra;
  const rng = createRng(seedRngState(seed));
  const research = initialResearch(data, startTick);

  let nextId = 1;
  const specialty = founderRole === 'engineer' ? B.founder.specialty : null;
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
  const reputation = { ...B.startReputation };
  const gen = generateCandidates(
    eraValue(B.poolSize, era),
    {
      era,
      tick: startTick,
      unitSize,
      repAvg: (reputation.consumer + reputation.enterprise + reputation.investor) / 3,
      mods: research.modifiers,
      diff,
      nextId,
      names: data.names,
    },
    B,
    rng,
  );
  nextId = gen.nextId;

  const company: CompanyState = {
    name: data.meta.defaultCompanyName,
    cash: Math.round(B.startCash * diff.startingCashMult),
    negativeCashWeeks: 0,
    staff: [founder],
    candidates: gen.candidates,
    nextCandidateRefreshTick: startTick + eraValue(B.refreshWeeks, era),
    officeTier: 0,
    officeMoveWeeksLeft: 0,
    unitSize,
    wageScale: eraValue(B.wageIndex, era) * unitSize,
    reputation,
    techDebt: 0,
    debtPaydownFrac: 0,
    morale: { avg: B.founder.morale, min: B.founder.morale, quitsLast13w: 0 },
    recentQuitTicks: [],
    compute: { owned: 0, building: [], rented: 0, demand: 0, shortfall: 0 },
    data: { amount: 0, liability: 0 },
    rpRate: perDiscipline(() => 0),
    rpBreakdown: perDiscipline(
      (): RpSource => ({ team: 0, passive: 0, modMult: 1, dataMult: 1, computeMult: 1, total: 0 }),
    ),
    dpByProduct: {},
    qpByProduct: {},
    burn: { salaries: 0, rent: 0, compute: 0, other: 0, total: 0 },
    revenueLastWeek: 0,
    cogsLastWeek: 0,
    marketingLastWeek: 0,
    winsLosses: 0,
    functions: { sales: 0, marketing: 0, support: 0, ops: 0 },
    debtCapacity: B.debtCapBase,
    debtRatio: 0,
  };
  company.burn = computeBurn(company, era, B, research.modifiers);

  const base: GameState = {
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
    market: initialMarket(data, era, diff.marketDemandMult),
    rivals: [],
    rivalActivity: { moves: [], lastEra: era },
    finance: initialFinance(
      { cash: company.cash, investorRep: company.reputation.investor, era, macroValuation: 1, techs: research.purchasedCount },
      balance,
    ),
    events: initialEvents(startTick, balance),
    world: initialWorld(era, startTick, diff.marketDemandMult, balance),
    victory: initialVictory(),
    meta: neutralRunMeta(startTick, company.cash, balance),
    history: { cash: [], revenue: [] },
    log: [{ tick: startTick, kind: 'info', text: `${data.meta.defaultCompanyName} opens its garage door.` }],
  };
  const withRivals = setupRivals(base, data, balance, diff, rng);
  return { ...withRivals, rng: rng.getState() };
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
    // −1: the world step recounts discoveries on its first tick.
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

/** No progress toward any victory yet. */
export function initialVictory(): VictoryState {
  return {
    marketCapWeeks: 0,
    dominanceWeeks: 0,
    dominated: [],
    legacyWeeks: 0,
    thirdPartyEma: 0,
    hostedFracEma: 0,
    progress: { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 },
    stats: { peakValuation: 0, peakAnnualRevenue: 0, segmentWeeksLed: 0, peakLegacyShare: 0, peakDominated: 0, moonshotsCompleted: 0 },
    score: null,
  };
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
    capacity: { ops: { cap: 0, load: 0, fill: 1 }, sales: { cap: 0, load: 0, fill: 1 }, support: { cap: 0, load: 0, fill: 1 } },
    hostedRevenue: {},
    hostedTotal: 0,
    revenueAll: 0,
  };
}

/** Research state at the start of a run: `starting` nodes owned (not counted as purchases), effects folded. */
function initialResearch(data: GameData, startTick: number): ResearchState {
  const owned: Record<string, number> = {};
  for (const node of data.techTree) if (node.starting) owned[node.id] = startTick;
  const { modifiers, unlocked } = deriveResearchCache(owned, data);
  return {
    owned,
    purchasedCount: 0,
    banks: perDiscipline(() => 0),
    queue: [],
    active: [],
    progress: {},
    doctrines: {},
    locked: {},
    moonshots: {},
    observed: {},
    modifiers,
    unlocked,
    computeDemand: 0,
    lastBreakthrough: null,
    victoryMoonshot: null,
  };
}

/**
 * The starting rivals (rivals.md §2 setup): `diff.rivalCount` of them; ≥ 5 → one per archetype plus extras
 * by extraArchetypeWeights; fewer → the Incumbent plus a random draw of the others. Founded in archetype
 * order (so hosted products find a platform). Their head-start nodes are written to research.observed.
 */
function setupRivals(
  state: GameState,
  data: GameData,
  balance: DeepReadonly<Balance>,
  diff: Readonly<DifficultyMods>,
  rng: Rng,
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
    const head: RivalArchetype[] = kinds.includes('incumbent') ? ['incumbent'] : [];
    const rest = rng.shuffle(kinds.filter((a) => a !== 'incumbent')).slice(0, count - head.length);
    chosen = [...head, ...rest].sort((x, y) => RIVAL_ARCHETYPES.indexOf(x) - RIVAL_ARCHETYPES.indexOf(y));
  }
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
      { id, name, archetype, tick: state.tick, order: k, entrant: false, nextId, diff },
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
