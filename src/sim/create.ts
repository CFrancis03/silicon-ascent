import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { computeBurn, defaultAssignment, eraValue, generateCandidates } from './economy';
import { deriveResearchCache } from './research';
import { createRng, seedRngState } from './rng';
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
  GameData,
  GameState,
  MarketState,
  ResearchState,
  Role,
  RpSource,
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

  return {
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
    finance: { founderEquity: balance.finance.startingFounderEquity, boardPressure: 0 },
    events: { pending: null, cooldowns: {}, fired: [] },
    world: { era, eraProgress: 0, macroDemand: diff.marketDemandMult, techProgress: 0, macro: { phase: 'normal', noise: 0 } },
    history: { cash: [], revenue: [] },
    log: [{ tick: startTick, kind: 'info', text: `${data.meta.defaultCompanyName} opens its garage door.` }],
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
