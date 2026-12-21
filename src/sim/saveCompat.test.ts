// Save compatibility across the M15 tech-tree expansion (tech-tree-v2.md §7, §9.11): a save written with the M14
// tree (202 nodes) loads under the v2 data and plays on. `fixtures/save-m14.json` was produced by the M14 code
// (seed 1414, hard, 29 nodes owned and 9 doctrines chosen, 4 queued, 30 ticks in) and must never be regenerated.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { applyAction, deserialize, makeContext, serialize, step } from './index';
import { playerResearchCache } from './research';
import type { GameState } from './types';
import { FROZEN_NODE_IDS } from '../../tools/validate/frozenIds';

const RAW = readFileSync(new URL('./fixtures/save-m14.json', import.meta.url), 'utf8');
const m14 = JSON.parse(RAW) as GameState;
const frozen = new Set(FROZEN_NODE_IDS);
const newNodes = gameData.techTree.filter((n) => !frozen.has(n.id));

describe('an M14 save under the v2 tree', () => {
  it('is really an M14 save', () => {
    expect(Object.keys(m14.research.owned).every((id) => frozen.has(id))).toBe(true);
    expect(newNodes.length).toBe(98);
    expect(Object.keys(m14.research.doctrines).length).toBe(9);
  });

  it('loads, with modifiers equal to a fresh recompute and to the ones saved by M14', () => {
    const s = deserialize(RAW);
    const fresh = playerResearchCache(s.research.owned, s.meta.bonuses.mods, s.events.tempMods, gameData);
    expect(s.research.modifiers).toEqual(fresh.modifiers);
    expect(s.research.unlocked).toEqual(fresh.unlocked);
    // No M14 node changed its effects, so the cache the M14 code wrote is what v2 derives (plus the keys added
    // since, at their neutral value: M39 G serviceOverflowCost and softwareRevenueShare, M39 B frontierFrac).
    expect(s.research.modifiers).toEqual({ ...m14.research.modifiers, serviceOverflowCost: 1, softwareRevenueShare: 1, frontierFrac: 1 });
    expect(s.research.unlocked).toEqual(m14.research.unlocked);
  });

  it('keeps its queue, progress, doctrines and locks, and every id still resolves', () => {
    const s = deserialize(RAW);
    expect(s.research.queue).toEqual(m14.research.queue);
    expect(s.research.progress).toEqual(m14.research.progress);
    expect(s.research.doctrines).toEqual(m14.research.doctrines);
    expect(s.research.locked).toEqual(m14.research.locked);
    const ids = new Set(gameData.techTree.map((n) => n.id));
    for (const id of [...Object.keys(s.research.owned), ...s.research.queue, ...Object.keys(s.research.locked), ...Object.values(s.research.doctrines)]) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('owns none of the new nodes, and does not lock them', () => {
    const s = deserialize(RAW);
    for (const n of newNodes) {
      expect(s.research.owned[n.id], n.id).toBeUndefined();
      expect(s.research.locked[n.id], n.id).toBeUndefined();
    }
    expect(s.research.purchasedCount).toBe(m14.research.purchasedCount);
  });

  it('plays on: ticks advance, a new node can be queued, and the save round-trips', () => {
    let s = deserialize(RAW);
    s = applyAction(s, { type: 'queueResearch', nodeId: 'hw_paper_tape', index: null }, makeContext(s)).state;
    expect(s.research.queue).toContain('hw_paper_tape');
    for (let i = 0; i < 52; i++) s = step(s, [], makeContext(s));
    expect(s.tick).toBe(m14.tick + 52);
    expect(s.status).toBe('running');
    const again = deserialize(serialize(s));
    expect(again.research.modifiers).toEqual(s.research.modifiers);
    expect(again.research.queue).toEqual(s.research.queue);
  });
});
