import { describe, expect, it } from 'vitest';
import { createGame, researchBanks, researchQueueWhy, researchQueuedButUnstaffed, bankWarnings } from './index';
import { queuePrereqNote } from './researchExplain';
import type { GameState } from './index';
import { gameData as TEST_DATA } from '../data';

function game(): GameState {
  return createGame({ seed: 5, difficulty: 'normal' }, TEST_DATA);
}

describe('research explanations (F3)', () => {
  it('flags banks at their cap and counts the overflow', () => {
    const g = game();
    const g2: GameState = {
      ...g,
      company: { ...g.company, rpRate: { ...g.company.rpRate, hardware: 2 } },
      research: { ...g.research, banks: { ...g.research.banks, hardware: 130 } },
    };
    const hw = researchBanks(g2).find((b) => b.discipline === 'hardware');
    expect(hw?.cap).toBe(130); // 26 weeks x max(rate 2, floor 5)
    expect(hw?.atCap).toBe(true);
    expect(hw?.lostNextWeek).toBeCloseTo(2);
    expect(bankWarnings(g2).map((b) => b.discipline)).toContain('hardware');
  });

  it('explains blocked, slot-limited and unstaffed queue items and replays an ETA with the bank', () => {
    const g = game();
    const startable = TEST_DATA.techTree.filter((n) => n.era === 1 && n.prereqs.all.length === 0 && n.prereqs.any.length === 0 && !(n.id in g.research.owned));
    const locked = TEST_DATA.techTree.find((n) => n.era === 2 && !(n.id in g.research.owned));
    expect(startable.length).toBeGreaterThan(1);
    expect(locked).toBeDefined();
    const [a, b] = startable.filter((n) => !(n.id in g.research.owned));
    const g2: GameState = {
      ...g,
      research: {
        ...g.research,
        queue: [a?.id ?? '', b?.id ?? '', locked?.id ?? ''],
        active: [a?.id ?? ''],
        banks: { hardware: 500, software: 500, networking: 500, data: 500, design: 500 },
      },
      company: { ...g.company, rpRate: { hardware: 1, software: 1, networking: 1, data: 1, design: 1 } },
    };
    const why = researchQueueWhy(g2, TEST_DATA);
    expect(why[1]?.kind).toBe('slots');
    expect(why[1]?.reason).toMatch(/research slot/);
    expect(why[2]?.kind).toBe('blocked');
    expect(why[2]?.reason).toMatch(/waiting:/);
    // The bank already covers item one, so the ETA is the minimum-weeks floor, not cost / rate.
    expect(why[0]?.etaWeeks).toBeLessThanOrEqual(4);
  });

  it('warns when techs are queued and nobody researches', () => {
    const g = game();
    const staff = g.company.staff.map((e) => ({ ...e, assignment: { kind: 'company' as const } }));
    const g2: GameState = { ...g, company: { ...g.company, staff }, research: { ...g.research, queue: ['hw_x'] } };
    expect(researchQueuedButUnstaffed(g2)).toBe(true);
    expect(researchQueuedButUnstaffed({ ...g2, research: { ...g2.research, queue: [] } })).toBe(false);
  });
});

describe('queuePrereqNote (playtest M38 #5)', () => {
  it('says later when the prerequisite sits after the blocked entry', () => {
    expect(queuePrereqNote(['b', 'a'], 'b', ['a'])).toContain('later in your queue');
  });
  it('says earlier when it sits before, and not queued when absent', () => {
    expect(queuePrereqNote(['a', 'b'], 'b', ['a'])).toContain('earlier in the queue');
    expect(queuePrereqNote(['b'], 'b', ['a'])).toContain('not in your queue');
  });
});
