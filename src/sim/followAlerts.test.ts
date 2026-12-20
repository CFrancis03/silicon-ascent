// M39 D: the Dashboard warns about fast followers (rivals eyeing an uncontested product; an announced follower still to
// ship). Display only, within the M32 alert word budget, never a green ("ok") tone.
import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { createGame } from './create';
import { followAlerts } from './followAlerts';
import { alerts } from './selectors';
import { makeProduct, makeRival, makeRivalProduct } from './test-utils';
import type { GameState } from './types';

const F = BALANCE.rivals.follow;
const words = (t: string): number => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

function game(over: Partial<GameState> = {}): GameState {
  const g = createGame({ seed: 4, difficulty: 'normal' });
  return { ...g, tick: 300, rivals: [], products: [], ...over };
}

describe('M39 D follow alerts', () => {
  it('names the announced follower that ships soonest, and drops it once the entry is live', () => {
    const hit = makeProduct({ id: 'p1', name: 'Game 1', categoryId: 'game', stage: 'growth', launchedTick: 100 });
    const later = makeRivalProduct({ id: 'e2', categoryId: 'game', status: 'development', readyTick: 330, followOf: 'p1' });
    const soon = makeRivalProduct({ id: 'e1', categoryId: 'game', status: 'development', readyTick: 319, followOf: 'p1' });
    const s = game({
      products: [hit],
      rivals: [makeRival('r1', [later], { name: 'Tandemline Systems' }), makeRival('r2', [soon], { name: 'Ditto Digital' })],
    });
    const a = followAlerts(s).find((x) => x.id === 'rival-follow');
    expect(a).toEqual({ id: 'rival-follow', level: 'warn', text: 'Ditto Digital ships a rival to your Game 1 in 19 weeks. Sharpen its price and quality.' });
    // On the Dashboard through the sim's alert list.
    expect(alerts(s).map((x) => x.id)).toContain('rival-follow');
    const live = game({ products: [hit], rivals: [makeRival('r2', [{ ...soon, status: 'live' }], { name: 'Ditto Digital' })] });
    expect(followAlerts(live)).toEqual([]);
  });

  it('warns from eyeWeeks before the uncontested run draws a follower, not earlier and not once it has run out', () => {
    const at = (n: number): GameState => game({ products: [makeProduct({ id: 'p1', name: 'Office Suite 1', categoryId: 'office_suite', stage: 'growth', uncontestedWeeks: n })] });
    const eye = ALERTS.follow.eyeWeeks;
    expect(followAlerts(at(F.weeks - eye))).toEqual([
      { id: 'rival-eyeing', level: 'warn', text: `Rivals are eyeing your Office Suite 1: no competitor yet. A fast follower may announce within ${String(eye)} weeks.` },
    ]);
    expect(followAlerts(at(F.weeks - 1))[0]?.text).toMatch(/within 1 week\.$/);
    expect(followAlerts(at(F.weeks - eye - 1))).toEqual([]);
    expect(followAlerts(at(F.weeks))).toEqual([]);
    expect(followAlerts(at(0))).toEqual([]);
  });

  it('is silent while follows are off (rivals.follow.weeks 0)', () => {
    const off = { ...BALANCE, rivals: { ...BALANCE.rivals, follow: { ...F, weeks: 0 } } };
    const s = game({
      products: [makeProduct({ id: 'p1', stage: 'growth', uncontestedWeeks: 20 })],
      rivals: [makeRival('r1', [makeRivalProduct({ id: 'e1', status: 'development', readyTick: 320, followOf: 'p1' })])],
    });
    expect(followAlerts(s, off)).toEqual([]);
  });

  it('stays within the alert word budget for the longest rival and category names', () => {
    const p = makeProduct({ id: 'p1', name: 'Foundation Model Service 12', stage: 'growth', uncontestedWeeks: F.weeks - ALERTS.follow.eyeWeeks });
    const s = game({
      products: [p],
      rivals: [makeRival('r1', [makeRivalProduct({ id: 'e1', status: 'development', readyTick: 399, followOf: 'p1' })], { name: 'Aldermoor Information Corp' })],
    });
    const out = followAlerts(s);
    expect(out.map((a) => a.id)).toEqual(['rival-follow', 'rival-eyeing']);
    for (const a of out) {
      expect(words(a.text), a.text).toBeLessThanOrEqual(ALERTS.m32.alertMaxWords);
      expect(a.level).not.toBe('ok');
    }
  });
});
