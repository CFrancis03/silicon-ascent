// M29 fix C (L9, L10, E7): Dashboard alerts about the product line and the victory holds. Pure over game state.
import { ALERTS } from '../data/balance';
import { gameData } from '../data';
import { categoryInEra, eraOutlook, isLiveStage, victoryPaths } from '../sim';
import type { Alert, GameState, VictoryPath } from '../sim';
import { fmtMoney } from './format';
import { PATH_LABEL } from './pathLabels';

const list = (xs: readonly string[], max = 3): string => {
  const shown = xs.slice(0, max).join(', ');
  return xs.length > max ? `${shown} and ${String(xs.length - max)} more` : shown;
};

/** L9: most of the live product line reads Decline. */
export function declineAlert(g: GameState): Alert | null {
  const live = g.products.filter((p) => isLiveStage(p.stage));
  const decline = live.filter((p) => p.stage === 'decline');
  const K = ALERTS.m29;
  if (decline.length < K.declineMin || decline.length / live.length < K.declineShare) return null;
  const oldest = [...decline].sort((a, b) => (a.launchedTick ?? 0) - (b.launchedTick ?? 0)).map((p) => p.name);
  const rev = decline.reduce((t, p) => t + p.last.revenue + p.last.feeRevenue, 0);
  return {
    id: 'portfolio-decline',
    level: 'warn',
    text: `${String(decline.length)} of your ${String(live.length)} live products are in Decline (${fmtMoney(rev)}/wk of revenue, oldest: ${list(oldest)}). Stale or outclassed products lose users and segment share: ship an update or a new version.`,
  };
}

/** E7: products whose category stops selling with the next era, and how soon that can be. */
export function categoryEndAlert(g: GameState): Alert | null {
  const era = g.world.era;
  const out = eraOutlook(g);
  if (out.nextName === null || out.weeksToEarliest > ALERTS.m29.categoryEndLeadWeeks) return null;
  const hit = new Map<string, { name: string; products: string[]; rev: number }>();
  for (const p of g.products) {
    if (!isLiveStage(p.stage)) continue;
    const cat = gameData.categories.find((c) => c.id === p.categoryId);
    if (!cat || !categoryInEra(cat, era) || categoryInEra(cat, era + 1)) continue;
    const h = hit.get(cat.id) ?? { name: cat.name, products: [], rev: 0 };
    h.products.push(p.name);
    h.rev += p.last.revenue + p.last.feeRevenue;
    hit.set(cat.id, h);
  }
  if (hit.size === 0) return null;
  const cats = [...hit.values()];
  const when = out.weeksToEarliest > 0 ? `as soon as ${out.earliest ?? 'the window opens'} (${String(out.weeksToEarliest)} weeks), by ${out.latest ?? 'the latest date'} at the latest` : `any week now (by ${out.latest ?? 'the latest date'} at the latest)`;
  const what = cats.map((c) => `${c.name} (${list(c.products, 2)}, ${fmtMoney(c.rev)}/wk)`).join('; ');
  return {
    id: 'category-ends',
    level: 'warn',
    text: `${out.nextName} can arrive ${when}, and then nobody buys ${what}. Build a replacement in a category that continues, or accept the loss.`,
  };
}

/** What happens when a hold's condition lapses (M35: the Dominance clock slows, then drains; the others restart). */
function lapseText(path: VictoryPath): string {
  return path === 'dominance' ? 'If it slips the clock slows, then drains' : 'If the condition lapses the count restarts';
}

/** L10: a victory hold is running (it started, and is not over): which path, how far, how long it lasts. */
export function holdAlerts(g: GameState): Alert[] {
  const v = g.victory;
  if (!(v.dominanceWeeks > 0 || v.legacyWeeks > 0 || v.marketCapWeeks > 0)) return [];
  const out: Alert[] = [];
  const wpy = 52;
  for (const p of victoryPaths(g)) {
    if (p.path === 'moonshot' || !p.holding || p.weeks <= 0 || p.holdWeeks <= 0) continue;
    const left = Math.max(0, p.holdWeeks - p.weeks);
    out.push({
      id: `victory-hold-${p.path}`,
      level: 'warn',
      text: `${PATH_LABEL[p.path]} hold under way: ${String(p.weeks)} of ${String(p.holdWeeks)} weeks (${(p.holdWeeks / wpy).toFixed(1)} years in all, ${String(left)} weeks to go). ${lapseText(p.path)}; rivals turn aggressive as you near the end.`,
    });
  }
  return out;
}

/** The one-time notices at the weeks a hold starts and a dominated segment is lost (UI toast and Dashboard note). */
export function victoryNotices(prev: GameState, next: GameState): { id: string; text: string }[] {
  if (next.status !== 'running') return [];
  const out: { id: string; text: string }[] = [];
  const a = prev.victory;
  const b = next.victory;
  const starts: ['dominance' | 'legacy' | 'marketCap', number, number][] = [
    ['dominance', a.dominanceWeeks, b.dominanceWeeks],
    ['legacy', a.legacyWeeks, b.legacyWeeks],
    ['marketCap', a.marketCapWeeks, b.marketCapWeeks],
  ];
  if (starts.some(([, x, y]) => x === 0 && y > 0)) {
    for (const p of victoryPaths(next)) {
      const s = starts.find(([k]) => k === p.path);
      if (s && s[1] === 0 && s[2] > 0 && p.holdWeeks > 0 && (p.path !== 'dominance' || p.holding)) {
        out.push({
          id: `hold-start-${p.path}`,
          text: `${PATH_LABEL[p.path]} condition met: the hold has started and lasts ${String(p.holdWeeks)} weeks (${(p.holdWeeks / 52).toFixed(1)} years). Keep it up to win; ${lapseText(p.path).toLowerCase()}.`,
        });
      }
    }
  }
  const lost = a.dominated.filter((id) => !b.dominated.includes(id));
  if (lost.length > 0) {
    const names = lost.map((id) => gameData.segments.find((s) => s.id === id)?.name ?? id);
    out.push({
      id: 'dominance-lost',
      text: `You no longer dominate ${list(names)}: your share fell under the Dominance bar there (${String(b.dominated.length)} ${b.dominated.length === 1 ? 'segment' : 'segments'} still held). Check Market for who took it.`,
    });
  }
  return out;
}
