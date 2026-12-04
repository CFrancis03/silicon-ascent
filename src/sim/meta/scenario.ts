// Scenario consistency checks (docs/specs/progression.md §6.3 "Validator and createGame assertions").
// createGame throws on any error; the data validator reports them. Pure.
import { techIndex } from '../research';
import { ROLES, ROUND_IDS } from '../types';
import type { Balance, DeepReadonly, GameData, ScenarioDef, TechNode } from '../types';

/** Start year of a scenario tick: startTick = (year − 1978) × 52 (null if the tick isn't on a year boundary). */
export function scenarioYear(startTick: number, balance: DeepReadonly<Balance>): number | null {
  const W = balance.time.weeksPerYear;
  if (!Number.isSafeInteger(startTick) || startTick < 0 || startTick % W !== 0) return null;
  return balance.time.epoch.year + startTick / W;
}

/** Owned nodes of a scenario start: starting nodes, ownedTechs and doctrines (unknown ids skipped). */
export function scenarioOwnedNodes(scenario: ScenarioDef, data: GameData): TechNode[] {
  const byId = techIndex(data).byId;
  const out: TechNode[] = data.techTree.filter((n) => n.starting);
  const seen = new Set(out.map((n) => n.id));
  for (const id of [...scenario.ownedTechs, ...scenario.doctrines]) {
    const n = byId.get(id);
    if (n && !seen.has(id)) {
      seen.add(id);
      out.push(n);
    }
  }
  return out;
}

/**
 * Every reason `scenario` can't be built consistently (empty = fine). Product legality needs a built start
 * and is checked by createGame (designError) only.
 */
export function scenarioErrors(scenario: ScenarioDef, data: GameData, balance: DeepReadonly<Balance>): string[] {
  const errors: string[] = [];
  const err = (m: string): void => {
    errors.push(`scenario ${scenario.id}: ${m}`);
  };
  const W = balance.world;
  const era = scenario.era;
  if (!Number.isInteger(era) || era < 1 || era > W.eraCount) err(`era ${era} is not 1..${W.eraCount}`);
  if (!(scenario.lpMult > 0)) err('lpMult must be > 0');

  // Start tick and era window: year ∈ [eraWindow[era − 2][0], eraWindow[era − 1][0]) (era 1: tick 0).
  const year = scenarioYear(scenario.startTick, balance);
  if (year === null) err(`startTick ${scenario.startTick} is not (year − ${balance.time.epoch.year}) × ${balance.time.weeksPerYear}`);
  else if (era === 1) {
    if (scenario.startTick !== 0) err('an era-1 start must be at tick 0');
  } else {
    const lo = W.eraWindow[era - 2]?.[0] ?? Infinity;
    const hi = W.eraWindow[era - 1]?.[0] ?? Infinity;
    if (year < lo || year >= hi) err(`start year ${year} is outside era ${era}'s window [${lo}, ${hi})`);
  }
  if (scenario.startTick >= balance.time.endTick) err('starts after the end of the game');

  // Research: closure, eras, doctrines, no moonshots.
  const byId = techIndex(data).byId;
  const owned = new Set(scenarioOwnedNodes(scenario, data).map((n) => n.id));
  for (const id of scenario.ownedTechs) {
    const n = byId.get(id);
    if (!n) err(`unknown tech ${id}`);
    else if (n.type === 'doctrine') err(`${id} is a doctrine: list it under doctrines`);
    else if (n.type === 'moonshot') err(`${id} is a moonshot: scenarios can't own moonshots`);
  }
  const groups = new Map<string, string>();
  for (const id of scenario.doctrines) {
    const n = byId.get(id);
    if (!n) err(`unknown doctrine ${id}`);
    else if (n.type !== 'doctrine' || n.doctrineGroup === null) err(`${id} is not a doctrine`);
    else {
      const prev = groups.get(n.doctrineGroup);
      if (prev !== undefined) err(`two doctrines of group ${n.doctrineGroup}: ${prev}, ${id}`);
      groups.set(n.doctrineGroup, id);
    }
  }
  for (const id of owned) {
    const n = byId.get(id);
    if (!n) continue;
    for (const p of n.prereqs.all) if (!owned.has(p)) err(`${id} needs ${p}`);
    if (n.prereqs.any.length > 0 && !n.prereqs.any.some((p) => owned.has(p))) err(`${id} needs one of ${n.prereqs.any.join(', ')}`);
    if (n.prereqs.era > era) err(`${id} needs era ${n.prereqs.era}`);
  }

  // Company and finance.
  const tiers = balance.economy.officeTiers;
  const tier = tiers[scenario.officeTier];
  let heads = 1;
  for (const s of scenario.staff) {
    if (!(ROLES as readonly string[]).includes(s.role)) err(`unknown role ${s.role}`);
    if (!Number.isInteger(s.count) || s.count < 0) err(`staff count ${s.count} is not a whole number ≥ 0`);
    heads += s.count;
  }
  if (!tier) err(`unknown office tier ${scenario.officeTier}`);
  else if (heads > tier.cap) err(`${heads} people don't fit in ${tier.name} (cap ${tier.cap})`);
  let last = -1;
  for (const r of scenario.finance.rounds) {
    const at = ROUND_IDS.indexOf(r);
    if (at < 0) err(`unknown round ${r}`);
    else if (at <= last) err('rounds must be in order without repeats');
    last = Math.max(last, at);
  }
  const eq = scenario.finance.founderEquity;
  if (eq !== null && !(eq > 0 && eq <= 1)) err('founderEquity must be in (0, 1]');
  if (scenario.macro !== null && !(scenario.macro.episodeId in W.episodes)) err(`unknown macro episode ${scenario.macro.episodeId}`);
  for (const p of scenario.products) {
    if (p.hostIndex !== null && (p.hostIndex < 0 || p.hostIndex >= scenario.products.indexOf(p))) {
      err(`product ${p.name}: hostIndex must point to an earlier product`);
    }
  }
  return errors;
}
