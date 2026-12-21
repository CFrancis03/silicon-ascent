// Product & market selectors (docs/specs/market.md; docs/specs/bot-api.md "Products/market (M3)"):
// design options, design previews, product list/detail, segment overview, capacity utilization and
// revenue breakdown. Pure reads. Every selector takes an optional context `{ data, balance, diff }`
// (a TickContext works) so harness overrides reach bots and UI alike; the default is the real content,
// BALANCE and the run's DIFFICULTY row.
import { runDifficulty } from './easeIn';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { burnoutMult, computeShortfallFrac, eraValue, moraleMult, seatWeight, skillCurve } from './economy';
import {
  awarenessDrivers,
  buildMarketView,
  computeSegmentViews,
  featureScore,
  hostFeeRate,
  ownerServes,
  poolBreakdown,
  segmentParams,
} from './market';
import type { AwarenessDrivers, MarketEntry, MarketView, SegmentView, UtilityParts } from './market';
import { channelRoom, computeOkOf } from './demandEstimate';
import { frontierBest, frontierComponents, frontierEraProgress, frontierFracOf, frontierOf, frontierTable } from './frontier';
import { marketingOutlook } from './marketingExplain';
import type { MarketingPreview } from './marketingExplain';
import { mod, modOf } from './modifiers';
import {
  PLAYER_ID,
  categoryInEra,
  channelLoadFactor,
  channelOf,
  componentsOf,
  contentIndex,
  designCoverage,
  designError,
  devRequiredFor,
  devWork,
  effectivePrice,
  eraAt,
  eraFraction,
  featureDims,
  hostCandidates,
  isLiveStage,
  launchQuality,
  obsFactor,
  revenuePerUserWeek,
  unitCostOf,
} from './products';
import { BUSINESS_MODELS, CHANNELS, FEATURE_DIMS } from './types';
import type {
  BusinessModel,
  Channel,
  ChannelCapacity,
  Component,
  DevMode,
  Employee,
  FeatureDim,
  GameData,
  GameState,
  ProductCategory,
  ProductDesign,
  ProductStage,
  ProductState,
  TickContext,
} from './types';

/** What product/market selectors read besides the state (a TickContext qualifies). */
export type SelectorCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/**
 * M39 B1: frontier.frac × F_front for the pool (segment, category), the floor of its feature reference
 * F_ref = max(best F in the pool, this); 0 with the frontier off.
 */
export function stateOfTheArt(state: GameState, segmentId: string, categoryId: string, ctx?: SelectorCtx): number {
  const c = ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
  const frac = frontierFracOf(state, c.balance);
  if (frac <= 0) return 0;
  const K = c.balance.market;
  const table = frontierTable(state, c.data, c.balance, (seg, era, prog) => segmentParams(seg, era, prog, K));
  return frac * frontierOf(table, segmentId, categoryId);
}

function ctxOf(state: GameState, ctx?: SelectorCtx): SelectorCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

/** Owner display name ('player' → company name, rival id → rival name). */
function ownerName(state: GameState, ownerId: string): string {
  if (ownerId === PLAYER_ID) return state.company.name;
  return state.rivals.find((r) => r.id === ownerId)?.name ?? ownerId;
}

function productName(state: GameState, id: string): string {
  const p = state.products.find((x) => x.id === id);
  if (p) return p.name;
  for (const r of state.rivals) {
    const rp = r.products.find((x) => x.id === id);
    if (rp) return `${r.name} ${contentIndex(gameData).categories.get(rp.categoryId)?.name ?? rp.categoryId}`;
  }
  return id;
}

// --- design options -------------------------------------------------------------------------------------

export interface ComponentOption {
  id: string;
  name: string;
  era: number;
  scores: Partial<Record<FeatureDim, number>>;
  /** Obsolescence factor right now (1 = current). */
  obsFactor: number;
  difficulty: number;
  unitCost: number;
}

export interface PlatformOption {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  categoryId: string;
  installedBase: number;
  users: number;
  /** Fee share you would pay on its revenue (0 on your own platform). */
  feeRate: number;
}

export interface CategoryDesignOptions {
  id: string;
  name: string;
  kind: ProductCategory['kind'];
  /** Unlocked and sellable in this era. */
  available: boolean;
  /** Why not (null if available). */
  reason: string | null;
  isPlatform: boolean;
  b2b: boolean;
  /** Reference price this era ($ or $/user-year). */
  refPrice: number;
  /** Slots with the unlocked, category-legal components for each. */
  slots: { id: string; required: boolean; components: ComponentOption[] }[];
  businessModels: { model: BusinessModel; unlocked: boolean }[];
  segments: { id: string; name: string; targetable: boolean; buysCategory: boolean; weeklySpend: number }[];
  /** Hosted categories: live hosts to run on (empty list = none live yet). Null for standalone categories. */
  platforms: PlatformOption[] | null;
}

// Design-option caches (pure; bots ask for design options many times a week). Results are exactly what the
// uncached code computed: the same components in content order, the same segment views.

/** Content components that fit a category's slot, in content order, per game data. */
const SLOT_COMPONENTS = new WeakMap<GameData, Map<string, Map<string, readonly Component[]>>>();
function slotComponents(data: GameData, catId: string, slotId: string): readonly Component[] {
  let byCat = SLOT_COMPONENTS.get(data);
  if (!byCat) SLOT_COMPONENTS.set(data, (byCat = new Map<string, Map<string, readonly Component[]>>()));
  let bySlot = byCat.get(catId);
  if (!bySlot) byCat.set(catId, (bySlot = new Map<string, readonly Component[]>()));
  let list = bySlot.get(slotId);
  if (!list) bySlot.set(slotId, (list = data.components.filter((comp) => comp.slot === slotId && comp.categories.includes(catId))));
  return list;
}

/** The unlocked component ids as a set, for the last unlock list seen (state lists are never edited in place). */
let unlockedListSeen: readonly string[] | null = null;
let unlockedSetSeen: ReadonlySet<string> = new Set();
function unlockedComponentSet(list: readonly string[]): ReadonlySet<string> {
  if (list !== unlockedListSeen) {
    unlockedSetSeen = new Set(list);
    unlockedListSeen = list;
  }
  return unlockedSetSeen;
}

/** computeSegmentViews for the last (world, market segments, data, balance) seen: they are all it reads. */
let segmentViewsKey: readonly unknown[] = [];
let segmentViewsSeen: readonly SegmentView[] = [];
function designSegmentViews(state: GameState, c: SelectorCtx): readonly SegmentView[] {
  const k = segmentViewsKey;
  if (k[0] !== state.world || k[1] !== state.market.segments || k[2] !== c.data || k[3] !== c.balance) {
    segmentViewsSeen = computeSegmentViews(state, c.data, c.balance);
    segmentViewsKey = [state.world, state.market.segments, c.data, c.balance];
  }
  return segmentViewsSeen;
}

/** `segmentList` is `computeSegmentViews(state, …)` (the segments of the market view; nothing else is read). */
function optionsFor(state: GameState, cat: ProductCategory, c: SelectorCtx, segmentList: readonly SegmentView[]): CategoryDesignOptions {
  const K = c.balance.market;
  const unlocked = state.research.unlocked;
  const era = state.world.era;
  const eraF = eraFraction(state.world);
  let reason: string | null = null;
  if (!unlocked.categories.includes(cat.id)) reason = 'Not unlocked yet.';
  else if (!categoryInEra(cat, era)) reason = era < cat.eraFrom ? `Sellable from era ${cat.eraFrom}.` : 'Obsolete in this era.';
  const obs = mod(state, 'obsolescence');
  const unlockedComponents = unlockedComponentSet(unlocked.components);
  const slots = cat.slots.map((slot) => ({
    id: slot.id,
    required: slot.required,
    components: slotComponents(c.data, cat.id, slot.id)
      .filter((comp) => unlockedComponents.has(comp.id))
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        era: comp.era,
        scores: comp.scores,
        obsFactor: obsFactor(comp.era, eraF, obs, K),
        difficulty: comp.difficulty,
        unitCost: unitCostOf([comp], eraF, mod(state, 'unitCost'), K),
      })),
  }));
  const businessModels = BUSINESS_MODELS.filter((m) => m !== 'platformFees' && cat.businessModels.includes(m)).map((model) => ({
    model,
    unlocked: unlocked.businessModels.includes(model),
  }));
  const segments = segmentList.map((seg) => ({
    id: seg.id,
    name: seg.name,
    targetable: !seg.requiresUnlock || unlocked.segments.includes(seg.id),
    buysCategory: (seg.mix[cat.id] ?? 0) > 0,
    weeklySpend: (seg.size * (seg.mix[cat.id] ?? 0)) / c.balance.time.weeksPerYear,
  }));
  const platforms =
    cat.hostCategories.length === 0
      ? null
      : hostCandidates(state, cat).map((h) => ({
          id: h.id,
          name: productName(state, h.id),
          ownerId: h.ownerId,
          ownerName: ownerName(state, h.ownerId),
          categoryId: h.categoryId,
          installedBase: h.installedBase,
          users: h.users,
          feeRate: hostFeeRate(state, c.data, K, h, PLAYER_ID),
        }));
  return {
    id: cat.id,
    name: cat.name,
    kind: cat.kind,
    available: reason === null,
    reason,
    isPlatform: cat.isPlatform,
    b2b: cat.b2b,
    refPrice: eraAt(cat.refPrice, era),
    slots,
    businessModels,
    segments,
    platforms,
  };
}

/** Design options for every category (available ones first, in content order). */
export function designOptions(state: GameState, ctx?: SelectorCtx): CategoryDesignOptions[] {
  const c = ctxOf(state, ctx);
  // Only the segment views are read, so the full market view (every live product) is not built.
  const segs = designSegmentViews(state, c);
  const all = c.data.categories.map((cat) => optionsFor(state, cat, c, segs));
  return [...all.filter((o) => o.available), ...all.filter((o) => !o.available)];
}

/** Design options for one category (unlocked components per slot, models, segments, hosts). Null if unknown. */
export function designOptionsFor(state: GameState, categoryId: string, ctx?: SelectorCtx): CategoryDesignOptions | null {
  const c = ctxOf(state, ctx);
  const cat = contentIndex(c.data).categories.get(categoryId);
  return cat ? optionsFor(state, cat, c, designSegmentViews(state, c)) : null;
}

// --- team output estimates --------------------------------------------------------------------------------

/** Steady-state output of one employee (economy §3 step 8 without ramp/crunch); 0 for managers/on leave. */
function steadyOutput(e: Employee, state: GameState, c: SelectorCtx): number {
  const B = c.balance.economy;
  if (e.role === 'manager' || e.leaveWeeksLeft > 0) return 0;
  return (
    skillCurve(e.skill, B) *
    moraleMult(e.morale, B) *
    burnoutMult(e.burnout, B) *
    state.company.unitSize *
    eraValue(B.eraProd, state.world.era)
  );
}

export interface TeamEstimate {
  engineers: number;
  designers: number;
  managers: number;
  /** Raw DP/QP out-units per week (coordination applied), before dpPerOut and Brooks. */
  dpRaw: number;
  qpRaw: number;
}

function teamEstimate(state: GameState, ids: readonly string[], c: SelectorCtx): TeamEstimate {
  const B = c.balance.economy;
  const set = new Set(ids);
  const members = state.company.staff.filter((e) => set.has(e.id));
  let capacity = B.freeSpan;
  const out = { engineers: 0, designers: 0, managers: 0, dpRaw: 0, qpRaw: 0 };
  for (const e of members) {
    if (e.role !== 'manager') continue;
    out.managers += 1;
    if (e.leaveWeeksLeft === 0) capacity += B.managerSpan * skillCurve(e.skill, B) + mod(state, 'managerSpan');
  }
  // Seats (held-fixes.md A4): engineers and designers ranked by output, best first, each worth seatWeight.
  const ranked = members
    .map((e, i) => ({ e, i, v: e.role === 'engineer' || e.role === 'designer' ? steadyOutput(e, state, c) : 0 }))
    .filter((m) => m.v > 0)
    .sort((a, b) => b.v - a.v || a.i - b.i);
  ranked.forEach((m, k) => {
    const o = m.v * seatWeight(capacity, k + 1, B);
    if (m.e.role === 'engineer') out.dpRaw += o;
    else out.qpRaw += o;
  });
  for (const e of members) {
    if (e.role === 'engineer') out.engineers += 1;
    else if (e.role === 'designer') out.designers += 1;
  }
  return out;
}

function teamOf(state: GameState, productId: string): string[] {
  return state.company.staff.filter((e) => e.assignment.kind === 'product' && e.assignment.productId === productId).map((e) => e.id);
}

// --- preview ------------------------------------------------------------------------------------------------

export interface SegmentAttractiveness {
  segmentId: string;
  name: string;
  isTarget: boolean;
  /** Weekly $ of the (segment, category) pool. */
  poolWeekly: number;
  /** Other live products in the pool. */
  competitors: number;
  parts: UtilityParts;
  /** Outside option utility U0. */
  outsideUtility: number;
  /** Share if the product were as well known as a typical product (awareness = awarenessRef). */
  shareAtRefAwareness: number;
  /** Share at its current (or launch) awareness. */
  shareNow: number;
  /** M39 B1: feature scores in this pool: this product, the best on sale, the best known parts, the bar (F_ref). */
  features: { own: number; poolBest: number; front: number; bar: number };
}

export interface ProductPreview {
  /** Why the design can't be built now (null = valid). Numbers below are still estimated when possible. */
  error: string | null;
  devRequired: number;
  /** Weeks to launch with the given team (null if it produces no DP). */
  estWeeks: number | null;
  /** Expected launch quality with that team (design coverage from its designers). */
  estQuality: number;
  coverage: number;
  team: TeamEstimate;
  unitCost: number;
  /** price − unit cost (one-time/licensing hardware), per unit. */
  unitMargin: number;
  effectivePrice: number;
  refPrice: number;
  channel: Channel;
  dims: Record<FeatureDim, number>;
  attractiveness: SegmentAttractiveness[];
  /** Set when the draft replaces a live product (new version): what carries over and v1 for comparison. */
  successor?: SuccessorPreview;
}

/** A new version retires its predecessor at launch and inherits `migrationFrac` of its awareness, buyers and users. */
export interface SuccessorPreview {
  predecessorName: string;
  migrationFrac: number;
  /** Awareness v2 starts with (v1 awareness x migrationFrac, at least the market minimum). */
  carriedAwareness: number;
  carriedInstalledBase: number;
  carriedUsers: number;
  v1: { quality: number; awareness: number; unitCost: number; revenue: number; featureTotal: number; installedBase: number; users: number };
}

/** A draft as a market entry owned by the player (hypothetical; not in the view's indexes). */
export function draftEntry(
  state: GameState,
  view: MarketView,
  design: ProductDesign,
  cat: ProductCategory,
  quality: number,
  c: SelectorCtx,
  id: string,
): MarketEntry {
  const K = c.balance.market;
  const comps = componentsOf(design.componentIds, view.index);
  const dims = featureDims(comps, view.eraF, mod(state, 'obsolescence'), K);
  const player = view.owners[0] as MarketView['owners'][number];
  return {
    idx: -1,
    id,
    name: design.name,
    owner: player,
    isPlayer: true,
    productIdx: -1,
    cat,
    catId: cat.id,
    model: design.businessModel,
    price: design.price,
    quality,
    targetSegmentId: design.targetSegmentId,
    platformId: design.platformId,
    marketingBudget: design.marketingBudget,
    launchedTick: null,
    awareness: K.awarenessMin,
    freshness: 1,
    installedBase: 0,
    users: 0,
    lastTargetShare: 0,
    brand: state.company.reputation,
    brandMod: { consumer: mod(state, 'brandConsumer'), enterprise: mod(state, 'brandEnterprise') },
    salesPower: state.company.functions.sales,
    marketingPower: state.company.functions.marketing,
    unitCost: unitCostOf(comps, view.eraF, mod(state, 'unitCost'), K),
    dims: FEATURE_DIMS.map((d) => dims[d]),
    sellable: categoryInEra(cat, view.era),
    lockBonus: 0,
    noBuzz: false,
    milk: false,
  };
}

function attractiveness(
  view: MarketView,
  entry: MarketEntry,
  isExtra: boolean,
  c: SelectorCtx,
): SegmentAttractiveness[] {
  const K = c.balance.market;
  const out: SegmentAttractiveness[] = [];
  for (const seg of view.segments) {
    if (!((seg.mix[entry.catId] ?? 0) > 0) || !ownerServes(entry.owner, seg) || !entry.sellable) continue;
    const extra = isExtra ? [entry] : [];
    const now = poolBreakdown(view, seg, entry.catId, c.balance, extra);
    const atRef = poolBreakdown(view, seg, entry.catId, c.balance, extra, (e) => (e === entry ? K.awarenessRef : e.awareness));
    const k = now.entries.indexOf(entry);
    if (k < 0) continue;
    out.push({
      segmentId: seg.id,
      name: seg.name,
      isTarget: seg.id === entry.targetSegmentId,
      poolWeekly: now.spend / c.balance.time.weeksPerYear,
      competitors: now.entries.length - 1,
      parts: now.parts[k] as UtilityParts,
      outsideUtility: seg.U0,
      shareAtRefAwareness: atRef.shares[k] as number,
      shareNow: now.shares[k] as number,
      features: { own: featureScore(seg, entry), poolBest: now.fMax, front: now.fFront, bar: now.fRef },
    });
  }
  return out;
}

/**
 * Quote for a draft design (market.md §4, §5): DP required, weeks to launch and launch quality with
 * `team` (employee ids; default: one skill-50 engineer equivalent, no designers), unit cost and margin,
 * and attractiveness against the products on the market now, per segment that buys the category.
 */
export function previewProduct(
  state: GameState,
  draft: ProductDesign,
  ctx?: SelectorCtx,
  team?: readonly string[] | null,
  successorOf?: string | null,
): ProductPreview {
  const c = ctxOf(state, ctx);
  const pred = successorOf ? state.products.find((x) => x.id === successorOf && isLiveStage(x.stage)) : undefined;
  const P = c.balance.products;
  const K = c.balance.market;
  const B = c.balance.economy;
  const error = designError(state, draft, c.data, c.balance);
  // A successor replaces its predecessor at launch, so the quote leaves v1 out of the market it competes in.
  const view = buildMarketView(pred ? { ...state, products: state.products.filter((x) => x.id !== pred.id) } : state, c.data, c.balance);
  const cat = view.index.categories.get(draft.categoryId);
  const comps = componentsOf(Array.isArray(draft.componentIds) ? draft.componentIds : [], view.index);
  const devRequired = cat ? devRequiredFor(cat, comps, draft.qualityTarget, P) : 0;
  const est: TeamEstimate =
    team && team.length > 0
      ? teamEstimate(state, team, c)
      : { engineers: 1, designers: 0, managers: 0, dpRaw: state.company.unitSize * eraValue(B.eraProd, state.world.era), qpRaw: 0 };
  const mode: DevMode = draft.devMode;
  const w = devWork(est.dpRaw, est.engineers, state.company.debtRatio, state.company.debtPaydownFrac, mode, state.research.modifiers, P);
  const estWeeks = w.progress > 0 ? Math.max(1, Math.ceil(devRequired / w.progress - 1e-9)) : null;
  const coverage = designCoverage(est.qpRaw * P.dpPerOut * (estWeeks ?? 0), devRequired, P);
  const estQuality = launchQuality(draft.qualityTarget, coverage, mode, mod(state, 'qualityBonus'), state.company.debtRatio, P);
  const unitCost = unitCostOf(comps, view.eraF, mod(state, 'unitCost'), K);
  const dims = featureDims(comps, view.eraF, mod(state, 'obsolescence'), K);
  const base = {
    error,
    devRequired,
    estWeeks,
    estQuality,
    coverage,
    team: est,
    unitCost,
    unitMargin: draft.price - unitCost,
    effectivePrice: effectivePrice(draft.businessModel, draft.price, K),
    refPrice: cat ? eraAt(cat.refPrice, state.world.era) : 0,
    dims,
  };
  if (!cat) return { ...base, channel: 'ops', attractiveness: [] };
  const entry = draftEntry(state, view, draft, cat, estQuality, c, '__draft__');
  let successor: SuccessorPreview | undefined;
  if (pred) {
    const frac = P.migrationFrac;
    entry.awareness = Math.max(K.awarenessMin, pred.awareness * frac);
    entry.installedBase = pred.installedBase * frac;
    entry.users = pred.users * frac;
    const predComps = componentsOf(pred.componentIds, view.index);
    const predDims = featureDims(predComps, view.eraF, mod(state, 'obsolescence'), K);
    successor = {
      predecessorName: pred.name,
      migrationFrac: frac,
      carriedAwareness: entry.awareness,
      carriedInstalledBase: entry.installedBase,
      carriedUsers: entry.users,
      v1: {
        quality: pred.quality,
        awareness: pred.awareness,
        unitCost: unitCostOf(predComps, view.eraF, mod(state, 'unitCost'), K),
        revenue: pred.last.revenue + pred.last.feeRevenue,
        featureTotal: FEATURE_DIMS.reduce((n, d) => n + predDims[d], 0),
        installedBase: pred.installedBase,
        users: pred.users,
      },
    };
  }
  return { ...base, channel: channelOf(cat, draft.businessModel), attractiveness: attractiveness(view, entry, true, c), ...(successor ? { successor } : {}) };
}

export interface FrontierSlot {
  slotId: string;
  /** Best known component for the slot (unlocked by anyone). */
  bestId: string;
  bestName: string;
  /** The draft's component in the slot (null = empty). */
  yoursName: string | null;
  /** The player has unlocked the best component. */
  unlocked: boolean;
}

export interface DesignFrontier {
  segmentName: string;
  /** Feature scores (see SegmentAttractiveness.features). */
  own: number;
  poolBest: number;
  front: number;
  bar: number;
  /** K.frontier.frac × the player's modifier: the share of the best known parts that sets the bar. */
  frac: number;
  /** own / bar: the same "% of state of the art" the product card shows after launch. */
  rel: number;
  /** A launched product with this `rel` would read "Outdated". */
  outdated: boolean;
  /** Required slots where a better component than the draft's is known. */
  behind: FrontierSlot[];
}

/**
 * M39 B1 display: a draft against the world's state of the art in one segment pool (`row` from previewProduct's
 * attractiveness). Null with the frontier off or with no known parts. Display only.
 */
export function designFrontier(state: GameState, draft: ProductDesign, row: SegmentAttractiveness, ctx?: SelectorCtx): DesignFrontier | null {
  const c = ctxOf(state, ctx);
  const K = c.balance.market;
  const frac = frontierFracOf(state, c.balance);
  const { own, poolBest, front, bar } = row.features;
  const seg = contentIndex(c.data).segments.get(row.segmentId);
  if (!seg || !(frac > 0) || !(front > 0) || !(bar > 0)) return null;
  // The same weights and era fraction as the frontier table.
  const progQ = frontierEraProgress(state.world.eraProgress, c.balance.rivals.dimsEraStep);
  const weights = segmentParams(seg, state.world.era, progQ, K).featureWeights;
  const eraF = state.world.era + progQ;
  const best = frontierBest(weights, draft.categoryId, frontierComponents(state, c.data), eraF, c.data, K);
  const yours = frontierBest(weights, draft.categoryId, new Set(draft.componentIds), eraF, c.data, K);
  const slotIds = contentIndex(c.data).categories.get(draft.categoryId)?.slots.filter((s) => s.required).map((s) => s.id) ?? [];
  const behind: FrontierSlot[] = [];
  best.forEach((b, i) => {
    if (!b.component || b.score <= (yours[i]?.score ?? 0) + 1e-9) return;
    behind.push({
      slotId: slotIds[i] ?? b.component.slot,
      bestId: b.component.id,
      bestName: b.component.name,
      yoursName: yours[i]?.component?.name ?? null,
      unlocked: state.research.unlocked.components.includes(b.component.id),
    });
  });
  const rel = own / bar;
  return { segmentName: row.name, own, poolBest, front, bar, frac, rel, outdated: rel < c.balance.products.declineRel, behind };
}

/** What a weekly marketing budget buys for a live product (null when it is not on the market). */
export function marketingPreviewLive(state: GameState, productId: string, budget: number, ctx?: SelectorCtx): MarketingPreview | null {
  const c = ctxOf(state, ctx);
  const view = buildMarketView(state, c.data, c.balance);
  const e = view.byId.get(productId);
  if (!e) return null;
  return marketingOutlook(view, e, c.balance, budget, false, {
    channel: channelRoom(state, c.data, c.balance, e.cat, e.model, [productId]),
    computeOk: computeOkOf(state),
  });
}

/** The same for a draft, at its estimated launch quality (`estQuality` from previewProduct). */
export function marketingPreviewDraft(state: GameState, draft: ProductDesign, estQuality: number, budget: number, ctx?: SelectorCtx): MarketingPreview | null {
  const c = ctxOf(state, ctx);
  const view = buildMarketView(state, c.data, c.balance);
  const cat = view.index.categories.get(draft.categoryId);
  if (!cat) return null;
  return marketingOutlook(view, draftEntry(state, view, draft, cat, estQuality, c, '__draft__'), c.balance, budget, true, {
    channel: channelRoom(state, c.data, c.balance, cat, draft.businessModel, []),
    computeOk: computeOkOf(state),
  });
}

// --- product list & detail ------------------------------------------------------------------------------------

export interface ProductSummary {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  stage: ProductStage;
  /** "1.0", "2.3"… */
  version: string;
  businessModel: BusinessModel;
  price: number;
  quality: number;
  qualityTarget: number;
  awareness: number;
  freshness: number;
  users: number;
  installedBase: number;
  /** 0..1 development (or update/port) progress; null when nothing is being built. */
  buildProgress: number | null;
  /** Weeks to launch / finish the update at last week's work rate; null if stalled or nothing to build. */
  etaWeeks: number | null;
  building: 'development' | 'update' | 'port' | null;
  teamSize: number;
  // Last week, $/week:
  revenue: number;
  feeRevenue: number;
  cogs: number;
  marketing: number;
  /**
   * M29 fix C (D4): this product's share of the weekly compute bill (display only): `burn.compute` split by each
   * product's share of the compute requested (`last.computeDemand` / `compute.demand`). 0 before the compute era.
   */
  compute: number;
  /** revenue + feeRevenue − cogs − marketing − compute */
  profit: number;
  /** profit / (revenue + feeRevenue), 0 without revenue. */
  margin: number;
  demand: number;
  fill: number;
  units: number;
  /** Share in the effective target segment's pool (held-fixes.md A2: the target, else where it sells the most). */
  targetShare: number;
  /**
   * Set when the target segment no longer buys this category (era drift) while the product still sells
   * elsewhere: its best segment and share there, so the UI does not show "0.0%" next to real revenue.
   */
  shareElsewhere: { targetName: string; segmentId: string; segmentName: string; share: number } | null;
  channel: Channel;
}

/** See ProductSummary.shareElsewhere. */
function shareElsewhereOf(state: GameState, p: ProductState, c: SelectorCtx): ProductSummary['shareElsewhere'] {
  const shares = p.last.shareBySegment;
  if ((shares[p.targetSegmentId] ?? 0) > 0) return null;
  const segs = contentIndex(c.data).segments;
  const target = segs.get(p.targetSegmentId);
  if (!target || target.eras.length === 0) return null;
  const mix = segmentParams(target, state.world.era, state.world.eraProgress, c.balance.market).categoryMix[p.categoryId] ?? 0;
  if (mix > 0) return null;
  let best: { id: string; share: number } | null = null;
  for (const [id, share] of Object.entries(shares)) if (share > 0 && (!best || share > best.share)) best = { id, share };
  if (!best) return null;
  return { targetName: target.name, segmentId: best.id, segmentName: segs.get(best.id)?.name ?? best.id, share: best.share };
}

function weeklyWork(state: GameState, p: ProductState, c: SelectorCtx): number {
  const dpRaw = state.company.dpByProduct[p.id] ?? 0;
  if (dpRaw <= 0) return 0;
  let engineers = 0;
  for (const e of state.company.staff) {
    if (e.role === 'engineer' && e.leaveWeeksLeft === 0 && e.assignment.kind === 'product' && e.assignment.productId === p.id) engineers += 1;
  }
  // Nobody on it now: last week's DP is stale, the build is stalled (M26 M8).
  if (engineers === 0) return 0;
  const co = state.company;
  return devWork(dpRaw, engineers, co.debtRatio, co.debtPaydownFrac, p.devMode, state.research.modifiers, c.balance.products).progress;
}

function summarize(state: GameState, p: ProductState, c: SelectorCtx): ProductSummary {
  const cat = contentIndex(c.data).categories.get(p.categoryId);
  let buildProgress: number | null = null;
  let remaining = 0;
  let building: ProductSummary['building'] = null;
  if (p.stage === 'development') {
    building = 'development';
    buildProgress = p.devRequired > 0 ? Math.min(1, p.devProgress / p.devRequired) : 0;
    remaining = Math.max(0, p.devRequired - p.devProgress);
  } else if (p.update) {
    building = p.update.portTo !== null ? 'port' : 'update';
    buildProgress = p.update.required > 0 ? Math.min(1, p.update.progress / p.update.required) : 0;
    remaining = Math.max(0, p.update.required - p.update.progress);
  }
  const work = building ? weeklyWork(state, p, c) : 0;
  const live = isLiveStage(p.stage);
  const marketing = live ? p.marketingBudget : 0;
  const income = p.last.revenue + p.last.feeRevenue;
  const demandCu = state.company.compute.demand;
  const compute = live && demandCu > 0 && p.last.computeDemand > 0 ? state.company.burn.compute * Math.min(1, p.last.computeDemand / demandCu) : 0;
  const profit = income - p.last.cogs - marketing - compute;
  return {
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    categoryName: cat?.name ?? p.categoryId,
    stage: p.stage,
    version: `${p.version.major}.${p.version.minor}`,
    businessModel: p.businessModel,
    price: p.price,
    quality: p.quality,
    qualityTarget: p.qualityTarget,
    awareness: p.awareness,
    freshness: p.freshness,
    users: p.users,
    installedBase: p.installedBase,
    buildProgress,
    etaWeeks: building && work > 0 ? Math.max(1, Math.ceil(remaining / work - 1e-9)) : null,
    building,
    teamSize: teamOf(state, p.id).length,
    revenue: p.last.revenue,
    feeRevenue: p.last.feeRevenue,
    cogs: p.last.cogs,
    marketing,
    compute,
    profit,
    margin: income > 0 ? profit / income : 0,
    demand: p.last.demand,
    fill: p.last.fill,
    units: p.last.units,
    targetShare: p.last.targetShare,
    shareElsewhere: live ? shareElsewhereOf(state, p, c) : null,
    channel: cat ? channelOf(cat, p.businessModel) : 'ops',
  };
}

/** The player's products (retired ones only if `includeRetired`), in creation order. */
export function productList(state: GameState, ctx?: SelectorCtx, includeRetired = false): ProductSummary[] {
  const c = ctxOf(state, ctx);
  return state.products.filter((p) => includeRetired || p.stage !== 'retired').map((p) => summarize(state, p, c));
}

export interface ProductDetail extends ProductSummary {
  design: ProductDesign;
  devRequired: number;
  devProgress: number;
  qpAccum: number;
  /** Design coverage so far (0..1; launch quality rises with it). */
  coverage: number;
  /** Launch quality if it launched now (development only). */
  estLaunchQuality: number | null;
  team: TeamEstimate;
  /** DP added per week at last week's rate (after Brooks, debt drag and mode). */
  workPerWeek: number;
  techDebtAdded: number;
  unitCost: number;
  dims: Record<FeatureDim, number>;
  host: { id: string; name: string; ownerName: string; feeRate: number } | null;
  /** Live products hosted on this one (platforms). */
  hostedCount: number;
  awarenessDrivers: AwarenessDrivers | null;
  /** Utility breakdown and shares in every segment pool it sells into. */
  attractiveness: SegmentAttractiveness[];
  /** The product's fulfillment channel this week. */
  capacity: ChannelCapacity & { channel: Channel; utilization: number; loadFactor: number };
  launchedTick: number | null;
  retiredTick: number | null;
  predecessorId: string | null;
}

/** Everything the product screen shows for one product. Null if unknown. */
export function productDetail(state: GameState, productId: string, ctx?: SelectorCtx): ProductDetail | null {
  const c = ctxOf(state, ctx);
  const p = state.products.find((x) => x.id === productId);
  if (!p) return null;
  const P = c.balance.products;
  const K = c.balance.market;
  const view = buildMarketView(state, c.data, c.balance);
  const cat = view.index.categories.get(p.categoryId);
  const comps = componentsOf(p.componentIds, view.index);
  const summary = summarize(state, p, c);
  const team = teamEstimate(state, teamOf(state, p.id), c);
  const coverage = designCoverage(p.qpAccum, p.devRequired, P);
  const live = view.byId.get(p.id) ?? null;
  let entry: MarketEntry | null = live;
  if (!entry && cat && p.stage === 'development') entry = draftEntry(state, view, p, cat, p.qualityTarget, c, p.id);
  const channel = summary.channel;
  const cap = state.market.capacity[channel];
  let host: ProductDetail['host'] = null;
  if (p.platformId !== null) {
    const h = view.byId.get(p.platformId);
    host = {
      id: p.platformId,
      name: productName(state, p.platformId),
      ownerName: h ? h.owner.name : 'gone',
      feeRate: h ? hostFeeRate(state, c.data, K, { ownerId: h.owner.id, categoryId: h.catId }, PLAYER_ID) : 0,
    };
  }
  return {
    ...summary,
    design: {
      name: p.name,
      categoryId: p.categoryId,
      componentIds: [...p.componentIds],
      qualityTarget: p.qualityTarget,
      price: p.price,
      businessModel: p.businessModel,
      targetSegmentId: p.targetSegmentId,
      marketingBudget: p.marketingBudget,
      platformId: p.platformId,
      devMode: p.devMode,
    },
    devRequired: p.devRequired,
    devProgress: p.devProgress,
    qpAccum: p.qpAccum,
    coverage,
    estLaunchQuality:
      p.stage === 'development'
        ? launchQuality(p.qualityTarget, coverage, p.devMode, mod(state, 'qualityBonus'), state.company.debtRatio, P)
        : null,
    team,
    workPerWeek: summary.building ? weeklyWork(state, p, c) : 0,
    techDebtAdded: p.techDebtAdded,
    unitCost: unitCostOf(comps, view.eraF, mod(state, 'unitCost'), K),
    dims: featureDims(comps, view.eraF, mod(state, 'obsolescence'), K),
    host,
    hostedCount: view.hostedCount.get(p.id) ?? 0,
    awarenessDrivers: live ? awarenessDrivers(view, live, c.balance) : null,
    attractiveness: entry ? attractiveness(view, entry, live === null, c) : [],
    capacity: {
      ...cap,
      channel,
      utilization: cap.cap > 0 ? cap.load / cap.cap : 0,
      loadFactor: cat ? channelLoadFactor(cat, p.businessModel, K) : 1,
    },
    launchedTick: p.launchedTick,
    retiredTick: p.retiredTick,
    predecessorId: p.predecessorId,
  };
}

// --- segments ---------------------------------------------------------------------------------------------------

export interface PoolProductShare {
  productId: string;
  name: string;
  ownerId: string;
  ownerName: string;
  isPlayer: boolean;
  share: number;
}

export interface SegmentSummary {
  id: string;
  name: string;
  /** Annual $ this week. */
  size: number;
  weeklySpend: number;
  /** Annual growth within the era. */
  growth: number;
  requiresUnlock: boolean;
  /** The player may target it. */
  targetable: boolean;
  brandTrack: 'consumer' | 'enterprise';
  priceSensitivity: number;
  /** Category pools, largest first, with every live product's share (largest first). */
  categories: { categoryId: string; name: string; mix: number; weeklySpend: number; products: PoolProductShare[] }[];
  /** Owner → EMA of the share of realized revenue in the segment (Dominance victory), largest first. */
  ownerShares: { ownerId: string; ownerName: string; share: number }[];
}

/** Every segment's market view this week (size, drifted weights, U0): cheap, no product pass. */
export function segmentViews(state: GameState, ctx?: SelectorCtx): SegmentView[] {
  const c = ctxOf(state, ctx);
  return computeSegmentViews(state, c.data, c.balance);
}

/** One drifting parameter: era-start value, value now, and where the drift ends (eraProgress = 1). */
export interface DriftParam {
  start: number;
  now: number;
  target: number;
  /** target − now. */
  delta: number;
  /** |delta| ≥ market.driftShowMin. */
  moving: boolean;
}

export interface SegmentDrift {
  segmentId: string;
  eraProgress: number;
  /** The era whose tastes the segment drifts toward (min(6, era + 1)); blend up to market.driftBlend. */
  towardEra: number;
  blend: number;
  /** Every feature weight, FEATURE_DIMS order. */
  features: (DriftParam & { dim: FeatureDim })[];
  priceSensitivity: DriftParam;
  qualityWeight: DriftParam;
  brandWeight: DriftParam;
  /** No parameter is moving. */
  stable: boolean;
}

/**
 * How each segment's tastes are drifting within the era (market.md §5.2): parameters now vs the drift
 * target at the end of the era, with `moving` flags from BALANCE.market.driftShowMin.
 */
export function segmentDrift(state: GameState, ctx?: SelectorCtx): SegmentDrift[] {
  const c = ctxOf(state, ctx);
  const K = c.balance.market;
  const { era, eraProgress } = state.world;
  const param = (start: number, now: number, target: number): DriftParam => {
    const delta = target - now;
    return { start, now, target, delta, moving: Math.abs(delta) >= K.driftShowMin };
  };
  const out: SegmentDrift[] = [];
  for (const seg of c.data.segments) {
    if (seg.eras.length === 0) continue;
    const start = segmentParams(seg, era, 0, K);
    const now = segmentParams(seg, era, eraProgress, K);
    const target = segmentParams(seg, era, 1, K);
    const features = FEATURE_DIMS.map((dim) => ({
      dim,
      ...param(start.featureWeights[dim] ?? 0, now.featureWeights[dim] ?? 0, target.featureWeights[dim] ?? 0),
    }));
    const priceSensitivity = param(start.priceSensitivity, now.priceSensitivity, target.priceSensitivity);
    const qualityWeight = param(start.qualityWeight, now.qualityWeight, target.qualityWeight);
    const brandWeight = param(start.brandWeight, now.brandWeight, target.brandWeight);
    const stable = !features.some((f) => f.moving) && !priceSensitivity.moving && !qualityWeight.moving && !brandWeight.moving;
    out.push({
      segmentId: seg.id,
      eraProgress,
      towardEra: Math.min(c.balance.world.eraCount, era + 1),
      blend: K.driftBlend,
      features,
      priceSensitivity,
      qualityWeight,
      brandWeight,
      stable,
    });
  }
  return out;
}

/** Every segment: size, growth, category pools and the shares of all products (player and rivals). */
export function segmentOverview(state: GameState, ctx?: SelectorCtx): SegmentSummary[] {
  const c = ctxOf(state, ctx);
  const W = c.balance.time.weeksPerYear;
  const view = buildMarketView(state, c.data, c.balance);
  const shareOf = (e: MarketEntry, segId: string): number => {
    if (e.isPlayer) return state.products[e.productIdx]?.last.shareBySegment[segId] ?? 0;
    const r = state.rivals[e.owner.rivalIdx];
    return r?.products[e.productIdx]?.last.shareBySegment[segId] ?? 0;
  };
  return view.segments.map((seg) => {
    const categories = Object.keys(seg.mix)
      .filter((id) => (seg.mix[id] ?? 0) > 0)
      .map((id) => {
        const mix = seg.mix[id] ?? 0;
        const products = (view.byCategory.get(id) ?? [])
          .map((e) => ({
            productId: e.id,
            name: e.isPlayer ? e.name : productName(state, e.id),
            ownerId: e.owner.id,
            ownerName: e.owner.name,
            isPlayer: e.isPlayer,
            share: shareOf(e, seg.id),
          }))
          .sort((a, b) => b.share - a.share);
        return { categoryId: id, name: view.index.categories.get(id)?.name ?? id, mix, weeklySpend: (seg.size * mix) / W, products };
      })
      .sort((a, b) => b.mix - a.mix);
    const shares = state.market.segmentShares[seg.id] ?? {};
    return {
      id: seg.id,
      name: seg.name,
      size: seg.size,
      weeklySpend: seg.size / W,
      growth: seg.growth,
      requiresUnlock: seg.requiresUnlock,
      targetable: !seg.requiresUnlock || state.research.unlocked.segments.includes(seg.id),
      brandTrack: seg.track,
      priceSensitivity: seg.betaP,
      categories,
      ownerShares: Object.keys(shares)
        .map((id) => ({ ownerId: id, ownerName: ownerName(state, id), share: shares[id] ?? 0 }))
        .sort((a, b) => b.share - a.share),
    };
  });
}

// --- capacity & revenue -----------------------------------------------------------------------------------------

export interface ChannelUtilization extends ChannelCapacity {
  channel: Channel;
  /** load / cap (> 1 = demand you can't serve). */
  utilization: number;
  /** Unconstrained weekly revenue of each product on the channel (before softLoad). */
  products: { productId: string; name: string; demand: number; load: number }[];
}

export interface CapacityInfo {
  channels: Record<Channel, ChannelUtilization>;
  /** 0..1 compute shortfall (caps hosted services' fill). */
  computeShortfall: number;
  /** EMA of the unfilled-demand fraction; above stockoutTolerance it drains consumer reputation. */
  stockoutEma: number;
  stockoutTolerance: number;
}

/** The product's service load at reference prices now (users × reference revenue per user), $/week; 0 if not served. */
export function serviceLoadOf(state: GameState, p: ProductState, data: GameData = gameData, balance: SelectorCtx['balance'] = BALANCE): number {
  const cat = contentIndex(data).categories.get(p.categoryId);
  if (!cat || !isLiveStage(p.stage) || channelOf(cat, p.businessModel) !== 'support') return 0;
  const ref = eraValue(cat.refPrice, state.world.era);
  return p.users * revenuePerUserWeek(p.businessModel, ref, ref, state.company.data.amount, modOf(state.research.modifiers, 'adRevenue'), balance.market, balance.economy.dataRef, balance.time.weeksPerYear);
}

/** Fulfillment capacity, load and utilization per channel (market.md §5.6b), with the products on each. */
export function capacityUtilization(state: GameState, ctx?: SelectorCtx): CapacityInfo {
  const c = ctxOf(state, ctx);
  const K = c.balance.market;
  const idx = contentIndex(c.data);
  const channels = {} as Record<Channel, ChannelUtilization>;
  for (const ch of CHANNELS) {
    const cap = state.market.capacity[ch];
    channels[ch] = { ...cap, channel: ch, utilization: cap.cap > 0 ? cap.load / cap.cap : 0, products: [] };
  }
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    const cat = idx.categories.get(p.categoryId);
    if (!cat) continue;
    const ch = channelOf(cat, p.businessModel);
    // M39 C: a served support product's load is its users at reference prices.
    const load = ch === 'support' && K.service.enabled ? serviceLoadOf(state, p, c.data, c.balance) : p.last.demand * channelLoadFactor(cat, p.businessModel, K);
    channels[ch].products.push({ productId: p.id, name: p.name, demand: p.last.demand, load });
  }
  return {
    channels,
    computeShortfall: computeShortfallFrac(state.company.compute),
    stockoutEma: state.market.stockoutEma[PLAYER_ID] ?? 0,
    stockoutTolerance: K.stockoutTolerance,
  };
}

export interface RevenueBreakdown {
  /** Product revenue + platform fees collected, last week (= company.revenueLastWeek). */
  total: number;
  feeRevenue: number;
  cogs: number;
  marketing: number;
  /** total − cogs − marketing */
  grossProfit: number;
  /** grossProfit − burn */
  net: number;
  products: { productId: string; name: string; businessModel: BusinessModel; revenue: number; feeRevenue: number; cogs: number; marketing: number; profit: number }[];
  /** Product revenue + fees by business model. */
  byModel: Record<BusinessModel, number>;
}

/** Last week's revenue by product and by business model, with COGS, marketing and profit. */
export function revenueBreakdown(state: GameState): RevenueBreakdown {
  const byModel = {} as Record<BusinessModel, number>;
  for (const m of BUSINESS_MODELS) byModel[m] = 0;
  const products: RevenueBreakdown['products'] = [];
  let feeRevenue = 0;
  for (const p of state.products) {
    const live = isLiveStage(p.stage);
    const income = p.last.revenue + p.last.feeRevenue;
    if (!live && income === 0) continue;
    const marketing = live ? p.marketingBudget : 0;
    byModel[p.businessModel] += p.last.revenue;
    byModel.platformFees += p.last.feeRevenue;
    feeRevenue += p.last.feeRevenue;
    products.push({
      productId: p.id,
      name: p.name,
      businessModel: p.businessModel,
      revenue: p.last.revenue,
      feeRevenue: p.last.feeRevenue,
      cogs: p.last.cogs,
      marketing,
      profit: income - p.last.cogs - marketing,
    });
  }
  const co = state.company;
  const grossProfit = co.revenueLastWeek - co.cogsLastWeek - co.marketingLastWeek;
  return {
    total: co.revenueLastWeek,
    feeRevenue,
    cogs: co.cogsLastWeek,
    marketing: co.marketingLastWeek,
    grossProfit,
    net: grossProfit - co.burn.total,
    products,
    byModel,
  };
}

/** Last week's product P&L lines the finance cash-flow step books (finance.md 7a). */
export function playerPnL(state: GameState): { revenue: number; cogs: number; marketing: number } {
  const co = state.company;
  return { revenue: co.revenueLastWeek, cogs: co.cogsLastWeek, marketing: co.marketingLastWeek };
}

/** Owner modifier lookup for tooltips: M_owner(key). */
export function ownerModifier(state: GameState, ownerId: string, key: Parameters<typeof modOf>[1]): number {
  if (ownerId === PLAYER_ID) return mod(state, key);
  return modOf(state.rivals.find((r) => r.id === ownerId)?.modifiers ?? {}, key);
}
