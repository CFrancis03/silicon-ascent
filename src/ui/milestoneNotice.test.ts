import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { milestoneNotice } from './milestoneNotice';

const M = BALANCE.victory.milestones;

function withStatus(g: GameState, path: 'dominance' | 'legacy', era: number, st: 'open' | 'met'): GameState {
  const ms = g.victory.milestones;
  return { ...g, victory: { ...g.victory, milestones: { ...ms, status: { ...ms.status, [path]: ms.status[path].map((x, i) => (M.fromEra + i === era ? st : x)) } } } };
}

describe('milestone notice (M27 §1.1)', () => {
  it('names a milestone met this tick and stops the clock per ALERTS', () => {
    const g = createGame({ seed: 2, difficulty: 'normal' });
    const prev = withStatus(g, 'dominance', 2, 'open');
    const next = withStatus(g, 'dominance', 2, 'met');
    const n = milestoneNotice(prev, next);
    expect(n?.text).toMatch(/^Milestone met: Dominance, era 2\./);
    expect(n?.pause).toBe(ALERTS.race.pauseOnMilestone);
  });

  it('says nothing when nothing new was met or the game is over', () => {
    const g = withStatus(createGame({ seed: 2, difficulty: 'normal' }), 'legacy', 3, 'met');
    expect(milestoneNotice(g, g)).toBeNull();
    const prev = withStatus(g, 'dominance', 2, 'open');
    const over: GameState = { ...withStatus(g, 'dominance', 2, 'met'), status: 'won' };
    expect(milestoneNotice(prev, over)).toBeNull();
  });
});
