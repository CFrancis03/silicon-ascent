import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { seedRngState } from './rng';
import { SAVE_VERSION } from './save';
import { DIFFICULTY_LEVELS } from './types';
import type { Balance, DeepReadonly, Difficulty, DifficultyMods, GameData, GameState } from './types';

export interface NewGameOptions {
  seed: number;
  difficulty: Difficulty;
  scenarioId?: string;
}

/** Creates a fresh run. Throws on invalid options (bad seed, unknown difficulty or scenario). */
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
  let startTick = 0;
  if (opts.scenarioId !== undefined) {
    const scenario = data.scenarios.find((s) => s.id === opts.scenarioId);
    if (!scenario) throw new Error(`Unknown scenario "${opts.scenarioId}"`);
    startTick = scenario.startTick;
  }
  const diff = difficulty[opts.difficulty];
  const co = balance.company;

  return {
    version: SAVE_VERSION,
    seed,
    rng: seedRngState(seed),
    tick: startTick,
    difficulty: opts.difficulty,
    status: 'running',
    outcome: null,
    nextId: 1,
    company: {
      name: data.meta.defaultCompanyName,
      cash: Math.round(co.startingCash * diff.startingCashMult),
      staff: [],
      candidates: [],
      office: co.startingOfficeId,
      reputation: { ...co.startingReputation },
      techDebt: 0,
      morale: co.startingMorale,
      compute: 0,
      data: 0,
    },
    research: {
      owned: [],
      active: [],
      rp: { hardware: 0, software: 0, networking: 0, dataAi: 0, design: 0 },
      doctrines: { chosen: [], locked: [] },
    },
    products: [],
    market: { segments: {} },
    rivals: [],
    finance: { founderEquity: balance.finance.startingFounderEquity, boardPressure: 0, zeroCashWeeks: 0 },
    events: { pending: null, cooldowns: {}, fired: [] },
    world: { era: balance.world.startEra, techProgress: 0, macro: { phase: 'normal', noise: 0 } },
    history: { cash: [] },
    log: [{ tick: startTick, kind: 'info', text: `${data.meta.defaultCompanyName} opens its garage door.` }],
  };
}
