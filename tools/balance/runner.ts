// Plays one headless game: createGame → loop { actions = bot.act(state) ; dispatch each via applyAction ;
// step one week } until the game ends. Pure function of the job (plus wall time), so results don't depend on
// which worker ran it.
import { performance } from 'node:perf_hooks';
import { BALANCE } from '../../src/data/balance';
import { gameData } from '../../src/data';
import { PLAYER_ID, VICTORY_PATHS, annualRevenue, applyAction, bankruptcyCauses, createGame, formatMoney, createRng, isLiveStage, isUserStock, legacyBars, makeContext, seedRngState, step, victoryBars } from '../../src/sim';
import type { Action, Balance, GameData, GameState } from '../../src/sim';
import { botById } from './bots/registry';
import type { BotDef } from './bots/types';
import { deriveSeed } from './seeds';
import { MATERIAL_SHARE } from './types';
import type { RunDominance, RunEraGoals, RunJob, RunLabs, RunRecord } from './types';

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

const FULFILLMENT_ROLES: ReadonlySet<string> = new Set(['ops', 'sales', 'support', 'marketing']);
const FINANCING_ACTIONS: ReadonlySet<string> = new Set(['acceptTermSheet', 'takeLoan', 'ipo']);
const WEEKS_PER_YEAR = 52;
/** M28 chunk D (held-fixes.md item 16): a hosted product below this fill … */
export const LOW_HOSTED_FILL = 0.5;
/** … within this many weeks of the run's end flags the run (`lowHostedFillLate`). */
export const LOW_HOSTED_FILL_WEEKS = 26;

/** Category ids whose products draw compute when sold on a user-stock model (computePerKUser > 0). */
const HOSTED_CATEGORIES: ReadonlySet<string> = new Set(gameData.categories.filter((c) => c.computePerKUser > 0).map((c) => c.id));

/** True when a live player product is hosted (user stock in a compute category) and served below LOW_HOSTED_FILL. */
export function hasLowHostedFill(state: GameState): boolean {
  for (const p of state.products) {
    if (!isLiveStage(p.stage) || !isUserStock(p.businessModel) || !HOSTED_CATEGORIES.has(p.categoryId)) continue;
    if (p.last.fill < LOW_HOSTED_FILL) return true;
  }
  return false;
}

/**
 * The highest value held for `hold` consecutive weeks (M27 §2 `marketCapHeld13`): the max over every window of
 * `hold` consecutive eligible weeks of the window's lowest value. `push(null)` marks an ineligible week (private,
 * or before the era), which breaks the run. `value` is null until some window completes.
 */
export class HeldMax {
  private readonly window: number[] = [];
  value: number | null = null;
  constructor(private readonly hold: number) {}

  push(v: number | null): void {
    if (v === null) {
      this.window.length = 0;
      return;
    }
    this.window.push(v);
    if (this.window.length > this.hold) this.window.shift();
    if (this.window.length < this.hold) return;
    let low = Number.POSITIVE_INFINITY;
    for (const x of this.window) if (x < low) low = x;
    if (this.value === null || low > this.value) this.value = low;
  }
}

/** BALANCE with victory.milestones.shadow on (pass 0: milestones tracked, never claimed). */
export const SHADOW_BALANCE: Balance = { ...BALANCE, victory: { ...BALANCE.victory, milestones: { ...BALANCE.victory.milestones, shadow: true } } };

/**
 * Era milestones of a run (M27 §1.1 pass 0): per path, the metric at the last week of each milestone era and the
 * best value held for holdWeeks weeks in a row within it (each era starts a fresh window, as the sim's counters do).
 */
export class EraGoalsObserver {
  private lastEra: number | null = null;
  private lastMetric: Record<string, number> | null = null;
  private readonly held = new Map<string, HeldMax>();
  readonly endOfEra: Record<string, Record<string, number>> = {};
  constructor(
    private readonly fromEra: number,
    private readonly toEra: number,
    private readonly holdWeeks: number,
  ) {}

  observe(state: GameState): void {
    const era = state.world.era;
    const ms = state.victory.milestones;
    if (this.lastEra !== null && era !== this.lastEra && this.lastMetric && this.inRange(this.lastEra)) {
      for (const p of VICTORY_PATHS) (this.endOfEra[p] ??= {})[String(this.lastEra)] = this.lastMetric[p] ?? 0;
    }
    if (this.inRange(era)) {
      for (const p of VICTORY_PATHS) {
        const key = `${p}|${String(era)}`;
        let h = this.held.get(key);
        if (!h) this.held.set(key, (h = new HeldMax(this.holdWeeks)));
        h.push(ms.metric[p]);
      }
    }
    this.lastEra = era;
    this.lastMetric = { ...ms.metric };
  }

  result(state: GameState): RunEraGoals {
    const held: Record<string, Record<string, number>> = {};
    for (const [key, h] of this.held) {
      if (h.value === null) continue;
      const [p, era] = key.split('|') as [string, string];
      (held[p] ??= {})[era] = h.value;
    }
    const ms = state.victory.milestones;
    const status: Record<string, string[]> = {};
    for (const p of VICTORY_PATHS) status[p] = [...ms.status[p]];
    return { endOfEra: this.endOfEra, held, status, bank: { ...ms.bank } };
  }

  private inRange(era: number): boolean {
    return era >= this.fromEra && era <= this.toEra;
  }
}

class RunObserver {
  peakValuation: number | null = null;
  peakFulfillmentStaff = 0;
  maxLiveProducts = 0;
  financingInflow = 0;
  operatingProfitCum = 0;
  loansTaken = 0;
  termSheetRequests = 0;
  hires = 0;
  fires = 0;
  /** `${productId}|${year}` → accepted price changes. */
  private readonly priceChanges = new Map<string, number>();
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
  /** Highest victory progress (0..1) seen per path, and the legacy EMAs. */
  peakProgress: Record<string, number> = {};
  peakThirdParty = 0;
  peakHostedFrac = 0;
  /** Highest ecosystem size seen: third-party revenue on the player's platforms, $ per year (EMA × weeks/year). */
  peakEcosystem = 0;
  /** Weeks (at or after legacy.minEra) each Legacy condition held: share, third party, hosted fraction, ecosystem, all. */
  legacyWeeks = { share: 0, thirdParty: 0, hosted: 0, ecosystem: 0, device: 0, all: 0 };
  legacy: { minEra: number; minHostedFrac: number; minEcosystem: number } | null = null;
  balance: Parameters<typeof legacyBars>[1] | null = null;
  diff: Parameters<typeof legacyBars>[2] | null = null;
  weeksPerYear = 52;
  /** Market Cap window (victory.marketCap): min era and the held-value tracker; null until the balance is known. */
  marketCap: { minEra: number; held: HeldMax } | null = null;
  /** Era milestones (M27 §1.1 pass 0); null until the balance is known. */
  eraGoals: EraGoalsObserver | null = null;
  /** Events that became pending (counted once per `eventId@firedTick`). */
  eventsTotal = 0;
  eventsById: Record<string, number> = {};
  /** M35: contract research spend and revenue summed over the weeks in era ≥ minEra (4+) and in eras 5–6. */
  labs: RunLabs = { spend4: 0, revenue4: 0, spend56: 0, revenue56: 0 };
  /** M35 pass 0: the Dominance margin x (5th-best qualifying share ÷ bar) each era-6 week, and the bar runs. */
  private readonly domX6: number[] = [];
  private domRun = 0;
  private domLongest = 0;
  /** Last week a live hosted product was served below LOW_HOSTED_FILL (null if never). */
  lastLowHostedFillTick: number | null = null;
  private lastPendingKey: string | null = null;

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
    this.eraGoals?.observe(state);
    const MC = this.marketCap;
    if (MC) MC.held.push(valuation !== null && state.finance.public !== null && state.world.era >= MC.minEra ? valuation : null);
    let fulfillment = 0;
    for (const e of co.staff) if (FULFILLMENT_ROLES.has(e.role)) fulfillment += 1;
    if (fulfillment > this.peakFulfillmentStaff) this.peakFulfillmentStaff = fulfillment;
    let live = 0;
    for (const p of state.products) if (p.stage !== 'retired' && p.stage !== 'development') live += 1;
    if (live > this.maxLiveProducts) this.maxLiveProducts = live;
    if (hasLowHostedFill(state)) this.lastLowHostedFillTick = tick;
    this.operatingProfitCum += rev - co.cogsLastWeek - co.marketingLastWeek - co.burn.total;
    const pe = state.events.pending;
    if (pe !== null) {
      const key = `${pe.eventId}@${pe.firedTick}`;
      if (key !== this.lastPendingKey) {
        this.lastPendingKey = key;
        this.eventsTotal += 1;
        this.eventsById[pe.eventId] = (this.eventsById[pe.eventId] ?? 0) + 1;
      }
    }
    const era = state.world.era;
    if (this.balance && era >= this.balance.research.contract.minEra) {
      const spend = co.contractResearch.spend;
      this.labs.spend4 += spend;
      this.labs.revenue4 += rev;
      if (era >= 5) {
        this.labs.spend56 += spend;
        this.labs.revenue56 += rev;
      }
    }
    if (this.balance && era >= this.balance.victory.dominance.minEra) this.observeDominance(state, this.balance);
    const v = state.victory;
    for (const [path, x] of Object.entries(v.progress)) if (x > (this.peakProgress[path] ?? 0)) this.peakProgress[path] = x;
    if (v.thirdPartyEma > this.peakThirdParty) this.peakThirdParty = v.thirdPartyEma;
    if (v.hostedFracEma > this.peakHostedFrac) this.peakHostedFrac = v.hostedFracEma;
    const eco = (v.ecosystemEma ?? 0) * this.weeksPerYear;
    if (eco > this.peakEcosystem) this.peakEcosystem = eco;
    const L = this.legacy;
    if (L && state.world.era >= L.minEra) {
      const bars = this.balance ? legacyBars(state, this.balance, this.diff ?? undefined) : { share: 1, minThirdParty: 1, deviceShare: 1, minEcosystem: L.minEcosystem };
      const a = (state.market.legacyShare.player ?? 0) >= bars.share;
      const b = v.thirdPartyEma >= bars.minThirdParty;
      const c = v.hostedFracEma >= L.minHostedFrac;
      const d = eco >= bars.minEcosystem;
      const e = v.deviceShareEma >= bars.deviceShare;
      if (a) this.legacyWeeks.share += 1;
      if (b) this.legacyWeeks.thirdParty += 1;
      if (c) this.legacyWeeks.hosted += 1;
      if (d) this.legacyWeeks.ecosystem += 1;
      if (e) this.legacyWeeks.device += 1;
      if (a && b && c && d && e) this.legacyWeeks.all += 1;
    }
  }

  /** M35 pass 0: the week's Dominance margin x, as victoryMetrics computes it (without the rest of the metrics). */
  private observeDominance(state: GameState, balance: NonNullable<RunObserver['balance']>): void {
    const D = balance.victory.dominance;
    let world = 0;
    for (const id in state.market.segments) world += state.market.segments[id]?.size ?? 0;
    const shares: number[] = [];
    for (const id in state.market.segments) {
      if ((state.market.segments[id]?.size ?? 0) < D.minSegmentFrac * world) continue;
      shares.push(state.market.segmentShares[id]?.[PLAYER_ID] ?? 0);
    }
    shares.sort((a, b) => b - a);
    const bar = victoryBars(state, balance, this.diff ?? undefined).dominanceShare;
    const x = bar > 0 && D.segments > 0 ? (shares[D.segments - 1] ?? 0) / bar : 0;
    this.domRun = x >= 1 ? this.domRun + 1 : 0;
    if (this.domRun > this.domLongest) this.domLongest = this.domRun;
    if (state.world.era >= 6) this.domX6.push(x);
  }

  dominance(): RunDominance {
    return { era6MedianX: median(this.domX6), longestAtBar: this.domLongest };
  }

  /** Called for every accepted action with the state before and after it. */
  action(action: Action, before: GameState, after: GameState): void {
    switch (action.type) {
      case 'hire':
        this.hires += 1;
        break;
      case 'fire':
        this.fires += 1;
        break;
      case 'takeLoan':
        this.loansTaken += 1;
        break;
      case 'requestTermSheet':
        this.termSheetRequests += 1;
        break;
      case 'setPrice': {
        const key = `${action.productId}|${Math.floor(before.tick / WEEKS_PER_YEAR)}`;
        this.priceChanges.set(key, (this.priceChanges.get(key) ?? 0) + 1);
        break;
      }
      default:
        break;
    }
    if (FINANCING_ACTIONS.has(action.type)) this.financingInflow += Math.max(0, after.company.cash - before.company.cash);
  }

  priceChangesMaxPerYear(): number {
    let m = 0;
    for (const v of this.priceChanges.values()) if (v > m) m = v;
    return m;
  }
}

/** Plays one job to the end. `lookup` resolves the bot id (tests inject fakes). */
export function playGame(job: RunJob, lookup: (id: string) => BotDef | null = botById): RunRecord {
  const t0 = performance.now();
  const def = lookup(job.botId);
  if (!def) throw new Error(`Unknown bot "${job.botId}"`);
  const seed = job.gameSeed ?? deriveSeed(job.baseSeed, job.botId, job.runIndex, 'game');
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
  let techData: GameData | null = null;
  const bot = def.create(job.noLabs === true ? { noLabs: true } : {});
  try {
    const balance = job.shadowMilestones === true ? SHADOW_BALANCE : BALANCE;
    const start = {
      ...(job.scenarioId !== undefined ? { scenarioId: job.scenarioId } : {}),
      ...(job.weekly !== undefined ? { weekly: job.weekly } : {}),
      ...(job.weeklyMutatorIds !== undefined ? { weeklyMutatorIds: job.weeklyMutatorIds } : {}),
    };
    state = createGame({ seed, difficulty: job.difficulty, ...start }, gameData, balance);
    // progression.md §8: the harness always plays with neutral meta bonuses (M6 results stay comparable).
    if (state.meta.bonuses.impact.total !== 0) throw new Error('balance harness: meta bonuses must be neutral');
    observer = new RunObserver(state);
    const ctx = makeContext(state, gameData, balance);
    const MSB = balance.victory.milestones;
    observer.eraGoals = new EraGoalsObserver(MSB.fromEra, MSB.toEra, MSB.holdWeeks);
    techData = ctx.data;
    observer.legacy = ctx.balance.victory.legacy;
    observer.balance = ctx.balance;
    observer.diff = ctx.diff;
    observer.weeksPerYear = ctx.balance.time.weeksPerYear;
    observer.marketCap = { minEra: ctx.balance.victory.marketCap.minEra, held: new HeldMax(ctx.balance.victory.marketCap.holdWeeks) };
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
          observer.action(action, state, r.state);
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
      ...summarize(last, observer, bot.tags?.() ?? {}, outcome === 'won', techData),
      events: { total: observer?.eventsTotal ?? 0, byId: sortedCounts(observer?.eventsById ?? {}) },
      actions: { dispatched, rejected, rejectedByType },
      bankruptcyCause: outcome === 'lost' && reason === 'bankruptcy' && last !== null ? (bankruptcyCauses(last, formatMoney).causes[0]?.cause ?? 'unknown') : null,
      ...sprintOfRecord(last),
      wallMs: performance.now() - t0,
    };
  }
}

/** M39 G: `{ sprint }` for a finished weekly sprint (score, calm founder wealth, target, start era), else {}. */
function sprintOfRecord(last: GameState | null): Pick<RunRecord, 'sprint'> {
  const sp = last?.victory.score?.sprint;
  if (!last || last.status === 'running' || !sp) return {};
  const startEra = gameData.scenarios.find((x) => x.id === last.meta.scenarioId)?.era ?? 1;
  return { sprint: { score: last.victory.score?.total ?? 0, wealth: sp.wealth, target: sp.target, startEra } };
}

/** Same counts with keys sorted (stable JSON / fingerprint). */
function sortedCounts(rec: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of Object.keys(rec).sort()) out[k] = rec[k] as number;
  return out;
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const a = [...xs].sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 === 1 ? (a[mid] as number) : ((a[mid - 1] as number) + (a[mid] as number)) / 2;
}

/** Rival live products on the player's live platforms (victory.md Legacy ecosystem): count, material count, top share. */
export function thirdPartyOnPlayer(state: GameState): { products: number; material: number; topShare: number; owners: number } {
  const hosts = new Set(state.products.filter((p) => isLiveStage(p.stage)).map((p) => p.id));
  const revs: number[] = [];
  const owners = new Set<string>();
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) {
      if (p.status !== 'live' || p.platformId === null || !hosts.has(p.platformId)) continue;
      revs.push(Math.max(0, p.last.revenue));
      owners.add(r.id);
    }
  }
  const total = revs.reduce((a, b) => a + b, 0);
  const top = revs.reduce((a, b) => Math.max(a, b), 0);
  return {
    products: revs.length,
    material: total > 0 ? revs.filter((x) => x >= MATERIAL_SHARE * total).length : 0,
    topShare: total > 0 ? top / total : 0,
    owners: owners.size,
  };
}

function startingNodeCount(state: GameState, data: GameData | null): number {
  if (!data) return 0;
  let n = 0;
  for (const node of data.techTree) if (node.starting && state.research.owned[node.id] !== undefined) n += 1;
  return n;
}

function summarize(
  state: GameState | null,
  obs: RunObserver | null,
  tags: Record<string, string>,
  won: boolean,
  techData: GameData | null,
): Omit<RunRecord, 'bot' | 'run' | 'seed' | 'botSeed' | 'difficulty' | 'outcome' | 'reason' | 'endTick' | 'events' | 'actions' | 'wallMs'> {
  const launched = state ? state.products.filter((p) => p.launchedTick !== null) : [];
  const lives = state ? launched.map((p) => (p.retiredTick ?? state.tick) - (p.launchedTick ?? state.tick)) : [];
  const owned = state ? Object.keys(state.research.owned).length : 0;
  const purchased = state?.research.purchasedCount ?? 0;
  const starting = state ? startingNodeCount(state, techData) : 0;
  const ann = state ? annualRevenue(state) : 0;
  const val = state ? optionalNumber(state.finance, 'valuation') : null;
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
    purchasedCount: purchased,
    acquiredNodes: Math.max(0, owned - starting - purchased),
    peakFulfillmentStaff: obs?.peakFulfillmentStaff ?? 0,
    productsLaunched: launched.length,
    maxLiveProducts: obs?.maxLiveProducts ?? 0,
    medianProductLifeWeeks: median(lives),
    financingInflow: obs?.financingInflow ?? 0,
    operatingProfitCum: obs?.operatingProfitCum ?? 0,
    loansTaken: obs?.loansTaken ?? 0,
    termSheetRequests: obs?.termSheetRequests ?? 0,
    priceChangesMaxPerYear: obs?.priceChangesMaxPerYear() ?? 0,
    hires: obs?.hires ?? 0,
    fires: obs?.fires ?? 0,
    valuationToRevenueAtWin: won && val !== null && ann > 0 ? val / ann : null,
    marketCapHeld13: obs?.marketCap?.held.value ?? null,
    lowHostedFillLate:
      state !== null && obs !== null && obs.lastLowHostedFillTick !== null ? state.tick - obs.lastLowHostedFillTick <= LOW_HOSTED_FILL_WEEKS : false,
    eraGoals: state && obs?.eraGoals ? obs.eraGoals.result(state) : null,
    labs: obs ? { ...obs.labs } : null,
    dominance: obs ? obs.dominance() : null,
    victory: state
      ? {
          peakValuation: state.victory.stats.peakValuation,
          peakDominated: state.victory.stats.peakDominated,
          peakLegacyShare: state.victory.stats.peakLegacyShare,
          moonshotsCompleted: state.victory.stats.moonshotsCompleted,
          ipoTick: state.finance.public?.ipoTick ?? null,
          founderEquity: state.finance.founderEquity,
          peakProgress: obs?.peakProgress ?? {},
          peakThirdParty: obs?.peakThirdParty ?? 0,
          peakHostedFrac: obs?.peakHostedFrac ?? 0,
          peakEcosystem: obs?.peakEcosystem ?? 0,
          legacyWeeks: obs?.legacyWeeks ?? { share: 0, thirdParty: 0, hosted: 0, ecosystem: 0, device: 0, all: 0 },
          thirdPartyAtWin: state.outcome?.kind === 'victory' && state.outcome.path === 'legacy' ? thirdPartyOnPlayer(state) : null,
        }
      : null,
  };
}
