// Code review (2026-12-19): every week's challenge must build a game, for four years ahead. A twist that scales a
// scenario's staff (staffMult) must not round a small team to zero or make createGame throw.
import { describe, expect, it } from 'vitest';
import { createGame } from '../create';
import { weeklyChallenge } from './weekly';

describe('weekly challenge sweep', () => {
  it('creates a playable game for weeks 0..207', () => {
    for (let w = 0; w < 208; w++) {
      const c = weeklyChallenge(w);
      const g = createGame({ seed: c.seed, difficulty: c.difficulty, scenarioId: c.scenarioId, weekly: w });
      expect(g.meta.weekly?.weekIndex, `week ${String(w)}`).toBe(w);
      expect(Number.isFinite(g.company.cash), `week ${String(w)} cash`).toBe(true);
    }
  });
});
