import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../../data/balance';
import { gameData } from '../../../data';
import { createGame, moonshotChance, nodeCost, runDifficulty } from '../../../sim';
import { costOf, computeViews, nodeDetail } from './model';

describe('tech tree moonshot numbers match the sim', () => {
  const g = createGame({ seed: 5, difficulty: 'normal' });
  const shots = gameData.techTree.filter((n) => n.moonshot);
  it('has moonshots', () => expect(shots.length).toBeGreaterThan(0));
  for (const n of shots) {
    it(`${n.id}: cost and chance equal the sim's (victory penalty included)`, () => {
      const V = BALANCE.victory.moonshot;
      const views = computeViews(g, gameData);
      const d = nodeDetail(g, gameData, n.id, views);
      expect(d?.cost.total).toBeCloseTo(nodeCost(n, g.research, g.world.era, BALANCE.research, runDifficulty(g, DIFFICULTY[g.difficulty]), V), 6);
      expect(costOf(g, n).total).toBe(d?.cost.total);
      expect(d?.moonshot?.chance).toBe(moonshotChance(n, g.research, V));
    });
  }
  it('the victory penalty is actually applied to victory moonshots', () => {
    const n = shots.find((x) => x.moonshot?.victory);
    expect(n).toBeDefined();
    if (!n) return;
    const d = nodeDetail(g, gameData, n.id, computeViews(g, gameData));
    expect(d?.cost.victory).toBe(BALANCE.victory.moonshot.costMult);
    expect(d?.moonshot?.chance).toBeLessThan(moonshotChance(n, g.research));
  });
});
