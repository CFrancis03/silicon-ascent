// Help → Learn text helpers: placeholder filling and glossary lookup (shared by Term, Help and tests).
import { LEARN_PLACEHOLDER, LEARN_VALUES, glossary } from '../data';
import type { GlossaryEntry, LearnValueKey } from '../data';

const INDEX: ReadonlyMap<string, GlossaryEntry> = new Map(glossary.map((g) => [g.id, g]));

/** Learn text with its `{key}` placeholders filled from LEARN_VALUES. */
export function fillLearn(text: string): string {
  return text.replace(LEARN_PLACEHOLDER, (whole, k: string) => (Object.hasOwn(LEARN_VALUES, k) ? LEARN_VALUES[k as LearnValueKey] : whole));
}

export function glossaryEntry(id: string): GlossaryEntry | undefined {
  return INDEX.get(id);
}

