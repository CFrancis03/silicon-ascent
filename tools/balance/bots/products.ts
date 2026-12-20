// Products module (docs/specs/bots.md §2.3–2.4): new designs from the playbook table (bootstrap with whatever is
// unlocked when nothing sells yet), teams, lifecycle (updates, new versions, retirement), marketing and repricing.
// Runs every `cycleWeeks`; `productsWeekly` (team release, contribution tracking) runs every week.
import {
  PLAYER_ID,
  capacityUtilization,
  channelOf,
  componentsOf,
  contentIndex,
  designOptions,
  designOptionsFor,
  devRequiredFor,
  devWork,
  featureDims,
  isLiveStage,
  mod,
  productDetail,
  stateOfTheArt,
} from '../../../src/sim';
import type {
  Assignment,
  CategoryDesignOptions,
  DevMode,
  Employee,
  FeatureDim,
  GameState,
  ProductState,
  TickContext,
} from '../../../src/sim';
import { canAfford } from './common';
import {
  bestGridPrice,
  chooseComponents,
  designBest,
  featureValue,
  poolWeekly,
  priceUtility,
  segmentWeights,
  shiftShare,
  unitEconomics,
} from './design';
import type { DesignResult } from './design';
import { FRAMEWORK, PRODUCT_PLANS, sprintExtras } from './policy';
import type { ProductIntent } from './policy';
import { researchFocus } from './research';
import { hasDoctrine, money, runway, tierOf } from './runtime';
import type { ProductMemo, Runtime } from './runtime';

const BUILDER_ROLES = new Set(['engineer', 'designer', 'manager']);

export function isLive(p: ProductState): boolean {
  return isLiveStage(p.stage);
}

function contribution(p: ProductState): number {
  return p.last.revenue + p.last.feeRevenue - p.last.cogs - (isLive(p) ? p.marketingBudget : 0);
}

function memoOf(rt: Runtime, p: ProductState): ProductMemo {
  let m = rt.mem.products[p.id];
  if (!m) {
    m = { intentKey: null, strategic: false, revEma: 0, lossWeeks: 0, revenueEstimate: 0, lastReprice: p.createdTick, wasLive: isLive(p) };
    rt.mem.products[p.id] = m;
  }
  return m;
}

/** Products still being built (development, or an update/port in flight). */
function building(p: ProductState): boolean {
  return p.stage === 'development' || (isLive(p) && p.update !== null);
}

/** Staff whose work is wanted elsewhere: not on a product that is being built. */
function isFree(state: GameState, e: Employee): boolean {
  if (e.leaveWeeksLeft > 0) return false;
  if (e.assignment.kind !== 'product') return true;
  const id = e.assignment.productId;
  const p = state.products.find((x) => x.id === id);
  return !p || !building(p);
}

function skillOrder(a: Employee, b: Employee): number {
  return b.skill - a.skill || (a.id < b.id ? -1 : 1);
}

/** Sends a builder to research (designers: design; managers: the biggest research team). */
function toResearch(rt: Runtime, e: Employee): void {
  let assignment: Assignment;
  if (e.role === 'designer') assignment = { kind: 'research', discipline: 'design' };
  else if (e.role === 'manager') {
    const counts = new Map<string, number>();
    for (const x of rt.turn.state.company.staff) {
      if (x.role === 'researcher' && x.assignment.kind === 'research') counts.set(x.assignment.discipline, (counts.get(x.assignment.discipline) ?? 0) + 1);
    }
    let best = 'hardware';
    let n = -1;
    for (const [d, c] of counts) if (c > n) [best, n] = [d, c];
    assignment = { kind: 'research', discipline: best as Assignment extends { discipline: infer D } ? D : never };
  } else assignment = { kind: 'research', discipline: researchFocus(rt, 'engineer') };
  if (e.assignment.kind === 'research' && e.assignment.discipline === (assignment as { discipline: string }).discipline) return;
  rt.turn.push({ type: 'assign', employeeId: e.id, assignment });
}

/** Weekly: contribution bookkeeping and "no builder sits idle" (teams of finished builds go back to research). */
export function productsWeekly(rt: Runtime): void {
  const s = rt.turn.state;
  const a = FRAMEWORK.revenueEmaAlpha;
  for (const p of s.products) {
    if (p.stage === 'retired') continue;
    const m = memoOf(rt, p);
    const rev = p.last.revenue + p.last.feeRevenue;
    m.revEma += a * (rev - m.revEma);
    const liveWeeks = p.launchedTick === null ? 0 : s.tick - p.launchedTick;
    m.lossWeeks = isLive(p) && liveWeeks >= FRAMEWORK.updateMinLiveWeeks && contribution(p) < 0 ? m.lossWeeks + 1 : 0;
    m.wasLive = isLive(p);
  }
  for (const e of s.company.staff) {
    if (!BUILDER_ROLES.has(e.role) || e.assignment.kind !== 'product') continue;
    if (isFree(s, e)) toResearch(rt, e);
  }
  // Engineers/designers sitting on the company bench (e.g. after a retire) go to research too.
  for (const e of rt.turn.state.company.staff) {
    if ((e.role === 'engineer' || e.role === 'designer') && e.assignment.kind === 'company' && e.leaveWeeksLeft === 0) toResearch(rt, e);
  }
}

// --- teams ----------------------------------------------------------------------------------------------------------

interface Team {
  ids: string[];
  salary: number;
  engineers: number;
}

/** One skill-50 engineer's weekly progress (the preview's default team). */
function dpOneEngineer(state: GameState, ctx: TickContext): number {
  const B = ctx.balance.economy;
  const raw = state.company.unitSize * (B.eraProd[Math.min(B.eraProd.length, state.world.era) - 1] ?? 1);
  const co = state.company;
  return devWork(raw, 1, co.debtRatio, co.debtPaydownFrac, 'normal', state.research.modifiers, ctx.balance.products).progress;
}

/** §2.4 team: n engineers to finish within 60% of the era's dev budget, designers for q ≥ 60, managers 1 per 8. */
function planTeam(rt: Runtime, devRequired: number, quality: number, maxEngineers: number): Team | null {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const era = s.world.era;
  const maxWeeks = rt.P.maxDevWeeks[Math.min(6, Math.max(1, era)) - 1] ?? 52;
  const one = Math.max(1e-9, dpOneEngineer(s, ctx));
  const n = Math.max(1, Math.min(rt.P.maxTeam, maxEngineers, Math.ceil(devRequired / (FRAMEWORK.teamDevFrac * maxWeeks * one))));
  const free = s.company.staff.filter((e) => isFree(s, e)).sort(skillOrder);
  const engineers = free.filter((e) => e.role === 'engineer').slice(0, n);
  if (engineers.length === 0) return null;
  const designers =
    quality >= FRAMEWORK.designerMinQuality
      ? free.filter((e) => e.role === 'designer').slice(0, Math.max(1, Math.round(FRAMEWORK.designerFrac * engineers.length)))
      : [];
  const nonManagers = engineers.length + designers.length;
  const managers = free.filter((e) => e.role === 'manager').slice(0, Math.floor(nonManagers / FRAMEWORK.managerPer));
  const team = [...engineers, ...designers, ...managers];
  return { ids: team.map((e) => e.id), salary: team.reduce((a, e) => a + e.salary, 0), engineers: engineers.length };
}

// --- design requests ------------------------------------------------------------------------------------------------

function devMode(rt: Runtime): DevMode {
  const s = rt.turn.state;
  const debt = s.company.debtRatio;
  if (hasDoctrine(rt, 'ds_move_fast') && debt < 0.4) return 'rush';
  if ((hasDoctrine(rt, 'ds_five_nines') || hasDoctrine(rt, 'ds_premium')) && debt < 0.6 && runway(rt) >= 1.5 * rt.P.minRunway) return 'polish';
  return 'normal';
}

function phaseIndex(rt: Runtime): 0 | 1 | 2 | 3 {
  return Math.min(3, rt.mem.phase) as 0 | 1 | 2 | 3;
}

/** Launch-time marketing: min(sov × sovRef × pool, launchCapFrac × burn). */
function launchMarketing(rt: Runtime, pool: number): number {
  const K = rt.turn.ctx.balance.market;
  const m = money(rt);
  return Math.max(0, Math.min(rt.P.sov[rt.mem.phase] * K.sovRef * pool, rt.P.launchCapFrac * Math.max(m.burn, 0)));
}

function sigmaFor(rt: Runtime, opts: CategoryDesignOptions): number {
  return opts.isPlatform && rt.P.hostShareAppetite !== null ? rt.P.hostShareAppetite : rt.P.shareAppetite;
}

/** Evaluates the best design for (category, segment) with a planned team. */
function evaluate(
  rt: Runtime,
  opts: CategoryDesignOptions,
  segment: string,
  intent: Pick<ProductIntent, 'models' | 'strategic' | 'host'>,
  name: string,
): (DesignResult & { team: Team }) | null {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const weights = segmentWeights(s, ctx, segment);
  if (!weights) return null;
  const comps = chooseComponents(opts, weights, rt.P.costAversion);
  if (!comps) return null;
  const q0 = rt.P.quality[phaseIndex(rt)];
  const cat = contentIndex(ctx.data).categories.get(opts.id);
  if (!cat) return null;
  const devRequired = devRequiredFor(cat, componentsOf(comps.ids, contentIndex(ctx.data)), q0, ctx.balance.products);
  const team = planTeam(rt, devRequired, q0, rt.P.maxTeam);
  if (!team) return null;
  const pool = poolWeekly(s, ctx, segment, opts.id);
  const marketing = launchMarketing(rt, pool);
  const r = designBest(
    s,
    ctx,
    {
      name,
      category: opts.id,
      segment,
      models: intent.models,
      phase: rt.mem.phase,
      quality: q0,
      priceGrid: rt.P.priceGrid,
      sigma: sigmaFor(rt, opts),
      costAversion: rt.P.costAversion,
      maxDevWeeks: rt.P.maxDevWeeks,
      team: team.ids,
      host: intent.host,
      devMode: devMode(rt),
      planAwareness: rt.P.planAwareness[rt.mem.phase],
      marketing,
      teamSalary: team.salary,
      paybackWeeks: rt.P.paybackWeeks * (intent.strategic ? 2 : 1),
    },
    opts,
  );
  return r ? { ...r, team } : null;
}

function productName(rt: Runtime, category: string): string {
  const n = rt.turn.state.products.filter((p) => p.categoryId === category).length + 1;
  return `${category.replace(/_/g, ' ')} ${n}`;
}

/** Is (category, segment) already served by one of our products (live or in development)? */
function covered(state: GameState, category: string, segment: string): boolean {
  return state.products.some((p) => p.stage !== 'retired' && p.categoryId === category && p.targetSegmentId === segment);
}

function productCap(rt: Runtime): number {
  return rt.cfg.maxProducts ?? rt.turn.ctx.balance.products.maxProducts;
}

function activeCount(state: GameState): number {
  return state.products.filter((p) => p.stage !== 'retired').length;
}

function launch(rt: Runtime, r: DesignResult & { team: Team }, key: string | null, strategic: boolean): boolean {
  const before = rt.turn.state.nextId;
  if (!rt.turn.push({ type: 'designProduct', design: r.design, team: r.team.ids })) return false;
  rt.mem.products[`prod-${before}`] = {
    intentKey: key,
    strategic,
    revEma: 0,
    lossWeeks: 0,
    revenueEstimate: r.revenue,
    lastReprice: rt.turn.state.tick,
    wasLive: false,
  };
  return true;
}

/** New designs from the playbook (§2.3); bootstrap with any unlocked category when nothing sells or is in the works. */
function newDesigns(rt: Runtime): void {
  const s0 = rt.turn.state;
  const ctx = rt.turn.ctx;
  if (activeCount(s0) >= productCap(rt)) return;
  const base = rt.cfg.productPlan ?? PRODUCT_PLANS[rt.cfg.strategy];
  // M39 G: sprint-only extras (SPRINT_PLAN_EXTRAS); never in normal runs or for probe plans.
  const extra = s0.meta.weekly?.sprint && rt.cfg.productPlan === null ? sprintExtras(rt.cfg.strategy, s0.world.era) : [];
  const plan = extra.length > 0 ? [...base, ...extra] : base;
  const intents = plan.filter((i) => i.minPhase <= rt.mem.phase && (i.variants === null || i.variants.includes(rt.mem.variant)));
  let evaluations = 0;
  const optsCache = new Map<string, CategoryDesignOptions | null>();
  const optsOf = (cat: string): CategoryDesignOptions | null => {
    if (!optsCache.has(cat)) optsCache.set(cat, designOptionsFor(rt.turn.state, cat, ctx));
    return optsCache.get(cat) ?? null;
  };
  for (const it of intents) {
    for (const seg of it.segments) {
      if (evaluations >= FRAMEWORK.designsPerCycle) return;
      const s = rt.turn.state;
      if (activeCount(s) >= productCap(rt)) return;
      const key = `${it.category}|${seg}`;
      if (covered(s, it.category, seg)) continue;
      if ((rt.mem.designRetry[key] ?? -1) > s.tick) continue;
      const opts = optsOf(it.category);
      if (!opts || !opts.available) continue;
      evaluations += 1;
      const r = evaluate(rt, opts, seg, it, productName(rt, it.category));
      if (!r) {
        rt.mem.designRetry[key] = s.tick + 13;
        continue;
      }
      if (!r.go || !canAfford(money(rt), r.design.marketingBudget, 0, rt.P.minRunway, rt.P.bufferWeeks)) {
        rt.mem.designRetry[key] = s.tick + 13;
        continue;
      }
      if (launch(rt, r, key, it.strategic)) optsCache.clear();
    }
  }
  // Bootstrap: nothing live and nothing in development → the best go design among unlocked categories.
  const s = rt.turn.state;
  if (s.products.some((p) => p.stage !== 'retired')) return;
  if ((rt.mem.designRetry['bootstrap'] ?? -1) > s.tick) return;
  let best: (DesignResult & { team: Team }) | null = null;
  for (const opts of designOptions(s, ctx).filter((o) => o.available)) {
    const segs = opts.segments.filter((x) => x.targetable && x.buysCategory).sort((a, b) => b.weeklySpend - a.weeklySpend).slice(0, 1);
    for (const seg of segs) {
      if (evaluations >= FRAMEWORK.designsPerCycle + 2) break;
      evaluations += 1;
      const r = evaluate(rt, opts, seg.id, { models: [], strategic: false, host: 'ownOrBest' }, productName(rt, opts.id));
      if (r && r.go && (best === null || r.contribution > best.contribution)) best = r;
    }
  }
  if (best) launch(rt, best, null, false);
  else rt.mem.designRetry['bootstrap'] = s.tick + 8;
}

// --- lifecycle --------------------------------------------------------------------------------------------------------

/** Puts up to `n` free engineers on a product (for an update or a new version). */
function staffProduct(rt: Runtime, productId: string, n: number): number {
  const s = rt.turn.state;
  const free = s.company.staff.filter((e) => e.role === 'engineer' && isFree(s, e)).sort(skillOrder).slice(0, n);
  let k = 0;
  for (const e of free) if (rt.turn.push({ type: 'assign', employeeId: e.id, assignment: { kind: 'product', productId } })) k += 1;
  return k;
}

function productF(state: GameState, ctx: TickContext, p: { componentIds: readonly string[] }, weights: Record<FeatureDim, number>): number {
  const comps = componentsOf(p.componentIds, contentIndex(ctx.data));
  const dims = featureDims(comps, state.world.era + state.world.eraProgress, mod(state, 'obsolescence'), ctx.balance.market);
  return featureValue(weights, dims);
}

/** Best F among live products of the category in a pool (rivals' dims are stored obsolescence-adjusted). */
function poolFMax(state: GameState, ctx: TickContext, category: string, weights: Record<FeatureDim, number>): number {
  let f = 0;
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) if (p.status === 'live' && p.categoryId === category) f = Math.max(f, featureValue(weights, p.dims));
  }
  for (const p of state.products) if (isLive(p) && p.categoryId === category) f = Math.max(f, productF(state, ctx, p, weights));
  return f;
}

function lifecycle(rt: Runtime): void {
  const ctx = rt.turn.ctx;
  const tier = tierOf(rt);
  const platformBot = rt.cfg.strategy === 'platform';
  for (const p of [...rt.turn.state.products]) {
    const s = rt.turn.state;
    if (!isLive(p)) continue;
    const m = memoOf(rt, p);
    const cat = contentIndex(ctx.data).categories.get(p.categoryId);
    const liveWeeks = p.launchedTick === null ? 0 : s.tick - p.launchedTick;
    // Retire: losses for 13 weeks (not strategic), or the category is no longer sold in this era.
    const obsolete = cat !== undefined && cat.eraTo !== null && s.world.era > cat.eraTo;
    const hostsOthers = cat?.isPlatform === true && hostsThirdParty(s, p.id);
    if ((m.lossWeeks >= FRAMEWORK.retireLossWeeks && !m.strategic && !hostsOthers) || (obsolete && !hostsOthers)) {
      rt.turn.push({ type: 'retireProduct', productId: p.id });
      continue;
    }
    if (tier === 'critical') continue;
    // Update.
    const freshLimit = platformBot && cat?.isPlatform ? FRAMEWORK.platformUpdateFreshness : FRAMEWORK.updateFreshness;
    if (p.update === null && p.freshness < freshLimit && liveWeeks >= FRAMEWORK.updateMinLiveWeeks && tier !== 'cut') {
      if (staffProduct(rt, p.id, rt.P.maintEng) > 0) rt.turn.push({ type: 'releaseUpdate', productId: p.id });
      continue;
    }
    // New version (one per category in flight); bootstrap products off the playbook only get updates.
    if (tier !== 'grow' || liveWeeks < 26 || m.intentKey === null) continue;
    if (s.products.some((x) => x.stage === 'development' && x.categoryId === p.categoryId)) continue;
    const weights = segmentWeights(s, ctx, p.targetSegmentId);
    if (!weights) continue;
    const opts = designOptionsFor(s, p.categoryId, ctx);
    if (!opts || !opts.available) continue;
    const best = chooseComponents(opts, weights, rt.P.costAversion);
    if (!best) continue;
    const fNow = productF(s, ctx, p, weights);
    // M39 B1: the pool's feature reference is bounded below by the state of the art (0 with market.frontier off).
    const fMax = Math.max(poolFMax(s, ctx, p.categoryId, weights), stateOfTheArt(s, p.targetSegmentId, p.categoryId, ctx));
    const better = best.feature >= FRAMEWORK.newVersionFeatureGain * fNow;
    const behind = fMax > 0 && fNow / fMax < FRAMEWORK.newVersionRelFloor;
    // A declining product is renewed only if the new build is better (an identical rebuild just loops).
    const declining =
      p.stage === 'decline' && contribution(p) > 0 && (best.feature > FRAMEWORK.renewFeatureGain * fNow || rt.P.quality[phaseIndex(rt)] > p.quality + FRAMEWORK.renewQualityGap);
    if (!(better || behind || declining)) continue;
    const r = evaluate(rt, opts, p.targetSegmentId, { models: [p.businessModel], strategic: m.strategic, host: p.platformId === null ? null : 'ownOrBest' }, p.name);
    if (!r || !r.go) continue;
    const before = rt.turn.state.nextId;
    if (rt.turn.push({ type: 'newVersion', productId: p.id, design: { ...r.design, name: p.name }, team: r.team.ids })) {
      rt.mem.products[`prod-${before}`] = { ...m, revEma: m.revEma, lossWeeks: 0, revenueEstimate: r.revenue, lastReprice: s.tick, wasLive: false };
    }
  }
}

function hostsThirdParty(state: GameState, productId: string): boolean {
  return state.rivals.some((r) => r.status === 'active' && r.products.some((p) => p.status === 'live' && p.platformId === productId));
}

// --- marketing & pricing ----------------------------------------------------------------------------------------------

function marketingTarget(rt: Runtime, p: ProductState): number {
  const s = rt.turn.state;
  const K = rt.turn.ctx.balance.market;
  const m = memoOf(rt, p);
  const pool = poolWeekly(s, rt.turn.ctx, p.targetSegmentId, p.categoryId);
  const want = rt.P.sov[rt.mem.phase] * K.sovRef * pool;
  const sinceLaunch = p.launchedTick === null ? 0 : s.tick - p.launchedTick;
  const cap =
    sinceLaunch < FRAMEWORK.launchMarketingWeeks
      ? rt.P.launchCapFrac * Math.max(0, money(rt).burn)
      : rt.P.mktRevFrac * Math.max(0, m.revEma);
  return Math.max(0, Math.min(want, cap));
}

function marketing(rt: Runtime): void {
  const tier = tierOf(rt);
  const cap = capacityUtilization(rt.turn.state, rt.turn.ctx);
  const idx = contentIndex(rt.turn.ctx.data);
  for (const p of rt.turn.state.products) {
    if (p.stage === 'retired') continue;
    let target = marketingTarget(rt, p);
    // Demand the channel can't serve is lost: don't buy more of it than capacity can ship.
    const cat = idx.categories.get(p.categoryId);
    const u = cat && isLive(p) ? cap.channels[channelOf(cat, p.businessModel)].utilization : 0;
    if (u > 1) target *= Math.max(FRAMEWORK.overCapMarketingFloor, 1 / u);
    if ((tier === 'cut' || tier === 'critical') && isLive(p) && contribution(p) < 0) target = 0;
    const cur = p.marketingBudget;
    if (Math.abs(target - cur) <= FRAMEWORK.marketingDeadband * Math.max(cur, 1) && !(target === 0 && cur > 0)) continue;
    rt.turn.push({ type: 'setMarketing', productId: p.id, budget: Math.round(target) });
  }
}

/** Quarterly reprice of one live product (§2.4): rerun the grid against the current pool, change on ≥ 5% gain. */
function reprice(rt: Runtime, p: ProductState): void {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const P = ctx.balance.products;
  if (p.businessModel === 'ads') return;
  if (p.lastPriceChangeTick !== null && s.tick - p.lastPriceChangeTick < P.priceCooldown) return;
  const d = productDetail(s, p.id, ctx);
  const target = d?.attractiveness.find((a) => a.segmentId === p.targetSegmentId);
  if (!d || !target || !(target.shareAtRefAwareness > 0)) return;
  const segP = ctx.data.segments.find((x) => x.id === p.targetSegmentId);
  const betaP = segP ? (segP.eras[Math.min(segP.eras.length, s.world.era) - 1]?.priceSensitivity ?? 1) : 1;
  const ref = d.attractiveness.length > 0 ? (designOptionsFor(s, p.categoryId, ctx)?.refPrice ?? 0) : 0;
  if (ref <= 0) return;
  const priceSens = mod(s, 'priceSensitivity');
  const u0 = priceUtility(p.businessModel, p.price, ref, betaP, priceSens, ctx);
  const shareAt = (price: number): number => shiftShare(target.shareAtRefAwareness, priceUtility(p.businessModel, price, ref, betaP, priceSens, ctx) - u0);
  const fee = d.host?.feeRate ?? 0;
  const unitAt = (price: number) => unitEconomics(p.businessModel, price, ref, d.unitCost, d.channel, fee, ctx);
  const opts = designOptionsFor(s, p.categoryId, ctx);
  const sigma = opts ? sigmaFor(rt, opts) : rt.P.shareAppetite;
  const best = bestGridPrice(rt.P.priceGrid, ref, p.businessModel, shareAt, unitAt, sigma);
  if (!best) return;
  const curUnit = unitAt(p.price);
  const curObj = shareAt(p.price) ** (1 + sigma) * Math.max(0, curUnit.margin);
  if (best.objective < (1 + FRAMEWORK.repriceGain) * curObj) return;
  let price = best.price;
  if (p.businessModel === 'subscription' && price > p.price) price = Math.min(price, p.price * (1 + FRAMEWORK.subRaiseMax));
  if (Math.abs(price - p.price) < 1e-6) return;
  if (rt.turn.push({ type: 'setPrice', productId: p.id, price })) memoOf(rt, p).lastReprice = s.tick;
}

function reviews(rt: Runtime): void {
  const live = rt.turn.state.products.filter((p) => isLive(p) && p.last.revenue > 0);
  if (live.length === 0) return;
  const tick = rt.turn.state.tick;
  for (let k = 0; k < live.length; k++) {
    const p = live[(rt.mem.reviewCursor + k) % live.length] as ProductState;
    if (tick - memoOf(rt, p).lastReprice < 13) continue;
    rt.mem.reviewCursor = (rt.mem.reviewCursor + k + 1) % Math.max(1, live.length);
    memoOf(rt, p).lastReprice = tick;
    reprice(rt, p);
    return;
  }
}

/** Critical tier (§2.2): retire loss-making non-platform products. */
export function criticalRetire(rt: Runtime): void {
  const ctx = rt.turn.ctx;
  for (const p of [...rt.turn.state.products]) {
    if (!isLive(p) || contribution(p) >= 0) continue;
    const cat = contentIndex(ctx.data).categories.get(p.categoryId);
    if (cat?.isPlatform) continue;
    const liveWeeks = p.launchedTick === null ? 0 : rt.turn.state.tick - p.launchedTick;
    if (liveWeeks < FRAMEWORK.updateMinLiveWeeks) continue;
    rt.turn.push({ type: 'retireProduct', productId: p.id });
  }
}

/** Step 5 of the weekly order (every cycle). */
export function productsModule(rt: Runtime): void {
  const tier = tierOf(rt);
  lifecycle(rt);
  if (tier === 'grow') newDesigns(rt);
  marketing(rt);
  reviews(rt);
}

/** Expected launches on a channel within `weeks` (capacity "hire ahead"). */
export function upcomingLaunchRevenue(rt: Runtime, weeks: number): Record<string, number> {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const out: Record<string, number> = {};
  for (const p of s.products) {
    if (p.stage !== 'development') continue;
    const work = s.company.dpByProduct[p.id] ?? 0;
    if (work <= 0) continue;
    const remaining = p.devRequired - p.devProgress;
    const perWeek = devWork(work, 1, s.company.debtRatio, s.company.debtPaydownFrac, p.devMode, s.research.modifiers, ctx.balance.products).progress;
    if (perWeek <= 0 || remaining / perWeek > weeks) continue;
    const cat = contentIndex(ctx.data).categories.get(p.categoryId);
    if (!cat) continue;
    const ch = cat.kind === 'hardware' ? 'ops' : p.businessModel === 'subscription' || p.businessModel === 'freemium' || p.businessModel === 'ads' ? 'support' : cat.b2b ? 'sales' : 'ops';
    out[ch] = (out[ch] ?? 0) + (rt.mem.products[p.id]?.revenueEstimate ?? 0);
  }
  return out;
}

export { PLAYER_ID };
