// Rival selectors (docs/specs/rivals.md §5): the rival list and detail for the Rivals UI and the bots,
// the recent-moves feed, and the pending rival offers as decisions. Read-only; no randomness.
import { runDifficulty } from './easeIn';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { PLAYER_ID, contentIndex, isLiveStage } from './products';
import { choicePreview, scaleTextFigures } from './eventExplain';
import { choiceCashHint, choiceStatus, eventById, renderEventText } from './events';
import type { ReadCtx } from './events';
import { offerKindOf, waitingOffers } from './rivalOffers';
import { eraScale } from './scale';
import { clampGrudge } from './rivalCore';
import { macroValuationOf, playerValuation, quarterFracOf, valuationOf } from './valuation';
import type { ValuationInput } from './valuation';
import { rivalRunway } from './systems/rivals';
import type {
  GameState,
  RivalArchetype,
  RivalMove,
  RivalMoveKind,
  RivalOfferKind,
  RivalProduct,
  RivalState,
  RivalStats,
  RivalStatus,
} from './types';

export { poachQuote } from './rivalActions';
export type { PoachQuote } from './rivalActions';

function ctxOf(state: GameState, ctx?: ReadCtx): ReadCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

/** Runway band: distressed (< distressedWeeks or out of cash), tight (< tightWeeks), healthy, rich (cash ≥ richCash × era scale). */
export type CashBand = 'distressed' | 'tight' | 'healthy' | 'rich';
export type ThreatLevel = 'low' | 'medium' | 'high' | 'severe';

export interface RivalThreat {
  /** overlap + grudge/grudgeRef × grudgeWeight + hostility (BALANCE.rivals.threat). */
  score: number;
  level: ThreatLevel;
  /** Mean over your live products of this rival's share last week in each product's target pool. */
  overlap: number;
  /** Grudge term (0..grudgeWeight × grudgeMax/grudgeRef). */
  grudge: number;
  /** hostilityWeight × the fraction of player-facing reactions its archetype uses (price war, poach, copy, suit, offer). */
  hostility: number;
}

export interface RivalProductView {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  targetSegmentId: string;
  segmentName: string;
  status: RivalProduct['status'];
  price: number;
  quality: number;
  /** Share of its target pool last week. */
  share: number;
  /** $/week last week (incl. platform fees collected). */
  revenue: number;
  launchedTick: number | null;
  /** Your product it copies (name), if a Fast-Follower copy. */
  copyOfName: string | null;
  /** In a price war this week. */
  priceWar: boolean;
}

export interface RivalView {
  id: string;
  name: string;
  archetype: RivalArchetype;
  /** Archetype label and blurb from content. */
  label: string;
  blurb: string;
  status: RivalStatus;
  foundedTick: number;
  endedTick: number | null;
  /** Rival name or the company name when the player bought it. */
  acquiredByName: string | null;
  cash: number;
  cashBand: CashBand;
  /** Weeks of cash at the current net burn (Infinity when profitable). */
  runwayWeeks: number;
  valuation: number;
  /** $/week (EMA). */
  revenue: number;
  /** $/week spend (last week). */
  spend: number;
  liveProducts: number;
  products: RivalProductView[];
  /** Revenue share EMA by segment id (market.segmentShares), only segments where it sells. */
  shareBySegment: Record<string, number>;
  threat: RivalThreat;
  grudge: number;
  stats: RivalStats;
  /** Its moves, newest first (up to `movesLimit`). */
  recentMoves: RivalMove[];
}

/** Recent moves per rival in a view. */
const RIVAL_MOVES_SHOWN = 8;

function cashBandOf(r: RivalState, era: number, c: ReadCtx): CashBand {
  const B = c.balance.rivals.cashBands;
  const runway = rivalRunway(r);
  if (r.cash <= 0 || runway < B.distressedWeeks) return 'distressed';
  if (runway < B.tightWeeks) return 'tight';
  if (r.cash >= B.richCash * eraScale(era, c.balance)) return 'rich';
  return 'healthy';
}

const PLAYER_FACING: readonly ('priceWar' | 'poach' | 'copy' | 'patent' | 'offer')[] = ['priceWar', 'poach', 'copy', 'patent', 'offer'];

function threatOf(state: GameState, r: RivalState, c: ReadCtx): RivalThreat {
  const T = c.balance.rivals.threat;
  const arch = c.balance.rivals.arch[r.archetype];
  let overlap = 0;
  let mine = 0;
  if (r.status === 'active') {
    for (const p of state.products) {
      if (!isLiveStage(p.stage)) continue;
      mine += 1;
      for (const q of r.products) {
        if (q.status === 'live' && q.categoryId === p.categoryId) overlap += q.last.shareBySegment[p.targetSegmentId] ?? 0;
      }
    }
  }
  overlap = mine > 0 ? overlap / mine : 0;
  const grudge = (r.grudge / c.balance.rivals.grudgeRef) * T.grudgeWeight;
  const hostility = (T.hostilityWeight * PLAYER_FACING.filter((k) => arch[k] > 0).length) / PLAYER_FACING.length;
  const score = r.status === 'active' ? overlap + grudge + hostility : 0;
  const level: ThreatLevel = score >= T.severe ? 'severe' : score >= T.high ? 'high' : score >= T.medium ? 'medium' : 'low';
  return { score, level, overlap, grudge, hostility };
}

function productView(state: GameState, p: RivalProduct, c: ReadCtx): RivalProductView {
  const index = contentIndex(c.data);
  const copy = p.copyOf === null ? null : (state.products.find((x) => x.id === p.copyOf)?.name ?? null);
  return {
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    categoryName: index.categories.get(p.categoryId)?.name ?? p.categoryId,
    targetSegmentId: p.targetSegmentId,
    segmentName: index.segments.get(p.targetSegmentId)?.name ?? p.targetSegmentId,
    status: p.status,
    price: p.price,
    quality: p.quality,
    share: p.status === 'live' ? (p.last.shareBySegment[p.targetSegmentId] ?? 0) : 0,
    revenue: p.status === 'live' ? p.last.revenue + p.last.feeRevenue : 0,
    launchedTick: p.launchedTick,
    copyOfName: copy,
    priceWar: p.priceWarUntil > state.tick,
  };
}

function rivalView(state: GameState, r: RivalState, c: ReadCtx): RivalView {
  const def = c.data.rivalArchetypes.find((a) => a.id === r.archetype);
  const shareBySegment: Record<string, number> = {};
  for (const segId in state.market.segmentShares) {
    const v = state.market.segmentShares[segId]?.[r.id];
    if (v !== undefined && v > 0) shareBySegment[segId] = v;
  }
  const moves: RivalMove[] = [];
  const all = state.rivalActivity.moves;
  for (let k = all.length - 1; k >= 0 && moves.length < RIVAL_MOVES_SHOWN; k--) {
    const m = all[k] as RivalMove;
    if (m.rivalId === r.id) moves.push(m);
  }
  const acquiredByName =
    r.acquiredBy === null ? null : r.acquiredBy === PLAYER_ID ? state.company.name : (state.rivals.find((x) => x.id === r.acquiredBy)?.name ?? r.acquiredBy);
  return {
    id: r.id,
    name: r.name,
    archetype: r.archetype,
    label: def?.label ?? r.archetype,
    blurb: def?.blurb ?? '',
    status: r.status,
    foundedTick: r.foundedTick,
    endedTick: r.endedTick,
    acquiredByName,
    cash: r.cash,
    cashBand: cashBandOf(r, state.world.era, c),
    runwayWeeks: rivalRunway(r),
    // M29 E12: a rival that is out of business has no revenue or value (the sim keeps the last marks; the view does not).
    valuation: r.status === 'active' ? r.valuation : 0,
    revenue: r.status === 'active' ? r.revenueEma : 0,
    spend: r.spend.total,
    liveProducts: r.products.filter((p) => p.status === 'live').length,
    products: r.products.map((p) => productView(state, p, c)),
    shareBySegment,
    threat: threatOf(state, r, c),
    grudge: r.grudge,
    stats: r.stats,
    recentMoves: moves,
  };
}

/** Every rival: active ones first (by threat score, highest first), then the dead and acquired (latest first). */
export function rivalList(state: GameState, ctx?: ReadCtx): RivalView[] {
  const c = ctxOf(state, ctx);
  const views = state.rivals.map((r) => rivalView(state, r, c));
  return views.sort((a, b) => {
    const aa = a.status === 'active' ? 0 : 1;
    const bb = b.status === 'active' ? 0 : 1;
    if (aa !== bb) return aa - bb;
    if (aa === 0) return b.threat.score - a.threat.score || (a.id < b.id ? -1 : 1);
    return (b.endedTick ?? 0) - (a.endedTick ?? 0) || (a.id < b.id ? -1 : 1);
  });
}

export type RivalSortKey = 'threat' | 'value' | 'revenue' | 'name';

/** Re-order a rival list: active rivals first in the chosen order (ties by id), then the dead and acquired as in `rivalList`. */
export function sortRivalViews(list: readonly RivalView[], key: RivalSortKey): RivalView[] {
  if (key === 'threat') return [...list];
  const cmp = (a: RivalView, b: RivalView): number => {
    const d =
      key === 'value' ? b.valuation - a.valuation : key === 'revenue' ? b.revenue - a.revenue : a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    return d || (a.id < b.id ? -1 : 1);
  };
  const active = list.filter((r) => r.status === 'active').sort(cmp);
  return [...active, ...list.filter((r) => r.status !== 'active')];
}

export interface PoachThreatPreview {
  /** Grudge points the poach adds (balance.rivals.grudge.poach, capped at grudgeMax). */
  grudgeDelta: number;
  grudgeBefore: number;
  grudgeAfter: number;
  threatBefore: RivalThreat;
  threatAfter: RivalThreat;
  /** 1-based position among active rivals by threat, before and after. */
  rankBefore: number;
  rankAfter: number;
  activeCount: number;
}

/** What poaching from this rival does to its grudge and threat score (before you confirm). Null if it is not active. */
export function poachThreatPreview(state: GameState, rivalId: string, ctx?: ReadCtx): PoachThreatPreview | null {
  const c = ctxOf(state, ctx);
  const r = state.rivals.find((x) => x.id === rivalId);
  if (!r || r.status !== 'active') return null;
  const after: RivalState = { ...r, grudge: clampGrudge(r.grudge + c.balance.rivals.grudge.poach, c.balance.rivals) };
  const threatBefore = threatOf(state, r, c);
  const threatAfter = threatOf(state, after, c);
  const others = state.rivals.filter((x) => x.status === 'active' && x.id !== r.id).map((x) => ({ id: x.id, score: threatOf(state, x, c).score }));
  const rank = (score: number): number => 1 + others.filter((o) => o.score > score || (o.score === score && o.id < r.id)).length;
  return {
    grudgeDelta: after.grudge - r.grudge,
    grudgeBefore: r.grudge,
    grudgeAfter: after.grudge,
    threatBefore,
    threatAfter,
    rankBefore: rank(threatBefore.score),
    rankAfter: rank(threatAfter.score),
    activeCount: others.length + 1,
  };
}

export interface RivalValuationParts {
  /** Weekly revenue EMA, yearly revenue, and the multiple's factors (rivals.md §3.9; finance.md §3 7d). */
  weeklyRevenue: number;
  annualRevenue: number;
  growth: number;
  growthAdj: number;
  investorRep: number;
  repAdj: number;
  netMargin: number;
  marginAdj: number;
  /** Market mood (world.macro.valuation). */
  macro: number;
  baseMultiple: number;
  multiple: number;
  /** annualRevenue × multiple. */
  revenueValue: number;
  floor: number;
  /** Which term sets the operating value: the revenue multiple, the floor, or (when even cash is tiny) the minimum value. */
  basis: 'revenue' | 'floor' | 'minimum';
  cash: number;
  debt: number;
  fundamental: number;
  /** Your company value and this rival's value as a multiple of it (null while you are worth nothing). */
  playerValue: number;
  ratioToPlayer: number | null;
}

/** The inputs the rivals system feeds `valuationOf` (end of its step), reproduced from the state. Null for an unknown rival. */
export function rivalValuationParts(state: GameState, rivalId: string, ctx?: ReadCtx): RivalValuationParts | null {
  const r = state.rivals.find((x) => x.id === rivalId);
  if (!r) return null;
  const c = ctxOf(state, ctx);
  const netMargin = r.revenueEma > 0 ? (r.revenueEma - r.cogsEma - r.spend.total) / r.revenueEma : 0;
  const input: ValuationInput = {
    revenueEma: r.revenueEma,
    revQ: r.revQ,
    // The rivals step that marked r.valuation ran at the previous tick.
    quarterFrac: quarterFracOf(state.tick - 1, c.balance),
    investorRep: r.reputation.investor,
    netMargin,
    cash: r.cash,
    debt: 0,
    techs: r.purchasedCount,
    liveProducts: r.products.filter((p) => p.status === 'live').length,
  };
  const macro = macroValuationOf(state);
  const v = valuationOf(input, state.world.era, macro, c.balance);
  const revenueValue = v.annualRevenue * v.multiple;
  const basis = v.fundamental <= c.balance.finance.minValue && Math.max(v.floor, revenueValue) + v.netCash < c.balance.finance.minValue ? 'minimum' : v.floor > revenueValue ? 'floor' : 'revenue';
  const playerValue = playerValuation(state);
  return {
    weeklyRevenue: r.revenueEma,
    annualRevenue: v.annualRevenue,
    growth: v.growth,
    growthAdj: v.growthAdj,
    investorRep: r.reputation.investor,
    repAdj: v.repAdj,
    netMargin,
    marginAdj: v.marginAdj,
    macro,
    baseMultiple: c.balance.finance.baseMultiple,
    multiple: v.multiple,
    revenueValue,
    floor: v.floor,
    basis,
    cash: r.cash,
    debt: 0,
    fundamental: v.fundamental,
    playerValue,
    ratioToPlayer: playerValue > 0 ? v.fundamental / playerValue : null,
  };
}

export function rivalDetail(state: GameState, rivalId: string, ctx?: ReadCtx): RivalView | null {
  const r = state.rivals.find((x) => x.id === rivalId);
  return r ? rivalView(state, r, ctxOf(state, ctx)) : null;
}

export interface RivalMoveView extends RivalMove {
  rivalName: string;
}

/** The moves feed, newest first (optionally filtered by kind). */
export function rivalMoves(state: GameState, limit = 20, kinds: readonly RivalMoveKind[] | null = null): RivalMoveView[] {
  const out: RivalMoveView[] = [];
  const all = state.rivalActivity.moves;
  for (let k = all.length - 1; k >= 0 && out.length < limit; k--) {
    const m = all[k] as RivalMove;
    if (kinds && !kinds.includes(m.kind)) continue;
    out.push({ ...m, rivalName: state.rivals.find((r) => r.id === m.rivalId)?.name ?? m.rivalId });
  }
  return out;
}

export interface OfferChoiceView {
  index: number;
  label: string;
  tooltip: string;
  available: boolean;
  /** Why not (null when available). */
  reason: string | null;
  /** Direct $ effect of the choice's cash effects (difficulty-scaled; chance branches excluded). */
  cashHint: number;
  /** Computed effect lines, the same ones an event dialog shows (M29 E5): equity worth, the technology given, the star's pay. */
  previews: string[];
}

export interface PendingOfferView {
  /** Event instance id (answer with `respondToOffer` or, while pending, `resolveEvent`). */
  id: string;
  kind: RivalOfferKind;
  eventId: string;
  rivalId: string;
  rivalName: string;
  title: string;
  text: string;
  amount: number;
  /** Tick it was queued. */
  tick: number;
  /** It is the pending event (else still in the queue behind it). */
  pending: boolean;
  /** Pending: weeks until choice 0 is applied automatically. Queued: weeks until it is dropped unanswered. */
  weeksLeft: number;
  choices: OfferChoiceView[];
}

/** Rival offers waiting for `respondToOffer` (the pending event first, then the queue). */
export function pendingOffers(state: GameState, ctx?: ReadCtx): PendingOfferView[] {
  const c = ctxOf(state, ctx);
  const out: PendingOfferView[] = [];
  const pendingId = state.events.pending?.id ?? null;
  for (const o of waitingOffers(state.events)) {
    const ev = eventById(c.data, o.eventId);
    const kind = offerKindOf(o.eventId);
    if (!ev || !kind || o.params.rivalId === null) continue;
    const isPending = o.id === pendingId && state.events.pending !== null;
    const until = isPending ? (state.events.pending?.autoResolveTick ?? state.tick) : (o.expiresTick ?? state.tick);
    out.push({
      id: o.id,
      kind,
      eventId: o.eventId,
      rivalId: o.params.rivalId,
      rivalName: state.rivals.find((r) => r.id === o.params.rivalId)?.name ?? o.params.rivalId,
      title: ev.title,
      text: renderEventText(ev.text, state, o.params),
      amount: o.params.amount ?? 0,
      tick: o.queuedTick,
      pending: isPending,
      weeksLeft: Math.max(0, until - state.tick),
      choices: ev.choices.map((ch, index) => {
        const st = choiceStatus(state, ch, o.params, c);
        return {
          index,
          label: scaleTextFigures(renderEventText(ch.label, state, o.params), ch.effects, state, o.params, c),
          tooltip: scaleTextFigures(renderEventText(ch.tooltip, state, o.params), ch.effects, state, o.params, c),
          available: st.available,
          reason: st.reason,
          cashHint: choiceCashHint(state, ch, o.params, c),
          previews: choicePreview(state, ch.effects, o.params, c),
        };
      }),
    });
  }
  return out;
}

/** M39 D (m39-living-market.md §D UI): a rival entry announced against one of the player's products. */
export interface FollowThreatView {
  rivalId: string;
  rivalName: string;
  /** The rival's entry (a fast follow) and whether it already shipped. */
  entryId: string;
  live: boolean;
  /** Weeks until it may ship (0 once live or past its ready tick). */
  weeksLeft: number;
  /** The player locked the channel against it (no launch buzz; the product's edge runs from its launch). */
  locked: boolean;
}

/**
 * Announced fast follows by player product id ("Ditto Game ships in ~19 weeks" on the product card; the designer's
 * RIVALS column counts entries in development). Read-only.
 */
export function followThreats(state: GameState): Map<string, FollowThreatView[]> {
  const out = new Map<string, FollowThreatView[]>();
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) {
      if (p.followOf === null) continue;
      const v: FollowThreatView = {
        rivalId: r.id,
        rivalName: r.name,
        entryId: p.id,
        live: p.status === 'live',
        weeksLeft: p.status === 'live' ? 0 : Math.max(0, p.readyTick - state.tick),
        locked: p.followLocked,
      };
      const list = out.get(p.followOf);
      if (list) list.push(v);
      else out.set(p.followOf, [v]);
    }
  }
  return out;
}
