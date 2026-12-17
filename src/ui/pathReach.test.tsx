import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { createGame, victoryPaths } from '../sim';
import type { GameState } from '../sim';
import { VictoryPanel } from './components/VictoryPanel';
import { pathReach, pathReaches } from './pathReach';

const END = BALANCE.time.endTick;
/** The Normal Legacy hold (DIFFICULTY legacyBarMult, M28 chunk D round 3). */
const hold = Math.round(BALANCE.victory.legacy.holdWeeks * DIFFICULTY.normal.legacyBarMult);

function at(tick: number): GameState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  return { ...g, tick, world: { ...g.world, era: 6 } };
}
const legacy = (g: GameState) => victoryPaths(g).find((p) => p.path === 'legacy')!;

describe('victory path reach (L6)', () => {
  it('a hold that still fits is possible and names the latest start', () => {
    const g = at(END - hold - 50);
    const r = pathReach(g, legacy(g), null);
    expect(r.late).toBe(false);
    expect(r.state).toBe('possible');
    expect(r.latestStartTick).toBe(END - hold);
  });

  it('a hold that can no longer finish is out of reach, with the reason', () => {
    const g = at(END - hold + 10);
    const r = pathReach(g, legacy(g), null);
    expect(r.late).toBe(true);
    expect(r.state).toBe('tooLate');
    expect(r.label).toBe('out of reach');
    expect(r.why).toMatch(/Even if its conditions were met today/);
  });

  it('a hold in progress projects its finish week, or is out of reach when it overshoots', () => {
    const early = at(END - 400);
    const p = { ...legacy(early), holding: true, weeks: 100 };
    const r = pathReach(early, p, null);
    expect(r.state).toBe('holding');
    expect(r.finishTick).toBe(early.tick + hold - 100);
    const late = at(END - 20);
    const r2 = pathReach(late, { ...legacy(late), holding: true, weeks: 100 }, null);
    expect(r2.late).toBe(true);
    expect(r2.finishTick).toBe(late.tick + hold - 100);
  });

  it('a moonshot ETA past the end is out of reach; within it is possible; unqueued has no projection', () => {
    const g = at(END - 100);
    const shot = { nodeId: 'ai_agi', name: 'AGI', done: 1, cost: 10, fraction: 0.1, chance: 0.48, active: true, computeNeed: 0, computeHave: 0, cooldownWeeks: 0 };
    const p = { ...victoryPaths(g).find((x) => x.path === 'moonshot')!, moonshot: shot };
    expect(pathReach(g, p, 150).late).toBe(true);
    expect(pathReach(g, p, 50).late).toBe(false);
    expect(pathReach(g, { ...p, moonshot: { ...shot, active: false } }, null).why).toMatch(/not queued/);
  });

  it('the panel marks late paths "can\'t finish in time" and shows a finish line per path', () => {
    const g = at(END - 5);
    render(<VictoryPanel g={g} />);
    const panel = screen.getByLabelText('Victory progress');
    for (const path of ['marketCap', 'dominance', 'legacy']) {
      expect(within(panel).getByTestId(`victory-reach-${path}`)).toHaveTextContent(/Can't finish in time: out of reach/);
      expect(panel.querySelector(`[data-path="${path}"]`)?.className).toContain('is-late');
    }
    expect(within(panel).getByTestId('victory-reach-moonshot')).toHaveTextContent(/Finish: no projection/);
    expect(pathReaches(g, victoryPaths(g)).legacy?.late).toBe(true);
  });

  it('with the whole run ahead nothing is marked late', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    render(<VictoryPanel g={g} />);
    expect(screen.getByLabelText('Victory progress').querySelector('.is-late')).toBeNull();
  });
});
