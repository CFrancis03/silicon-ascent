// M29 fix C (E4): what launching a product does to the products already on its fulfilment channel. The market shares a
// channel's capacity pro rata across every product on it, so a launch into a full channel takes sales from the others.
// Display only: a pure read of last week's channel figures and the quote's own demand estimate.
import { BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { channelGatesDemand } from './capacityExplain';
import { channelLoadFactor, channelOf, contentIndex, isLiveStage } from './products';
import { fmtMoney } from './figures';
import type { BusinessModel, Channel, DeepReadonly, GameData, GameState } from './types';

export interface LaunchImpact {
  channel: Channel;
  /** load / capacity last week (without the product) and with it once it has reached `demand`. */
  utilBefore: number;
  utilAfter: number;
  /** The channel is over capacity with the product on it. */
  full: boolean;
  /** Share of its demand the new product itself would get served (1 = all). */
  ownFill: number;
  /** Weekly revenue the other live products on the channel lose, largest first (the replaced predecessor leaves instead). */
  losses: { name: string; lost: number }[];
  lostTotal: number;
}

/**
 * `demand` is the quote's unconstrained $/week for the product (draftRevenueEstimate's last-week `demand`); `successorOf`
 * is the product it replaces (its load leaves the channel at launch). Null when the channel has room.
 */
export function launchImpact(
  state: GameState,
  categoryId: string,
  model: BusinessModel,
  demand: number,
  successorOf: string | null = null,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): LaunchImpact | null {
  const idx = contentIndex(data);
  const cat = idx.categories.get(categoryId);
  if (!cat || !(demand > 0)) return null;
  const channel = channelOf(cat, model);
  // M39 C: support is outsourced past the team, so a launch never cuts what it serves.
  if (!channelGatesDemand(channel, balance)) return null;
  const c = state.market.capacity[channel];
  if (c.cap <= 0) return null;
  const K = balance.market;
  let load = c.load;
  const others: { name: string; revenue: number }[] = [];
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    const pc = idx.categories.get(p.categoryId);
    if (!pc || channelOf(pc, p.businessModel) !== channel) continue;
    if (p.id === successorOf) load -= p.last.demand * channelLoadFactor(pc, p.businessModel, K);
    else others.push({ name: p.name, revenue: p.last.revenue });
  }
  const own = demand * channelLoadFactor(cat, model, K);
  const after = Math.max(0, load) + own;
  const utilBefore = c.load / c.cap;
  const utilAfter = after / c.cap;
  if (!(utilAfter > 1)) return null;
  const fillBefore = Math.min(1, c.cap / Math.max(1, c.load));
  const fillAfter = Math.min(1, c.cap / after);
  const cut = fillBefore > 0 ? Math.max(0, 1 - fillAfter / fillBefore) : 0;
  const losses = others
    .map((o) => ({ name: o.name, lost: o.revenue * cut }))
    .filter((o) => o.lost >= 1)
    .sort((a, b) => b.lost - a.lost);
  return { channel, utilBefore, utilAfter, full: true, ownFill: fillAfter, losses, lostTotal: losses.reduce((t, o) => t + o.lost, 0) };
}

/** The warning line for the quote and the launch button; '' when there is nothing to warn about. */
export function launchImpactText(i: LaunchImpact | null, money: (n: number) => string = fmtMoney): string {
  if (!i) return '';
  const pct = `${String(Math.round(i.utilAfter * 100))}%`;
  const own = `This product would only be served at ${String(Math.round(i.ownFill * 100))}% (its estimate is capped by ${i.channel}).`;
  if (i.losses.length === 0) return `The ${i.channel} channel would be at ${pct} of capacity with this product. ${own} Hire ${i.channel} staff first.`;
  const who = i.losses.slice(0, 3).map((l) => `${l.name} -${money(l.lost)}/wk`).join(', ');
  const more = i.losses.length > 3 ? ` and ${String(i.losses.length - 3)} more` : '';
  return `The ${i.channel} channel would be at ${pct} of capacity with this product, and every product on it is served pro rata: ${who}${more}${i.losses.length > 1 ? ` (${money(i.lostTotal)}/wk in all)` : ''}. ${own} Hire ${i.channel} staff first.`;
}
