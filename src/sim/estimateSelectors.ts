// Revenue estimate selectors (M26 M1, M17): every forward-looking revenue figure the UI shows goes through
// `projectRevenue` (demandEstimate.ts), which follows the market system's own demand path. Pure reads.
import { ALERTS, BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { channelRoom, computeOkOf, projectRevenue } from './demandEstimate';
import type { WeekEstimate } from './demandEstimate';
import { runDifficulty } from './easeIn';
import { buildMarketView } from './market';
import type { MarketEntry } from './market';
import { draftEntry } from './productSelectors';
import type { SelectorCtx } from './productSelectors';
import { isLiveStage, isUserStock, priceRaiseLoss } from './products';
import { makeContext } from './context';
import { step } from './tick';
import type { Balance, DeepReadonly, GameData, GameState, ProductDesign } from './types';

function ctxOf(state: GameState, ctx?: SelectorCtx): SelectorCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

export interface LiveEstimateOptions {
  /** A price to try instead of the current one (a raise costs users / licensed base at once, as setPrice does). */
  price?: number;
  marketingBudget?: number;
  /** Hold awareness here instead of stepping it. */
  awareness?: number;
  weeks?: number;
}

/** A live product's next weeks on the market path (null if it is not on the market). Week 0 = next week. */
export function liveRevenueEstimate(state: GameState, productId: string, opts: LiveEstimateOptions = {}, ctx?: SelectorCtx): WeekEstimate[] | null {
  const c = ctxOf(state, ctx);
  const K = c.balance.market;
  const view = buildMarketView(state, c.data, c.balance);
  const base = view.byId.get(productId);
  if (!base || !base.isPlayer) return null;
  const e: MarketEntry = { ...base };
  if (opts.price !== undefined && opts.price !== e.price) {
    const loss = priceRaiseLoss(e.price, opts.price, K);
    if (isUserStock(e.model)) e.users *= 1 - loss;
    if (e.model === 'licensing') e.installedBase *= 1 - loss;
    e.price = opts.price;
  }
  if (opts.marketingBudget !== undefined) e.marketingBudget = Math.max(0, opts.marketingBudget);
  return projectRevenue(view, e, c.balance, {
    weeks: opts.weeks ?? 1,
    ...(opts.awareness !== undefined ? { awareness: opts.awareness } : {}),
    channel: channelRoom(state, c.data, c.balance, e.cat, e.model, [productId]),
    computeOk: computeOkOf(state),
  });
}

export interface PriceOutlook {
  /** Mean over the price cooldown (the price can't change again sooner), at the current price and at the typed one. */
  current: { price: number; units: number; users: number; revenue: number; profit: number; targetShare: number };
  typed: { price: number; units: number; users: number; revenue: number; profit: number; targetShare: number };
  weeks: number;
}

function meanOf(price: number, ws: readonly WeekEstimate[]): PriceOutlook['current'] {
  const n = Math.max(1, ws.length);
  let units = 0;
  let revenue = 0;
  let profit = 0;
  let share = 0;
  for (const w of ws) {
    units += w.units;
    revenue += w.revenue;
    profit += w.profit;
    share += w.targetShare;
  }
  return { price, units: units / n, users: ws[ws.length - 1]?.users ?? 0, revenue: revenue / n, profit: profit / n, targetShare: share / n };
}

/** M17: units, revenue and profit per week at a typed price against the current price (null if not on the market). */
export function priceOutlook(state: GameState, productId: string, price: number, ctx?: SelectorCtx): PriceOutlook | null {
  const c = ctxOf(state, ctx);
  const weeks = c.balance.products.priceCooldown;
  const now = liveRevenueEstimate(state, productId, { weeks }, c);
  const at = liveRevenueEstimate(state, productId, { weeks, price }, c);
  const p = state.products.find((x) => x.id === productId);
  if (!now || !at || !p) return null;
  return { current: meanOf(p.price, now), typed: meanOf(price, at), weeks };
}

const DRAFT_ID = '__draft__';

/** `state` as the market sees it once `newId` has replaced `oldId`: the old one gone, its hosted products re-hosted. */
function succeeded(state: GameState, oldId: string, newId: string): GameState {
  const move = <T extends { platformId: string | null }>(p: T): T => (p.platformId === oldId ? { ...p, platformId: newId } : p);
  return {
    ...state,
    products: state.products.filter((x) => x.id !== oldId).map(move),
    rivals: state.rivals.map((r) => (r.products.some((rp) => rp.platformId === oldId) ? { ...r, products: r.products.map(move) } : r)),
  };
}

export interface DraftRevenueEstimate {
  /** Weeks after launch on today's market (index 0 = launch week). */
  weeks: WeekEstimate[];
  week1: number;
  /** Revenue in week `rampWeeks` after launch, as awareness builds. */
  afterRamp: number;
  rampWeeks: number;
  /** Successor only: the predecessor's next week on the same estimator (like with like), and its actual last week. */
  predecessor: { estimate: number; lastWeek: number } | null;
}

/**
 * A draft's revenue from launch, on today's market, at `quality` (the quote's launch quality). A new version
 * (`successorOf`) replaces its predecessor: it starts with the carried-over awareness, base and users, and the
 * predecessor's load leaves the channel.
 */
export function draftRevenueEstimate(
  state: GameState,
  draft: ProductDesign,
  quality: number,
  successorOf?: string | null,
  ctx?: SelectorCtx,
  rampWeeks: number = ALERTS.estimates.rampWeeks,
): DraftRevenueEstimate | null {
  const c = ctxOf(state, ctx);
  const K = c.balance.market;
  const P = c.balance.products;
  const pred = successorOf ? state.products.find((x) => x.id === successorOf && isLiveStage(x.stage)) : undefined;
  const fullView = pred ? buildMarketView(state, c.data, c.balance) : null;
  // At launch the predecessor retires and whatever it hosted moves to the new version (development.ts successions).
  const view = pred ? buildMarketView(succeeded(state, pred.id, DRAFT_ID), c.data, c.balance) : buildMarketView(state, c.data, c.balance);
  const cat = view.index.categories.get(draft.categoryId);
  if (!cat || !Number.isFinite(draft.price) || !Number.isFinite(draft.marketingBudget)) return null;
  const entry = draftEntry(state, view, draft, cat, quality, c, DRAFT_ID);
  let predecessor: DraftRevenueEstimate['predecessor'] = null;
  if (pred) {
    entry.awareness = Math.max(K.awarenessMin, pred.awareness * P.migrationFrac);
    const loss = priceRaiseLoss(pred.price, draft.price, K);
    entry.installedBase = pred.installedBase * P.migrationFrac * (draft.businessModel === 'licensing' ? 1 - loss : 1);
    entry.users = pred.users * P.migrationFrac * (isUserStock(draft.businessModel) ? 1 - loss : 1);
    const pe = fullView?.byId.get(pred.id);
    const pc = view.index.categories.get(pred.categoryId);
    const est =
      pe && fullView && pc
        ? projectRevenue(fullView, pe, c.balance, { channel: channelRoom(state, c.data, c.balance, pc, pred.businessModel, [pred.id]), computeOk: computeOkOf(state) })[0]
        : undefined;
    predecessor = { estimate: est?.revenue ?? 0, lastWeek: pred.last.revenue };
  }
  const weeks = projectRevenue(view, entry, c.balance, {
    weeks: Math.max(1, rampWeeks),
    isExtra: true,
    launching: true,
    channel: channelRoom(state, c.data, c.balance, cat, draft.businessModel, pred ? [pred.id] : []),
    computeOk: computeOkOf(state),
  });
  return {
    weeks,
    week1: weeks[0]?.revenue ?? 0,
    afterRamp: weeks[weeks.length - 1]?.revenue ?? 0,
    rampWeeks: weeks.length,
    predecessor,
  };
}

/**
 * M29 fix C (E3): the state a quote should read. At tick 0 no market, staff or research pass has run yet: channel
 * capacity, `company.rpRate` and the demand pools are all empty, so every estimate reads $0 and 0 RP on the first
 * decision of the game. From tick 1 on they are filled by the sim's own step, so a throwaway step of the same state
 * (own rng, never stored) gives the quote the numbers it will have a week later. Any other tick returns `state`.
 */
export function quoteState(state: GameState, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): GameState {
  if (state.tick !== 0 || state.status !== 'running') return state;
  return step(state, [], makeContext(state, data, balance));
}
