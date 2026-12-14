// Platform selectors (M26 M10): what an OS/platform product looks like from the platform's own side (installed base,
// hosted products, fees, ecosystem) and a comparison of the hosts a product could be ported to. Pure reads.
import { gameData } from '../data';
import { constUtility, hostFeeRate, buildMarketView } from './market';
import type { MarketEntry } from './market';
import { PLAYER_ID, contentIndex, hostCandidates } from './products';
import type { SelectorCtx } from './productSelectors';
import { runDifficulty } from './easeIn';
import { BALANCE, DIFFICULTY } from '../data/balance';
import type { GameState } from './types';

function ctxOf(state: GameState, ctx?: SelectorCtx): SelectorCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

export interface HostedProduct {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  isPlayer: boolean;
  users: number;
  installedBase: number;
  /** Weekly revenue, known for your own products only (null for rivals'). */
  revenue: number | null;
}

export interface PlatformInfo {
  productId: string;
  name: string;
  /** Installed base plus active users (the "size" the market uses). */
  installedBase: number;
  users: number;
  hosted: HostedProduct[];
  hostedYours: number;
  hostedRivals: number;
  /** Fee rate paid to this platform's owner by products hosted on it that belong to someone else. */
  feeRate: number;
  collectsFees: boolean;
  /** Fees collected last week, $/wk. */
  feeRevenue: number;
  /** Utility terms (logit units) this platform earns from its own size and its hosted products. */
  network: number;
  ecosystem: number;
  /** Your slice of all live platforms in this category (installed base + users), 0..1, and the rivals it competes with. */
  categoryShare: number;
  rivals: { id: string; name: string; ownerName: string; size: number }[];
}

/** Platform view of a live player product in a platform category; null for other products. */
export function platformInfo(state: GameState, productId: string, ctx?: SelectorCtx): PlatformInfo | null {
  const c = ctxOf(state, ctx);
  const p = state.products.find((x) => x.id === productId);
  if (!p) return null;
  const cat = contentIndex(c.data).categories.get(p.categoryId);
  if (!cat?.isPlatform) return null;
  const view = buildMarketView(state, c.data, c.balance);
  const entry = view.byId.get(p.id) ?? null;
  const hosted: HostedProduct[] = view.entries
    .filter((e) => e.platformId === p.id)
    .map((e: MarketEntry): HostedProduct => {
      const own = e.isPlayer ? state.products.find((x) => x.id === e.id) : undefined;
      return {
        id: e.id,
        name: e.name,
        ownerId: e.owner.id,
        ownerName: e.owner.name,
        isPlayer: e.isPlayer,
        users: e.users,
        installedBase: e.installedBase,
        revenue: own ? own.last.revenue : null,
      };
    })
    .sort((a, b) => b.users + b.installedBase - (a.users + a.installedBase));
  const feeRate = hostFeeRate(state, c.data, c.balance.market, { ownerId: PLAYER_ID, categoryId: p.categoryId }, 'someone-else');
  const peers = view.entries.filter((e) => e.catId === p.categoryId && e.sellable);
  const size = (e: { installedBase: number; users: number }): number => Math.max(0, e.installedBase + e.users);
  const total = peers.reduce((n, e) => n + size(e), 0);
  const mine = peers.filter((e) => e.isPlayer).reduce((n, e) => n + size(e), 0);
  const parts = entry ? constUtility(view, entry, c.balance.market) : null;
  return {
    productId: p.id,
    name: p.name,
    installedBase: p.installedBase,
    users: p.users,
    hosted,
    hostedYours: hosted.filter((h) => h.isPlayer).length,
    hostedRivals: hosted.filter((h) => !h.isPlayer).length,
    feeRate,
    collectsFees: feeRate > 0,
    feeRevenue: p.last.feeRevenue,
    network: parts?.network ?? 0,
    ecosystem: parts?.ecosystem ?? 0,
    categoryShare: total > 0 ? mine / total : 0,
    rivals: peers
      .filter((e) => !e.isPlayer)
      .map((e) => ({ id: e.id, name: e.name, ownerName: e.owner.name, size: size(e) }))
      .sort((a, b) => b.size - a.size),
  };
}

export interface HostComparisonRow {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  isYours: boolean;
  installedBase: number;
  users: number;
  /** Fee share you would pay (0 on your own platform). */
  feeRate: number;
  /** This host's slice of every candidate host's installed base + users, 0..1. */
  baseShare: number;
  /** Live products already on it: yours and everyone's. */
  hostedYours: number;
  hostedTotal: number;
  /** Your slice of its hosted products (hostedYours / hostedTotal), 0..1. */
  yourShare: number;
  /** The host this product runs on now. */
  current: boolean;
}

/** Hosts a live product of `productId`'s category could be ported to, largest first, with the numbers that decide the move. */
export function hostComparison(state: GameState, productId: string, ctx?: SelectorCtx): HostComparisonRow[] {
  const c = ctxOf(state, ctx);
  const p = state.products.find((x) => x.id === productId);
  if (!p) return [];
  const cat = contentIndex(c.data).categories.get(p.categoryId);
  if (!cat) return [];
  const view = buildMarketView(state, c.data, c.balance);
  const hosts = hostCandidates(state, cat);
  const size = (h: { installedBase: number; users: number }): number => Math.max(0, h.installedBase + h.users);
  const total = hosts.reduce((n, h) => n + size(h), 0);
  return hosts
    .map((h): HostComparisonRow => {
      const entry = view.byId.get(h.id);
      const hostedTotal = view.hostedCount.get(h.id) ?? 0;
      const hostedYours = view.entries.filter((e) => e.platformId === h.id && e.isPlayer).length;
      return {
        id: h.id,
        name: entry?.name ?? h.id,
        ownerId: h.ownerId,
        ownerName: entry?.owner.name ?? h.ownerId,
        isYours: h.ownerId === PLAYER_ID,
        installedBase: h.installedBase,
        users: h.users,
        feeRate: hostFeeRate(state, c.data, c.balance.market, h, PLAYER_ID),
        baseShare: total > 0 ? size(h) / total : 0,
        hostedYours,
        hostedTotal,
        yourShare: hostedTotal > 0 ? hostedYours / hostedTotal : 0,
        current: p.platformId === h.id,
      };
    })
    .sort((a, b) => b.installedBase + b.users - (a.installedBase + a.users));
}
