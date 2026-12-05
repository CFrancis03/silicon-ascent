// Numbers quoted in Help → Learn text (docs/specs/tutorial.md §7). Glossary entries and screen guides never
// hard-code a tunable number: they write a `{key}` placeholder and the UI replaces it with LEARN_VALUES[key].
// Every value is read from BALANCE here, so retuning balance.ts updates the help text with no copy edit.
// Values are display-ready strings (percentages already × 100, no unit). Base values only: difficulty and
// modifiers can shift some of them in play, which is why the copy says "about" where that matters.
import { dateOfTick } from '../sim/calendar';
import { BALANCE } from './balance';

const pct = (fraction: number): string => String(Math.round(fraction * 100));

export const LEARN_VALUES = {
  startYear: String(BALANCE.time.epoch.year),
  endYear: String(dateOfTick(BALANCE.time.endTick, BALANCE.time.epoch).year),
  eraCount: String(BALANCE.world.eraCount),
  bankruptWeeks: String(BALANCE.economy.bankruptWeeks),
  hireRampWeeks: String(BALANCE.economy.rampWeeks),
  refocusRampWeeks: String(BALANCE.economy.refocusRampWeeks),
  rampOutputPct: pct(BALANCE.economy.rampMult),
  crunchOutputPct: pct(BALANCE.economy.crunchOutput - 1),
  burnoutLeaveWeeks: String(BALANCE.economy.burnoutLeaveWeeks),
  qualityMin: String(BALANCE.products.qualityMin),
  qualityMax: String(BALANCE.products.qualityMax),
  termSheetWeeks: String(BALANCE.finance.termSheetWeeks),
  controlEquityPct: pct(BALANCE.finance.controlEquity),
  copyWeeks: String(BALANCE.rivals.copyWeeks),
  eventAutoWeeks: String(BALANCE.events.autoResolveWeeks),
  founderBonusCapPct: pct(BALANCE.meta.totalCap),
  dominanceSharePct: pct(BALANCE.victory.dominance.share),
  dominanceSegments: String(BALANCE.victory.dominance.segments),
} as const satisfies Record<string, string>;

export type LearnValueKey = keyof typeof LEARN_VALUES;

/**
 * Placeholder syntax in Learn text: `{key}` with key a LearnValueKey. The validator and the UI share this.
 * Global flag: use it with `String.prototype.replace` / `matchAll`, not `test` / `exec` (stateful lastIndex).
 * Fill: `text.replace(LEARN_PLACEHOLDER, (_, k: LearnValueKey) => LEARN_VALUES[k])`.
 */
export const LEARN_PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
