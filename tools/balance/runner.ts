// Plays one headless game: createGame → loop { actions = bot.act(state) ; dispatch each via applyAction ;
// step one week } until the game ends. Pure function of the job (plus wall time), so results don't depend on
// which worker ran it.
import { performance } from 'node:perf_hooks';
import { applyAction, createGame, createRng, makeContext, seedRngState, step } from '../../src/sim';
import type { GameState } from '../../src/sim';
import { botById } from './bots/registry';
import type { BotDef } from './bots/types';
import { deriveSeed } from './seeds';
import type { RunJob, RunRecord } from './types';

const MILLION = 1_000_000;
const QUARTER_WEEKS = 13;
const QUARTERS_PER_YEAR = 4;

/**
 * Optional numeric field on a state slice that a future system adds (e.g. `finance.valuation`), read without
 * depending on its type yet. Replace with a selector once the system exposes one.
 */
function optionalNumber(slice: unknown, key: string): number | null {
  if (typeof slice !== 'object' || slice === null) return null;
  const v = (slice as Record<string, unknown>)[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

class RunObserver {
  peakValuation: number | null = null;
  peakAnnualRevenue = 0;
  cumulativeRevenue = 0;
  peakCash: number;
  peakStaff: number;
  firstHire: number | null = null;
  firstProduct: number | null = null;
  firstMillionRevenue: number | null = null;
  era: Record<string, number> = {};
  private readonly recent: number[] = [];
  private recentSum = 0;

  constructor(state: GameState) {
    this.peakCash = state.company.cash;
    this.peakStaff = state.company.staff.length;
    this.era[String(state.world.era)] = state.tick;
  }

  /** Called after each simulated week; `tick` is the week just simulated. */
  observe(state: GameState, tick: number): void {
    const co = state.company;
    const rev = co.revenueLastWeek;
    this.cumulativeRevenue += rev;
    this.recent.push(rev);
    this.recentSum += rev;
    if (this.recent.length > QUARTER_WEEKS) this.recentSum -= this.recent.shift() ?? 0;
    this.peakAnnualRevenue = Math.max(this.peakAnnualRevenue, this.recentSum * QUARTERS_PER_YEAR);
    if (co.cash > this.peakCash) this.peakCash = co.cash;
    if (co.staff.length > this.peakStaff) this.peakStaff = co.staff.length;
    if (this.firstHire === null && co.staff.some((e) => !e.isFounder)) this.firstHire = tick;
    if (this.firstProduct === null && state.products.some((p) => p.stage !== 'development')) this.firstProduct = tick;
    if (this.firstMillionRevenue === null && this.cumulativeRevenue >= MILLION) this.firstMillionRevenue = tick;
    const eraKey = String(state.world.era);
    if (this.era[eraKey] === undefined) this.era[eraKey] = tick;
    const valuation = optionalNumber(state.finance, 'valuation');
    if (valuation !== null && (this.peakValuation === null || valuation > this.peakValuation)) this.peakValuation = valuation;
  }
}

/** Plays one job to the end. `lookup` resolves the bot id (tests inject fakes). */
export function playGame(job: RunJob, lookup: (id: string) => BotDef | null = botById): RunRecord {
  const t0 = performance.now();
  const def = lookup(job.botId);
  if (!def) throw new Error(`Unknown bot "${job.botId}"`);
  const seed = deriveSeed(job.baseSeed, job.botId, job.runIndex, 'game');
  const botSeed = deriveSeed(job.baseSeed, job.botId, job.runIndex, 'bot');
  const base = {
    bot: job.botId,
    run: job.runIndex,
    seed,
    botSeed,
    difficulty: job.difficulty,
  };
  const rejectedByType: Record<string, number> = {};
  let dispatched = 0;
  let rejected = 0;
  let state: GameState | null = null;
  let observer: RunObserver | null = null;
  const bot = def.create();
  try {
    state = createGame({ seed, difficulty: job.difficulty });
    observer = new RunObserver(state);
    const ctx = makeContext(state);
    const botRng = createRng(seedRngState(botSeed));
    const limit = job.maxTicks === null ? Number.POSITIVE_INFINITY : state.tick + job.maxTicks;
    while (state.status === 'running' && state.tick < limit) {
      const actions = bot.act(state, ctx, botRng);
      for (const action of actions) {
        dispatched += 1;
        const r = applyAction(state, action, ctx);
        if (r.error !== null) {
          rejected += 1;
          rejectedByType[action.type] = (rejectedByType[action.type] ?? 0) + 1;
        } else {
          state = r.state;
        }
        if (state.status !== 'running') break;
      }
      const tick = state.tick;
      const next = step(state, [], ctx);
      if (next.tick === tick && next.status === 'running') throw new Error(`step() did not advance tick ${tick}`);
      state = next;
      observer.observe(state, tick);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return finish('error', message, state?.tick ?? 0, state);
  }
  const final: GameState = state;
  const o = final.outcome;
  if (final.status === 'running' || o === null) return finish('unfinished', 'maxTicks', final.tick, final);
  return finish(final.status, o.kind === 'victory' ? o.path : o.reason, o.tick, final);

  /** Builds the record with a fixed key order (readable JSON, stable fingerprint). */
  function finish(outcome: RunRecord['outcome'], reason: string, endTick: number, last: GameState | null): RunRecord {
    return {
      ...base,
      outcome,
      reason,
      endTick,
      ...summarize(last, observer, bot.tags?.() ?? {}),
      actions: { dispatched, rejected, rejectedByType },
      wallMs: performance.now() - t0,
    };
  }
}

function summarize(
  state: GameState | null,
  obs: RunObserver | null,
  tags: Record<string, string>,
): Omit<RunRecord, 'bot' | 'run' | 'seed' | 'botSeed' | 'difficulty' | 'outcome' | 'reason' | 'endTick' | 'actions' | 'wallMs'> {
  return {
    doctrines: state ? Object.values(state.research.doctrines).sort() : [],
    tags,
    peakValuation: obs?.peakValuation ?? null,
    peakAnnualRevenue: obs?.peakAnnualRevenue ?? 0,
    cumulativeRevenue: obs?.cumulativeRevenue ?? 0,
    peakCash: obs?.peakCash ?? 0,
    finalCash: state?.company.cash ?? 0,
    peakStaff: obs?.peakStaff ?? 0,
    milestones: {
      firstHire: obs?.firstHire ?? null,
      firstProduct: obs?.firstProduct ?? null,
      firstMillionRevenue: obs?.firstMillionRevenue ?? null,
      era: obs?.era ?? {},
    },
  };
}
