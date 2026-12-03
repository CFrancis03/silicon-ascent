// Validator-side facts about modifier keys: which direction is "good" for the player and the allowed
// ranges. The set of keys and their kinds (mul/add) come from the sim (single source of truth).
import { MODIFIER_GOOD_DIRECTION, MODIFIER_KINDS } from '../../src/sim/types/modifiers';
import type { ModifierKey } from '../../src/sim/types/modifiers';

/** +1: a higher value is better for the owner; -1: a lower value is better (the sim's table: events scale harmful ones). */
export const GOOD_DIRECTION: Record<ModifierKey, 1 | -1> = MODIFIER_GOOD_DIRECTION;

/** Allowed range and minimum meaningful magnitude for 'add' keys. */
export const ADD_BOUNDS: Partial<Record<ModifierKey, { min: number; max: number; step: number }>> = {
  moraleTarget: { min: -10, max: 10, step: 2 },
  managerSpan: { min: -3, max: 6, step: 1 },
  candidateSkill: { min: -15, max: 15, step: 3 },
  qualityBonus: { min: -10, max: 10, step: 2 },
  observedDiscount: { min: 0, max: 0.3, step: 0.05 },
  moonshotChance: { min: -0.1, max: 0.2, step: 0.03 },
  researchSlots: { min: 0, max: 2, step: 1 },
  brandConsumer: { min: -0.5, max: 0.5, step: 0.05 },
  brandEnterprise: { min: -0.5, max: 0.5, step: 0.05 },
  platformFee: { min: -0.2, max: 0.2, step: 0.03 },
};

export const MUL_RANGE = { min: 0.5, max: 2.0 } as const;
/** A 'mul' value closer to 1 than this is filler ("+2%"). */
export const MUL_MIN_DELTA = 0.05;

export const isModifierKey = (key: string): key is ModifierKey => Object.hasOwn(MODIFIER_KINDS, key);
export const kindOf = (key: ModifierKey): 'mul' | 'add' => MODIFIER_KINDS[key];

/** 'good' | 'bad' | 'neutral' for a modifier effect, judged per key. */
export function judge(key: ModifierKey, op: 'add' | 'mul', value: number): 'good' | 'bad' | 'neutral' {
  const delta = op === 'mul' ? value - 1 : value;
  if (Math.abs(delta) < 1e-12) return 'neutral';
  return (delta > 0) === (GOOD_DIRECTION[key] > 0) ? 'good' : 'bad';
}
