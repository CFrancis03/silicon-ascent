// Product action handlers (docs/specs/market.md §6). Each returns the new state or an error; on error the
// dispatcher keeps the unchanged input state.
import { assignmentError, reassigned } from './economy';
import { allocateId } from './ids';
import { appendLog } from './log';
import { clamp } from './math';
import {
  activeProductCount,
  buildChanged,
  componentsOf,
  contentIndex,
  designError,
  designOf,
  devRequiredFor,
  emptyMarketResult,
  eraAt,
  findLiveProduct,
  isLiveStage,
  isUserStock,
  maxPriceOf,
  priceRaiseLoss,
  priceTooHigh,
  updateRequired,
} from './products';
import { DEV_MODES } from './types';
import type {
  ActionOf,
  ActionResult,
  Assignment,
  Employee,
  GameData,
  GameState,
  ProductDesign,
  ProductState,
  TickContext,
} from './types';

const ok = (state: GameState): ActionResult => ({ state, error: null });
const fail = (state: GameState, error: string): ActionResult => ({ state, error });
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const DESIGN_KEYS: readonly (keyof ProductDesign)[] = [
  'name',
  'categoryId',
  'componentIds',
  'qualityTarget',
  'price',
  'businessModel',
  'targetSegmentId',
  'marketingBudget',
  'platformId',
  'devMode',
];

function findProduct(state: GameState, id: unknown): ProductState | null {
  if (typeof id !== 'string') return null;
  return state.products.find((p) => p.id === id) ?? null;
}

function replaceProduct(state: GameState, next: ProductState): GameState {
  return { ...state, products: state.products.map((p) => (p.id === next.id ? next : p)) };
}

function requiredFor(design: ProductDesign, data: GameData, ctx: TickContext): number {
  const index = contentIndex(data);
  const cat = index.categories.get(design.categoryId);
  return cat ? devRequiredFor(cat, componentsOf(design.componentIds, index), design.qualityTarget, ctx.balance.products) : 0;
}

/** A fresh product in development (design trimmed, market fields empty). */
export function newProduct(
  id: string,
  design: ProductDesign,
  tick: number,
  devRequired: number,
  predecessor: ProductState | null,
): ProductState {
  return {
    ...designOf(design),
    name: design.name.trim(),
    id,
    stage: 'development',
    devRequired,
    devProgress: 0,
    qpAccum: 0,
    update: null,
    version: predecessor ? { major: predecessor.version.major + 1, minor: 0 } : { major: 1, minor: 0 },
    predecessorId: predecessor ? predecessor.id : null,
    techDebtAdded: 0,
    createdTick: tick,
    launchedTick: null,
    retiredTick: null,
    lastPriceChangeTick: null,
    quality: 0,
    awareness: 0,
    freshness: 0,
    installedBase: 0,
    users: 0,
    shareEma: 0,
    wonShare: false,
    last: emptyMarketResult(),
    uncontestedWeeks: 0,
    followedBy: null,
    lockUntil: 0,
    revFast: 0,
    revSlow: 0,
    milk: false,
    milkExitUntil: 0,
  };
}

/** Validates an optional team for a new product and returns the staff with it assigned (refocus ramp). */
function assignTeam(
  state: GameState,
  team: readonly string[] | null | undefined,
  productId: string,
  ctx: TickContext,
): { staff: Employee[] } | { error: string } {
  if (team === undefined || team === null || team.length === 0) return { staff: state.company.staff };
  if (!Array.isArray(team)) return { error: 'Malformed team list.' };
  const assignment: Assignment = { kind: 'product', productId };
  const ids = new Set(team);
  for (const id of ids) {
    const e = state.company.staff.find((x) => x.id === id);
    if (!e) return { error: 'No such employee.' };
    const err = assignmentError(e.role, assignment);
    if (err) return { error: `${e.name}: ${err}` };
    if (e.role !== 'engineer' && e.role !== 'designer' && e.role !== 'manager') {
      return { error: `${e.name} can't work on a product.` };
    }
  }
  const B = ctx.balance.economy;
  const staff = state.company.staff.map((e) => (ids.has(e.id) ? reassigned(e, assignment, B) : e));
  return { staff };
}

/** Moves everyone working on `productId` to the bench (company team). */
export function benchTeam(staff: Employee[], productId: string): Employee[] {
  let changed = false;
  const bench: Assignment = { kind: 'company' };
  const out = staff.map((e): Employee => {
    if (e.assignment.kind === 'product' && e.assignment.productId === productId) {
      changed = true;
      return { ...e, assignment: bench };
    }
    return e;
  });
  return changed ? out : staff;
}

function createProduct(
  state: GameState,
  design: ProductDesign,
  team: readonly string[] | null | undefined,
  predecessor: ProductState | null,
  ctx: TickContext,
): ActionResult {
  const P = ctx.balance.products;
  if (activeProductCount(state.products) >= P.maxProducts) {
    return fail(state, `You can run at most ${P.maxProducts} products; retire one first.`);
  }
  const err = designError(state, design, ctx.data, ctx.balance);
  if (err) return fail(state, err);
  const { id, state: s1 } = allocateId(state, 'prod');
  const teamResult = assignTeam(s1, team, id, ctx);
  if ('error' in teamResult) return fail(state, teamResult.error);
  const product = newProduct(id, design, state.tick, requiredFor(design, ctx.data, ctx), predecessor);
  const s2: GameState = {
    ...s1,
    products: [...s1.products, product],
    company: teamResult.staff === s1.company.staff ? s1.company : { ...s1.company, staff: teamResult.staff },
  };
  const label = predecessor ? `${product.name} (v${product.version.major})` : product.name;
  return ok(appendLog(s2, 'info', `Development started: ${label}.`));
}

export function designProduct(state: GameState, action: ActionOf<'designProduct'>, ctx: TickContext): ActionResult {
  return createProduct(state, action.design, action.team, null, ctx);
}

export function newVersion(state: GameState, action: ActionOf<'newVersion'>, ctx: TickContext): ActionResult {
  const prev = findProduct(state, action.productId);
  if (!prev) return fail(state, 'No such product.');
  if (!isLiveStage(prev.stage)) return fail(state, 'Only a product on the market can get a new version.');
  if (typeof action.design !== 'object' || action.design === null) return fail(state, 'Malformed design.');
  if (action.design.categoryId !== prev.categoryId) return fail(state, 'A new version must stay in the same category.');
  if (state.products.some((p) => p.predecessorId === prev.id && p.stage === 'development')) {
    return fail(state, `A new version of ${prev.name} is already in development.`);
  }
  return createProduct(state, action.design, action.team, prev, ctx);
}

export function editDesign(state: GameState, action: ActionOf<'editDesign'>, ctx: TickContext): ActionResult {
  const P = ctx.balance.products;
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (p.stage !== 'development') return fail(state, 'Only products in development can be redesigned.');
  if (typeof action.design !== 'object' || action.design === null) return fail(state, 'Malformed design.');
  const current = designOf(p);
  const next = { ...current } as Record<keyof ProductDesign, unknown>;
  for (const key of DESIGN_KEYS) if (Object.hasOwn(action.design, key)) next[key] = action.design[key];
  const design = next as unknown as ProductDesign;
  if (p.predecessorId !== null && design.categoryId !== p.categoryId) {
    return fail(state, 'A new version must stay in the same category.');
  }
  const err = designError(state, design, ctx.data, ctx.balance);
  if (err) return fail(state, err);
  const rebuilt = buildChanged(current, design);
  const keep = rebuilt ? 1 - P.redesignLoss : 1;
  const updated: ProductState = {
    ...p,
    ...designOf(design),
    name: design.name.trim(),
    devRequired: rebuilt ? requiredFor(design, ctx.data, ctx) : p.devRequired,
    devProgress: p.devProgress * keep,
    qpAccum: p.qpAccum * keep,
  };
  const s = replaceProduct(state, updated);
  return ok(rebuilt ? appendLog(s, 'warning', `${updated.name} redesigned: ${Math.round(P.redesignLoss * 100)}% of the work is lost.`) : s);
}

export function setDevMode(state: GameState, action: ActionOf<'setDevMode'>): ActionResult {
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (!(DEV_MODES as readonly string[]).includes(action.mode)) return fail(state, 'Unknown development mode.');
  if (p.stage !== 'development' && p.update === null) return fail(state, 'Nothing is being built for that product.');
  if (p.devMode === action.mode) return ok(state);
  return ok(replaceProduct(state, { ...p, devMode: action.mode }));
}

export function setPrice(state: GameState, action: ActionOf<'setPrice'>, ctx: TickContext): ActionResult {
  const K = ctx.balance.market;
  const P = ctx.balance.products;
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (p.stage === 'retired') return fail(state, 'That product has been retired.');
  if (p.businessModel === 'ads') return fail(state, 'Ad-funded products are free to use; they have no price.');
  if (!isNum(action.price) || action.price <= 0) return fail(state, 'Price must be a positive amount.');
  const cat = contentIndex(ctx.data).categories.get(p.categoryId);
  if (cat) {
    const maxPrice = maxPriceOf(cat, state.world.era, K);
    if (action.price > maxPrice) return fail(state, priceTooHigh(maxPrice, K));
  }
  if (action.price === p.price) return ok(state);
  if (p.stage === 'development') return ok(replaceProduct(state, { ...p, price: action.price }));
  if (p.lastPriceChangeTick !== null && state.tick - p.lastPriceChangeTick < P.priceCooldown) {
    const wait = P.priceCooldown - (state.tick - p.lastPriceChangeTick);
    return fail(state, `${p.name}'s price can change again in ${wait} week${wait === 1 ? '' : 's'}.`);
  }
  // A raise of r loses min(1, priceRaiseChurn × r) of what the price bills: the user stock (subscription,
  // freemium) or the licensed installed base (maintenance revenue).
  let users = p.users;
  let installedBase = p.installedBase;
  let s = state;
  const loss = priceRaiseLoss(p.price, action.price, K);
  if (loss > 0 && isUserStock(p.businessModel) && users > 0) {
    const lost = users * loss;
    users -= lost;
    s = appendLog(s, 'warning', `${p.name}: the price rise cost ${Math.round(lost)} ${p.businessModel === 'subscription' ? 'subscribers' : 'users'}.`);
  } else if (loss > 0 && p.businessModel === 'licensing' && installedBase > 0) {
    const lost = installedBase * loss;
    installedBase -= lost;
    s = appendLog(s, 'warning', `${p.name}: the price rise cost ${Math.round(lost)} maintenance contracts.`);
  }
  return ok(replaceProduct(s, { ...p, price: action.price, users, installedBase, lastPriceChangeTick: state.tick }));
}

export function setMarketing(state: GameState, action: ActionOf<'setMarketing'>): ActionResult {
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (p.stage === 'retired') return fail(state, 'That product has been retired.');
  if (!isNum(action.budget) || action.budget < 0) return fail(state, 'Marketing budget must be 0 or more.');
  if (p.milk && action.budget > 0) return fail(state, `${p.name} is being milked: it gets no marketing.`);
  if (action.budget === p.marketingBudget) return ok(state);
  return ok(replaceProduct(state, { ...p, marketingBudget: action.budget }));
}

/** M39 B3: why a milked product (or one just off milking) can't take an update, port or remaster now; null if it can. */
export function milkBlock(state: Pick<GameState, 'tick'>, p: Pick<ProductState, 'name' | 'milk' | 'milkExitUntil'>): string | null {
  if (p.milk) return `${p.name} is being milked: stop milking it first.`;
  if (state.tick < p.milkExitUntil) {
    const wait = p.milkExitUntil - state.tick;
    return `${p.name} was milked: updates resume in ${String(wait)} week${wait === 1 ? '' : 's'}.`;
  }
  return null;
}

export function releaseUpdate(state: GameState, action: ActionOf<'releaseUpdate'>, ctx: TickContext): ActionResult {
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (!isLiveStage(p.stage)) return fail(state, 'Only a product on the market can be updated.');
  if (p.update !== null) return fail(state, `${p.name} already has an update in progress.`);
  const milked = milkBlock(state, p);
  if (milked) return fail(state, milked);
  const required = updateRequired(p.devRequired, state.research.modifiers, ctx.balance.products);
  const s = replaceProduct(state, { ...p, update: { required, progress: 0, portTo: null, remaster: null } });
  return ok(appendLog(s, 'info', `Update started: ${p.name}.`));
}

export function portProduct(state: GameState, action: ActionOf<'portProduct'>, ctx: TickContext): ActionResult {
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (!isLiveStage(p.stage)) return fail(state, 'Only a product on the market can be ported.');
  if (p.update !== null) return fail(state, `${p.name} already has an update in progress.`);
  const milked = milkBlock(state, p);
  if (milked) return fail(state, milked);
  const cat = contentIndex(ctx.data).categories.get(p.categoryId);
  if (!cat || cat.hostCategories.length === 0) return fail(state, `${p.name} doesn't run on a platform.`);
  if (typeof action.platformId !== 'string' || action.platformId === p.platformId) return fail(state, 'Pick a different platform.');
  const host = findLiveProduct(state, action.platformId);
  if (!host || !cat.hostCategories.includes(host.categoryId)) return fail(state, `A ${cat.name} can't run on that platform.`);
  const required = updateRequired(p.devRequired, state.research.modifiers, ctx.balance.products);
  const s = replaceProduct(state, { ...p, update: { required, progress: 0, portTo: host.id, remaster: null } });
  return ok(appendLog(s, 'info', `Port started: ${p.name}.`));
}

/**
 * M39 B3 Milk (m39-living-market.md §B): on → marketing 0, no maintenance debt, updates refused; the market ages and
 * churns it faster (products.milk). Needs a live product with nothing in flight (no update, port, remaster or new
 * version). Off → updates stay refused for products.milk.exitWeeks.
 */
export function setMilk(state: GameState, action: ActionOf<'setMilk'>, ctx: TickContext): ActionResult {
  const P = ctx.balance.products;
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (typeof action.on !== 'boolean') return fail(state, 'Malformed milk switch.');
  if (!isLiveStage(p.stage)) return fail(state, 'Only a product on the market can be milked.');
  if (action.on === p.milk) return ok(state);
  if (action.on) {
    if (p.update !== null) return fail(state, `${p.name} has work in progress: finish or wait for it first.`);
    if (state.products.some((x) => x.predecessorId === p.id && x.stage === 'development')) {
      return fail(state, `A new version of ${p.name} is in development.`);
    }
    const s = replaceProduct(state, { ...p, milk: true, marketingBudget: 0 });
    return ok(appendLog(s, 'info', `Milking ${p.name}: no marketing, upkeep or updates; it ages faster.`));
  }
  const until = state.tick + P.milk.exitWeeks;
  const s = replaceProduct(state, { ...p, milk: false, milkExitUntil: until });
  return ok(appendLog(s, 'info', `${p.name} is no longer milked: updates resume in ${String(P.milk.exitWeeks)} weeks.`));
}

/**
 * M39 B3 Remaster: the newest-parts answer short of a sequel. Same category, segment, model and host; only the
 * components change, and at least one required slot must get a newer-era part ("No newer components"). Work = full dev points
 * of the new build × products.remaster.workFrac, run as an update (the team builds it; its debt × debtMult).
 */
export function remaster(state: GameState, action: ActionOf<'remaster'>, ctx: TickContext): ActionResult {
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (!isLiveStage(p.stage)) return fail(state, 'Only a product on the market can be remastered.');
  if (p.update !== null) return fail(state, `${p.name} already has an update in progress.`);
  const milked = milkBlock(state, p);
  if (milked) return fail(state, milked);
  const plan = remasterWork(state, p, action.componentIds, ctx);
  if ('error' in plan) return fail(state, plan.error);
  const s = replaceProduct(state, { ...p, update: { required: plan.required, progress: 0, portTo: null, remaster: plan.componentIds } });
  return ok(appendLog(s, 'info', `Remaster started: ${p.name}.`));
}

/** Validates a remaster's components and returns its work (dev points), or the refusal. */
export function remasterWork(
  state: GameState,
  p: ProductState,
  componentIds: unknown,
  ctx: Pick<TickContext, 'data' | 'balance'>,
): { componentIds: string[]; required: number } | { error: string } {
  if (!Array.isArray(componentIds) || componentIds.some((id) => typeof id !== 'string')) return { error: 'Malformed component list.' };
  const ids = [...(componentIds as string[])];
  const err = designError(state, { ...designOf(p), componentIds: ids }, ctx.data, ctx.balance);
  if (err) return { error: err };
  const index = contentIndex(ctx.data);
  const cat = index.categories.get(p.categoryId);
  if (!cat) return { error: 'Unknown product category.' };
  const oldEra = new Map<string, number>();
  for (const c of componentsOf(p.componentIds, index)) oldEra.set(c.slot, c.era);
  const comps = componentsOf(ids, index);
  const required = new Set(cat.slots.filter((s) => s.required).map((s) => s.id));
  // Only a required slot moved to a newer era counts: filling an empty optional slot is no remaster.
  if (!comps.some((c) => required.has(c.slot) && c.era > (oldEra.get(c.slot) ?? Infinity))) return { error: 'No newer components.' };
  const P = ctx.balance.products;
  return { componentIds: ids, required: devRequiredFor(cat, comps, p.qualityTarget, P) * P.remaster.workFrac };
}

export function retireProduct(state: GameState, action: ActionOf<'retireProduct'>, ctx: TickContext): ActionResult {
  const P = ctx.balance.products;
  const p = findProduct(state, action.productId);
  if (!p) return fail(state, 'No such product.');
  if (p.stage === 'retired') return fail(state, 'That product is already retired.');
  const live = isLiveStage(p.stage);
  let reputation = state.company.reputation;
  if (live) {
    const seg = contentIndex(ctx.data).segments.get(p.targetSegmentId);
    const track = seg ? eraAt(seg.eras, state.world.era).brandTrack : 'consumer';
    const hit = P.retireRep * Math.min(1, p.users / P.retireUsersRef);
    if (hit > 0) reputation = { ...reputation, [track]: clamp(reputation[track] - hit, 0, ctx.balance.economy.scaleMax) };
  }
  const retired: ProductState = {
    ...p,
    stage: 'retired',
    retiredTick: state.tick,
    update: null,
    users: 0,
    last: emptyMarketResult(),
  };
  const staff = benchTeam(state.company.staff, p.id);
  const s: GameState = {
    ...replaceProduct(state, retired),
    company: staff === state.company.staff && reputation === state.company.reputation ? state.company : { ...state.company, staff, reputation },
  };
  const text = live ? `${p.name} retired.` : `Development of ${p.name} cancelled.`;
  return ok(appendLog(s, live ? 'warning' : 'info', text));
}
