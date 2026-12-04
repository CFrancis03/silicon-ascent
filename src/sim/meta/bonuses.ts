// Start bonuses from the founder tree (docs/specs/progression.md §3.2): the only place meta numbers enter
// a run. Pure.
//
// Each stat (a modifier key, 'startCash' or 'startRep.<track>') is folded in two parts: the beneficial
// effects and the harmful ones. Impact is measured on the beneficial part only; the per-stat and the total
// clamp shrink only that part; the harmful part is applied afterwards, unscaled. So a drawback never offsets
// a bonus (§3.2 "Harmful deviations count as 0 and never offset a bonus") and drawbacks are never capped.
import { MODIFIER_GOOD_DIRECTION, MODIFIER_KINDS } from '../types';
import type {
  Balance,
  DeepReadonly,
  FounderNodeDef,
  GameData,
  Loadout,
  MetaEffect,
  ModifierKey,
  ModifierTable,
  Reputation,
  ReputationTrack,
  StartBonuses,
} from '../types';

const REP_TRACKS: readonly ReputationTrack[] = ['consumer', 'enterprise', 'investor'];

const NODE_INDEX = new WeakMap<object, ReadonlyMap<string, FounderNodeDef>>();

/** id → founder node (built once per content set). */
export function founderIndex(data: Pick<GameData, 'founderTree'>): ReadonlyMap<string, FounderNodeDef> {
  const hit = NODE_INDEX.get(data.founderTree);
  if (hit) return hit;
  const map = new Map<string, FounderNodeDef>();
  for (const n of data.founderTree) map.set(n.id, n);
  NODE_INDEX.set(data.founderTree, map);
  return map;
}

/** How one stat's value is measured and scaled. */
interface StatSpec {
  /** 'mul': neutral 1, benefit = dir × (v − 1); 'add': neutral 0, benefit = dir × v. */
  kind: 'mul' | 'add';
  dir: 1 | -1;
  /** Impact = benefit / scale. */
  scale: number;
}

function statSpec(stat: string, balance: DeepReadonly<Balance>): StatSpec {
  const M = balance.meta;
  if (stat === 'startCash') return { kind: 'mul', dir: 1, scale: 1 };
  if (stat.startsWith('startRep.')) return { kind: 'add', dir: 1, scale: M.repScale };
  const key = stat as ModifierKey;
  const kind = MODIFIER_KINDS[key];
  return { kind, dir: MODIFIER_GOOD_DIRECTION[key], scale: kind === 'add' ? (M.addScale[key] ?? 1) : 1 };
}

function statOf(e: MetaEffect): string {
  switch (e.kind) {
    case 'mod':
      return e.key;
    case 'startCash':
      return 'startCash';
    case 'startRep':
      return `startRep.${e.track}`;
  }
}

/** Beneficial deviation of a folded value (≥ 0, in the stat's own units). */
function benefitOf(spec: StatSpec, v: number): number {
  return Math.max(0, spec.dir * (spec.kind === 'mul' ? v - 1 : v));
}

/** The value whose beneficial deviation is `benefit` (inverse of benefitOf on the beneficial side). */
function valueOf(spec: StatSpec, benefit: number): number {
  return spec.kind === 'mul' ? 1 + spec.dir * benefit : spec.dir * benefit;
}

function combine(spec: StatSpec, a: number, b: number): number {
  return spec.kind === 'mul' ? a * b : a + b;
}

/** Resolved nodes of a loadout (unknown ids are skipped: createGame validates ids before calling). */
function loadoutNodes(loadout: Readonly<Loadout>, data: Pick<GameData, 'founderTree'>): FounderNodeDef[] {
  const index = founderIndex(data);
  const out: FounderNodeDef[] = [];
  for (const id of [loadout.traitId, ...loadout.passiveIds]) {
    const n = index.get(id);
    if (n) out.push(n);
  }
  return out;
}

/** Folds, clamps and scales the effects of the given nodes (§3.2 steps 1–4). */
export function resolveEffects(effects: readonly MetaEffect[], balance: DeepReadonly<Balance>): StartBonuses {
  const M = balance.meta;
  // 1. Fold per stat, beneficial and harmful parts apart (stat order = first appearance: deterministic).
  const good = new Map<string, number>();
  const bad = new Map<string, number>();
  const specs = new Map<string, StatSpec>();
  for (const e of effects) {
    if (e.kind === 'mod' && MODIFIER_KINDS[e.key] === undefined) continue; // key from a newer build
    const stat = statOf(e);
    let spec = specs.get(stat);
    if (!spec) {
      spec = statSpec(stat, balance);
      specs.set(stat, spec);
    }
    const neutral = spec.kind === 'mul' ? 1 : 0;
    const beneficial = benefitOf(spec, e.value) > 0;
    const into = beneficial ? good : bad;
    into.set(stat, combine(spec, into.get(stat) ?? neutral, e.value));
  }
  // 2. Per-stat clamp on the beneficial part.
  const impact = new Map<string, number>();
  let total = 0;
  for (const [stat, spec] of specs) {
    const v = good.get(stat);
    let imp = v === undefined ? 0 : benefitOf(spec, v) / spec.scale;
    if (imp > M.perStatCap) {
      imp = M.perStatCap;
      good.set(stat, valueOf(spec, imp * spec.scale));
    }
    impact.set(stat, imp);
    total += imp;
  }
  // 3. Total clamp: shrink every beneficial deviation by the same factor.
  let scale = 1;
  if (total > M.totalCap) {
    scale = M.totalCap / total;
    total = 0;
    for (const [stat, spec] of specs) {
      const v = good.get(stat);
      if (v === undefined) continue;
      const shrunk = spec.kind === 'mul' ? 1 + (v - 1) * scale : v * scale;
      good.set(stat, shrunk);
      const imp = benefitOf(spec, shrunk) / spec.scale;
      impact.set(stat, imp);
      total += imp;
    }
  }
  // 4. Apply the (unscaled) harmful parts and write the result.
  const mods: Partial<ModifierTable> = {};
  let cashMult = 1;
  const rep: Reputation = { consumer: 0, enterprise: 0, investor: 0 };
  const perStat: Record<string, number> = {};
  for (const [stat, spec] of specs) {
    const neutral = spec.kind === 'mul' ? 1 : 0;
    const v = combine(spec, good.get(stat) ?? neutral, bad.get(stat) ?? neutral);
    perStat[stat] = impact.get(stat) ?? 0;
    if (stat === 'startCash') cashMult = v;
    else if (stat.startsWith('startRep.')) {
      const track = stat.slice('startRep.'.length) as ReputationTrack;
      if (REP_TRACKS.includes(track)) rep[track] = v;
    } else mods[stat as ModifierKey] = v;
  }
  return { mods, cashMult, rep, impact: { perStat, total, scale } };
}

/** resolveStartBonuses(loadout, data, balance) (§3.2): the capped start bonuses of a loadout. */
export function resolveStartBonuses(
  loadout: Readonly<Loadout>,
  data: Pick<GameData, 'founderTree'>,
  balance: DeepReadonly<Balance>,
): StartBonuses {
  const effects: MetaEffect[] = [];
  for (const n of loadoutNodes(loadout, data)) effects.push(...n.effects);
  return resolveEffects(effects, balance);
}

/** Raw (unclamped) total beneficial impact of a list of effects (validator check (c)). */
export function rawImpact(effects: readonly MetaEffect[], balance: DeepReadonly<Balance>): number {
  const relaxed = { ...balance, meta: { ...balance.meta, perStatCap: Infinity, totalCap: Infinity } };
  return resolveEffects(effects, relaxed).impact.total;
}

/** Whether `e` is harmful to its owner (a drawback). */
export function isHarmfulEffect(e: MetaEffect, balance: DeepReadonly<Balance>): boolean {
  if (e.kind === 'mod' && MODIFIER_KINDS[e.key] === undefined) return false;
  const spec = statSpec(statOf(e), balance);
  return spec.dir * (spec.kind === 'mul' ? e.value - 1 : e.value) < 0;
}
