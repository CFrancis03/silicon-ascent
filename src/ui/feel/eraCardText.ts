import { categories } from '../../data/categories';
import { eras } from '../../data/eras';
import { eraCostRamp } from '../../sim';
import type { GameState } from '../../sim';
import { formatMonthYear } from '../format';

export interface EraCardText {
  eraNumber: number;
  eraCount: number;
  name: string;
  year: string;
  /** At most 3 short lines (12 words each). */
  lines: string[];
}

const list = (names: string[], max = 3): string => (names.length > max ? `${names.slice(0, max).join(', ')} and more` : names.join(', '));

/** Text for the era-change card: new categories, the cost ramp, what ends. */
export function eraCardText(g: GameState): EraCardText {
  const era = g.world.era;
  const def = eras.find((e) => e.era === era);
  const lines: string[] = [];
  const fresh = categories.filter((c) => c.eraFrom === era).map((c) => c.name);
  if (fresh.length > 0) lines.push(`New: ${list(fresh)}.`);
  const ramp = eraCostRamp(g, era);
  if (ramp.ratio > 1.005) {
    const pay = ramp.step > 1.005 ? `Pay +${String(Math.round((ramp.step - 1) * 100))}% over ${String(ramp.rampWeeks)} weeks` : 'Pay level';
    lines.push(`${pay}; costs end x${ramp.ratio.toFixed(1)} higher.`);
  }
  const ending = categories.filter((c) => c.eraTo === era - 1).map((c) => c.name);
  if (ending.length > 0) lines.push(`Ending: ${list(ending)}.`);
  return { eraNumber: era, eraCount: eras.length, name: def?.name ?? `Era ${String(era)}`, year: formatMonthYear(g.tick), lines: lines.slice(0, 3) };
}
