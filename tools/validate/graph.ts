// Graph analysis over the tech tree: cycles and reachability under consistent doctrine choices.
import type { DoctrineGroup, TechNode } from '../../src/sim/types/content';

export const allPrereqs = (n: TechNode): string[] => [...n.prereqs.all, ...n.prereqs.any];

/** Returns one node-id cycle (first found) over `all ∪ any` edges, or null. Ignores dangling ids. */
export function findCycle(nodes: readonly TechNode[]): string[] | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const state = new Map<string, 0 | 1 | 2>(); // 1 = on stack, 2 = done
  const stack: string[] = [];
  const visit = (id: string): string[] | null => {
    state.set(id, 1);
    stack.push(id);
    const node = byId.get(id);
    for (const dep of node ? allPrereqs(node) : []) {
      if (!byId.has(dep)) continue;
      const s = state.get(dep);
      if (s === 1) return [...stack.slice(stack.indexOf(dep)), dep];
      if (s === undefined) {
        const found = visit(dep);
        if (found) return found;
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };
  for (const n of nodes) {
    if (state.get(n.id) === undefined) {
      const found = visit(n.id);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Fixpoint of ownable nodes. `allowed(node)` filters doctrine nodes (locked-out options never become owned).
 * A node becomes ownable when every `all` prereq and at least one `any` prereq (if any are listed) is owned.
 */
export function reachable(nodes: readonly TechNode[], allowed: (n: TechNode) => boolean = () => true): Set<string> {
  const owned = new Set<string>();
  const pool = nodes.filter(allowed);
  for (const n of pool) if (n.starting) owned.add(n.id);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of pool) {
      if (owned.has(n.id)) continue;
      if (!n.prereqs.all.every((p) => owned.has(p))) continue;
      if (n.prereqs.any.length > 0 && !n.prereqs.any.some((p) => owned.has(p))) continue;
      owned.add(n.id);
      changed = true;
    }
  }
  return owned;
}

/**
 * Union of nodes reachable under SOME consistent doctrine selection (one option per group). Only groups
 * whose options are referenced as prerequisites matter for the other nodes, so only those are enumerated;
 * the options of every other group are all allowed (nothing depends on exclusivity there).
 */
export function reachableUnderSomeDoctrines(nodes: readonly TechNode[], groups: readonly DoctrineGroup[]): Set<string> {
  const referenced = new Set(nodes.flatMap(allPrereqs));
  const relevant = groups.filter((g) => g.options.some((o) => referenced.has(o)));
  const relevantOptions = new Set(relevant.flatMap((g) => g.options));
  const union = new Set<string>();
  const chosen = new Set<string>();

  const recurse = (i: number): void => {
    if (i === relevant.length) {
      const owned = reachable(nodes, (n) => !relevantOptions.has(n.id) || chosen.has(n.id));
      for (const id of owned) union.add(id);
      return;
    }
    for (const option of relevant[i]?.options ?? []) {
      chosen.add(option);
      recurse(i + 1);
      chosen.delete(option);
    }
  };
  recurse(0);
  return union;
}

/** Reachability for a fixed doctrine pick: chosen options allowed, every other doctrine option locked out. */
export function reachableWithDoctrines(
  nodes: readonly TechNode[],
  groups: readonly DoctrineGroup[],
  picks: ReadonlySet<string>,
): Set<string> {
  const doctrineIds = new Set(groups.flatMap((g) => g.options));
  return reachable(nodes, (n) => !doctrineIds.has(n.id) || picks.has(n.id));
}
