// Modifier machinery (docs/specs/research.md §2). Owned-tech and doctrine `modifier` effects are folded
// into one table per ModifierKey, cached in `state.research.modifiers` and recomputed only when the set
// of owned nodes changes (acquisition, load). Every system reads modifiers through `mod(state, key)`.
import * as typesModule from './types';
import type { ActiveModifier, Effect, GameState, ModifierKey, ModifierTable } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { MODIFIER_KEYS, MODIFIER_KINDS } = typesModule;

/** Neutral value of a key: 1 for 'mul' keys, 0 for 'add' keys. */
export function neutralOf(key: ModifierKey): number {
  return MODIFIER_KINDS[key] === 'mul' ? 1 : 0;
}

/** A table with every key at its neutral value. */
export function neutralModifiers(): ModifierTable {
  const out = {} as ModifierTable;
  for (const key of MODIFIER_KEYS) out[key] = neutralOf(key);
  return out;
}

/**
 * Folds the `modifier` effects of every given effect list into a fresh table. 'mul' keys multiply,
 * 'add' keys sum. An effect whose op disagrees with its key's kind is applied by the key's kind (the
 * validator rejects such content; folding stays total so a bad save can't crash the sim). Unknown keys
 * (content from a newer build) are ignored.
 */
export function foldModifiers(effectLists: Iterable<readonly Effect[]>): ModifierTable {
  const out = neutralModifiers();
  for (const effects of effectLists) {
    for (const effect of effects) {
      if (effect.kind !== 'modifier') continue;
      const kind = MODIFIER_KINDS[effect.key] as (typeof MODIFIER_KINDS)[ModifierKey] | undefined;
      if (kind === undefined) continue;
      out[effect.key] = kind === 'mul' ? out[effect.key] * effect.value : out[effect.key] + effect.value;
    }
  }
  return out;
}

/** Combined modifier value M(key) from a cached table (neutral if the key is missing). */
export function modOf(table: Readonly<Partial<ModifierTable>>, key: ModifierKey): number {
  const v = table[key];
  return v === undefined ? neutralOf(key) : v;
}

/**
 * M(key): the player's combined modifier. `research.modifiers` already holds the owned techs and doctrines
 * combined with the timed event modifiers (`events.tempMods`, events-eras.md §2): it is rebuilt whenever
 * either changes, so systems that read the table directly see the same values as `mod`.
 */
export function mod(state: GameState, key: ModifierKey): number {
  return modOf(state.research.modifiers, key);
}

/** Folds timed event modifiers into a partial table holding only the keys they touch ('mul' multiply, 'add' sum). */
export function foldActiveMods(active: readonly ActiveModifier[]): Partial<ModifierTable> {
  const out: Partial<ModifierTable> = {};
  for (const m of active) {
    const kind = MODIFIER_KINDS[m.key] as (typeof MODIFIER_KINDS)[ModifierKey] | undefined;
    if (kind === undefined) continue;
    const prev = out[m.key] ?? neutralOf(m.key);
    out[m.key] = kind === 'mul' ? prev * m.value : prev + m.value;
  }
  return out;
}

/** `base` combined with `temp` per key kind; returns `base` itself when `temp` is empty. */
export function combineModifiers(base: ModifierTable, temp: Readonly<Partial<ModifierTable>>): ModifierTable {
  let out: ModifierTable | null = null;
  for (const key in temp) {
    const k = key as ModifierKey;
    const v = temp[k];
    if (v === undefined || MODIFIER_KINDS[k] === undefined) continue;
    out ??= { ...base };
    out[k] = MODIFIER_KINDS[k] === 'mul' ? out[k] * v : out[k] + v;
  }
  return out ?? base;
}
