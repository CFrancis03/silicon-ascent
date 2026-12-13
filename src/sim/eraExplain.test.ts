import { describe, expect, it } from 'vitest';
import { createGame, eraOutlook } from './index';
import type { GameState } from './index';

describe('era outlook (F12)', () => {
  it('says the next era cannot arrive before its window even at 100% progress', () => {
    const g = createGame({ seed: 1, difficulty: 'normal' });
    const s: GameState = { ...g, tick: 60, world: { ...g.world, eraProgress: 1, techFrac: 1 } };
    const o = eraOutlook(s);
    expect(o.windowYears).toEqual([1983, 1988]);
    expect(o.earliest).toBe('Jan 1983');
    expect(o.latest).toBe('Jan 1988');
    expect(o.weeksToEarliest).toBeGreaterThan(190);
    expect(o.text).toMatch(/between 1983 and 1988/);
    expect(o.text).toMatch(/Not before Jan 1983/);
  });

  it('has no next era in the last era', () => {
    const g = createGame({ seed: 1, difficulty: 'normal' });
    const o = eraOutlook({ ...g, world: { ...g.world, era: 6 } });
    expect(o.nextName).toBeNull();
  });
});
