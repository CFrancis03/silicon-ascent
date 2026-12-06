// Best-case modifier stacks per key (tech-tree-v2.md §5 row 8, STACK_CAP). Pure functions of the tree.
import type { DoctrineGroup, TechNode } from '../../src/sim/types/content';
import type { ModifierKey } from '../../src/sim/types/modifiers';
import { isModifierKey, judge, kindOf } from './modifierMeta';

/**
 * Best-case stack size per modifier key. For 'mul' keys: |ln s| where s is the product of every beneficial value
 * (non-moonshot nodes; for each doctrine group only the most beneficial option counts). For 'add' keys: the sum
 * of beneficial |values| (same rules). Harmful terms are ignored: this is the ceiling a perfect build could reach.
 */
export function stackProfile(
  nodes: readonly TechNode[],
  groups: readonly DoctrineGroup[],
  include: (n: TechNode) => boolean = () => true,
): Partial<Record<ModifierKey, number>> {
  const total: Partial<Record<ModifierKey, number>> = {};
  const groupBest = new Map<string, Partial<Record<ModifierKey, number>>>();
  const magnitude = (key: ModifierKey, op: 'add' | 'mul', value: number): number => (op === 'mul' ? Math.abs(Math.log(value)) : Math.abs(value));
  for (const n of nodes) {
    if (n.type === 'moonshot' || !include(n)) continue;
    for (const e of n.effects) {
      if (e.kind !== 'modifier' || !isModifierKey(e.key)) continue;
      if (e.op !== kindOf(e.key) || !(e.value > 0)) continue;
      if (judge(e.key, e.op, e.value) !== 'good') continue;
      const m = magnitude(e.key, e.op, e.value);
      if (n.type === 'doctrine' && n.doctrineGroup !== null) {
        const best = groupBest.get(n.doctrineGroup) ?? {};
        best[e.key] = Math.max(best[e.key] ?? 0, m);
        groupBest.set(n.doctrineGroup, best);
      } else {
        total[e.key] = (total[e.key] ?? 0) + m;
      }
    }
  }
  void groups;
  for (const best of groupBest.values()) {
    for (const [k, v] of Object.entries(best) as [ModifierKey, number][]) total[k] = (total[k] ?? 0) + v;
  }
  return total;
}
