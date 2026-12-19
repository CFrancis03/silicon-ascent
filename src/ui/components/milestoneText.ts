// "Next goals" progress line (playtest #15): plain progress against the era target, with the raw numbers left to a tooltip.
import type { VictoryPath } from '../../sim';
import { pluralize } from '../format';

const METRIC: Record<VictoryPath, string> = {
  marketCap: 'Market cap',
  dominance: 'Segments led',
  legacy: 'Legacy',
  moonshot: 'Research',
};

/** "Research: 14% of target · hold 13 weeks", or "... · held 5 of 13 weeks" once the clock has started. */
export function goalProgressText(path: VictoryPath, value: number, target: number, held: number, holdWeeks: number): string {
  const pct = target > 0 ? Math.max(0, Math.round((value / target) * 100)) : 0;
  const hold = held > 0 ? `held ${String(held)} of ${pluralize(holdWeeks, 'week')}` : `hold ${pluralize(holdWeeks, 'week')}`;
  return `${METRIC[path]}: ${pct >= 100 ? 'target met' : `${String(pct)}% of target`} · ${hold}`;
}
