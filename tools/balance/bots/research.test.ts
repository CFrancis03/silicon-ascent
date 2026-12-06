import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import type { TechNode } from '../../../src/sim';
import { fillerUsefulSet } from './research';

// Filler eligibility (bots.md §2.1 "no builder sits idle", M15): tech nodes that lead to nothing the archetype can use
// are not bought as filler, because every purchase raises the cost of all later research.
describe('fillerUsefulSet', () => {
  const byId = new Map(gameData.techTree.map((n) => [n.id, n]));
  const compCats = new Map(gameData.components.map((c) => [c.id, c.categories]));

  it('keeps every non-tech node, every unlock of the archetype’s categories and all their prerequisites', () => {
    for (const a of gameData.archetypes) {
      const set = fillerUsefulSet(gameData, a.id);
      const must: TechNode[] = gameData.techTree.filter(
        (n) =>
          n.type !== 'tech' ||
          n.effects.some(
            (e) =>
              (e.kind === 'unlockCategory' && a.categories.includes(e.categoryId)) ||
              (e.kind === 'unlockComponent' && (compCats.get(e.componentId) ?? []).some((c) => a.categories.includes(c))) ||
              e.kind === 'unlockFeature',
          ),
      );
      for (const n of must) {
        expect(set.has(n.id), `${a.id}: ${n.id}`).toBe(true);
        for (const p of [...n.prereqs.all, ...n.prereqs.any]) expect(set.has(p), `${a.id}: ${p} (prereq of ${n.id})`).toBe(true);
      }
    }
  });

  it('drops only tech leaves that unlock nothing the archetype uses, and drops some for every archetype', () => {
    for (const a of gameData.archetypes) {
      const set = fillerUsefulSet(gameData, a.id);
      const dropped = gameData.techTree.filter((n) => !set.has(n.id));
      expect(dropped.length, a.id).toBeGreaterThan(0);
      for (const n of dropped) {
        expect(n.type, n.id).toBe('tech');
        for (const e of n.effects) {
          expect(e.kind === 'modifier' || e.kind === 'unlockFeature', `${a.id}: ${n.id}`).toBe(false);
          if (e.kind === 'unlockCategory') expect(a.categories, n.id).not.toContain(e.categoryId);
          if (e.kind === 'unlockBusinessModel') expect(a.models, n.id).not.toContain(e.model);
        }
        // Not a prerequisite of anything kept.
        for (const k of set) {
          const kn = byId.get(k);
          if (kn) expect([...kn.prereqs.all, ...kn.prereqs.any], `${a.id}: ${n.id} is a prereq of ${k}`).not.toContain(n.id);
        }
      }
    }
  });

  it('an unknown archetype keeps every node, and the result is cached per content object', () => {
    expect(fillerUsefulSet(gameData, 'no_such_archetype').size).toBe(gameData.techTree.length);
    expect(fillerUsefulSet(gameData, 'enterprise_saas')).toBe(fillerUsefulSet(gameData, 'enterprise_saas'));
  });
});
