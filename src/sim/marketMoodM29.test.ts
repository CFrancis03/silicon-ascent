// M29 D7 / L14 / E9: the market mood chip follows the valuation multiplier, names the bust right and lists every macro effect.
import { describe, expect, it } from 'vitest';
import { createGame, marketMood } from './index';
import type { GameState } from './index';

const s0 = createGame({ seed: 3, difficulty: 'normal' });
const withMacro = (m: Partial<GameState['world']['macro']>, macroDemand?: number): GameState => ({
  ...s0,
  world: { ...s0.world, ...(macroDemand === undefined ? {} : { macroDemand }), macro: { ...s0.world.macro, ...m } },
});

describe('mood chip tone and wording (M29 D7)', () => {
  it('the first week of a bubble (valuations still x0.97) does not read "Boom ... price lower"', () => {
    const v = marketMood(withMacro({ phase: 'bubble', episodeId: 'dotcom', valuation: 0.97, weeksLeft: 130 }));
    expect(v.tone).toBe('calm');
    expect(v.label).toBe('Bubble ×0.97');
    expect(v.text).not.toMatch(/Boom/);
    expect(v.phaseNote).toBe('bubble building');
  });

  it('the first weeks of a crash (valuations still x1.09) do not read "Bust ... price higher"', () => {
    const v = marketMood(withMacro({ phase: 'recession', episodeId: 'dotcom', valuation: 1.09, weeksLeft: 100 }));
    expect(v.tone).toBe('boom');
    expect(v.word).toBe('Peak');
    expect(v.text).not.toMatch(/Bust/);
    expect(v.phaseNote).toBe('crash under way');
  });

  it('never pairs Boom with lower or Bust with higher, over every phase and multiplier', () => {
    for (const phase of ['normal', 'bubble', 'recession'] as const) {
      for (let m = 0.3; m <= 2.01; m += 0.01) {
        const v = marketMood(withMacro({ phase, valuation: m, episodeId: phase === 'normal' ? null : 'dotcom' }));
        if (/Boom/.test(v.text)) expect(v.text).toMatch(/higher/);
        if (/Bust/.test(v.text)) expect(v.text).toMatch(/lower/);
        expect(v.tone === 'boom' ? m >= 1 : v.tone === 'bust' ? m <= 1 : true).toBe(true);
      }
    }
  });

  it('the dot-com bust is named for what it is, not "The Dot-Com Mania"', () => {
    const v = marketMood(withMacro({ phase: 'recession', episodeId: 'dotcom', valuation: 0.45, weeksLeft: 90 }));
    expect(v.episode).toBe('Crash after The Dot-Com Mania');
    expect(v.label).toBe('Bust ×0.45');
    expect(marketMood(withMacro({ phase: 'bubble', episodeId: 'dotcom', valuation: 1.9, weeksLeft: 30 })).episode).toBe('The Dot-Com Mania');
  });
});

describe('mood chip lists every macro effect (M29 E9)', () => {
  it('demand, loan rate, credit and valuation, with the difficulty-adjusted demand', () => {
    const v = marketMood(withMacro({ phase: 'recession', episodeId: null, demand: 0.88, valuation: 0.7, rateAdd: 0.02, credit: 0.6, weeksLeft: 52 }, 0.8));
    expect(Object.fromEntries(v.effects)).toEqual({
      'Sales demand': '×0.88 (×0.8 with difficulty and market noise)',
      'Loan rates': '+2 pts',
      'Credit limit': '×0.6',
      'Company values': '×0.7 (rounds, IPOs, acquisitions price lower)',
    });
    expect(v.episode).toBeNull();
    expect(v.phaseNote).toBe('recession under way');
    expect(v.effects.some(([k]) => k === 'Effect')).toBe(false);
  });
});
