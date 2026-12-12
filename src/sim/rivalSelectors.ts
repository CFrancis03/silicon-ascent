// Rival selectors (docs/specs/rivals.md §5): the rival list and detail for the Rivals UI and the bots,
// the recent-moves feed, and the pending rival offers as decisions. Read-only; no randomness.
import { runDifficulty } from './easeIn';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { PLAYER_ID, contentIndex, isLiveStage } from './products';
import { choiceCashHint, choiceStatus, eventById, renderEventText } from './events';
import type { ReadCtx } from './events';
import { offerKindOf, waitingOffers } from './rivalOffers';
import { eraScale } from './scale';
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
    valuation: r.valuation,
    revenue: r.revenueEma,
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
          label: renderEventText(ch.label, state, o.params),
          tooltip: renderEventText(ch.tooltip, state, o.params),
          available: st.available,
          reason: st.reason,
          cashHint: choiceCashHint(state, ch, o.params, c),
        };
      }),
    });
  }
  return out;
}
