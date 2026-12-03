// Shared money scale (architecture.md lead decision): eraScale(E) = economy.wageIndex[E] × economy.unitSizeByEra[E].
// Content and "× scale" knobs are in 1978 dollars and are multiplied by this at use.
import * as economyModule from './economy';
import type { Balance, DeepReadonly } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { eraValue } = economyModule;

export function eraScale(era: number, balance: DeepReadonly<Balance>): number {
  return eraValue(balance.economy.wageIndex, era) * eraValue(balance.economy.unitSizeByEra, era);
}
