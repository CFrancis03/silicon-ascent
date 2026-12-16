// L7: Legacy's main lever. "Third-party share" is the part of the revenue earned on YOUR platforms that is not your own
// products. Your own live apps on your own live platforms count against it, so retiring one raises the share.
// Pure and display only; it mirrors the sim's legacyRevenue (src/sim/systems/victory.ts) over game state.
import { PLAYER_ID, isLiveStage, legacyBars } from '../sim';
import type { GameState } from '../sim';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { fmtMoney, fmtPct } from './format';

export interface OwnApp {
  id: string;
  name: string;
  platformName: string;
  /** $/week it earns on your platform. */
  revenue: number;
}

export interface LegacyLever {
  /** $/week earned by all products on your platforms. */
  onPlatform: number;
  /** Part of it earned by other companies. */
  thirdParty: number;
  /** thirdParty / onPlatform (the instant figure; the bar tracks a smoothed value). */
  thirdFrac: number;
  /** The third-party share the path needs (0 = no such bar applies). */
  target: number;
  ownApps: OwnApp[];
  own: number;
  /** Weight of your own apps toward the ecosystem bar (Integrated Legacy), 0 otherwise. */
  firstPartyWeight: number;
}

function hostOf(ps: readonly GameState["products"][number][], p: GameState["products"][number]): GameState["products"][number] | undefined {
  return p.platformId === null ? undefined : ps.find((h) => h.id === p.platformId);
}

export function legacyLever(g: GameState): LegacyLever {
  const onPlatform = g.market.hostedRevenue[PLAYER_ID] ?? 0;
  const ownApps: OwnApp[] = [];
  for (const p of g.products) {
    if (p.platformId === null || !isLiveStage(p.stage)) continue;
    const host = hostOf(g.products, p);
    if (host && isLiveStage(host.stage)) ownApps.push({ id: p.id, name: p.name, platformName: host.name, revenue: p.last.revenue });
  }
  const own = Math.min(ownApps.reduce((a, x) => a + x.revenue, 0), onPlatform);
  const thirdParty = Math.max(0, onPlatform - own);
  const bars = legacyBars(g, BALANCE, DIFFICULTY[g.difficulty]);
  return {
    onPlatform,
    thirdParty,
    thirdFrac: thirdParty / Math.max(1, onPlatform),
    target: bars.minThirdParty,
    ownApps,
    own,
    firstPartyWeight: bars.firstPartyWeight,
  };
}

export interface RetireLegacyEffect {
  before: number;
  after: number;
  target: number;
  /** One sentence for the confirm box. */
  text: string;
}

/** What retiring `productId` does to the third-party share; null when it is not one of your apps on your own platform. */
export function retireLegacyEffect(g: GameState, productId: string): RetireLegacyEffect | null {
  const lever = legacyLever(g);
  const app = lever.ownApps.find((a) => a.id === productId);
  if (!app) return null;
  const rest = Math.max(1, lever.onPlatform - app.revenue);
  const after = lever.thirdParty / rest;
  const target = lever.target;
  const verdict =
    target > 0 ? (after >= target && lever.thirdFrac < target ? ` That clears the ${fmtPct(target, 0)} bar.` : after >= target ? '' : ` The bar needs ${fmtPct(target, 0)}.`) : '';
  const weight =
    lever.firstPartyWeight > 0 ? ` Your own software counts toward the ecosystem bar at ${fmtPct(lever.firstPartyWeight, 0)}, so retiring it also lowers that bar.` : '';
  return {
    before: lever.thirdFrac,
    after,
    target,
    text: `Legacy: this app earns ${fmtMoney(app.revenue)}/wk on your own platform ${app.platformName}, which counts against the third-party share. Retiring it moves third-party share ${fmtPct(lever.thirdFrac, 1)} -> ${fmtPct(after, 1)}.${verdict}${weight} Other companies' revenue is unchanged.`,
  };
}
