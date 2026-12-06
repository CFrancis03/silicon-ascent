// Test fixture: the current tree plus renamed clones, to reach ~300 nodes without touching src/data.
import type { GameData, TechNode } from '../../../sim';

export function makeSyntheticTree(data: GameData, target = 300): GameData {
  const base = data.techTree;
  const extra = target - base.length;
  const picked: TechNode[] = [];
  const groups = new Map<string, TechNode[]>();
  for (const n of base) if (n.doctrineGroup !== null) groups.set(n.doctrineGroup, [...(groups.get(n.doctrineGroup) ?? []), n]);
  const seen = new Set<string>();
  for (const n of base) {
    if (picked.length >= extra) break;
    if (n.type === 'moonshot' || seen.has(n.id)) continue;
    const members = n.doctrineGroup !== null ? (groups.get(n.doctrineGroup) ?? [n]) : [n];
    if (picked.length + members.length > extra) continue;
    for (const m of members) {
      seen.add(m.id);
      picked.push(m);
    }
  }
  const ids = new Set(picked.map((n) => n.id));
  const rename = (id: string): string => (ids.has(id) ? `${id}__b` : id);
  const clones: TechNode[] = picked.map((n) => ({
    ...n,
    id: `${n.id}__b`,
    name: `${n.name} B`,
    doctrineGroup: n.doctrineGroup === null ? null : `${n.doctrineGroup}__b`,
    prereqs: { ...n.prereqs, all: n.prereqs.all.map(rename), any: n.prereqs.any.map(rename) },
  }));
  return { ...data, techTree: [...base, ...clones] };
}
