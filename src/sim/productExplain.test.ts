import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { biggestChange, createGame, productMarkers, stageExplain } from './index';
import type { GameState, RivalProduct } from './index';
import { makeProduct } from './test-utils';

/** The pre-M39 share/freshness stage rules (products.stage off). */
const OLD_STAGES = { ...BALANCE, products: { ...BALANCE.products, stage: { ...BALANCE.products.stage, enabled: false } } };
const NEW_STAGES = { ...BALANCE, products: { ...BALANCE.products, stage: { ...BALANCE.products.stage, enabled: true } } };

function game(stage: 'decline' | 'maturity', freshness: number): GameState {
  const g = createGame({ seed: 2, difficulty: 'normal' });
  return { ...g, tick: 100, products: [makeProduct({ id: 'p1', name: 'Kit', stage, freshness, launchedTick: 10, categoryId: 'kit_computer' })] };
}

describe('product stage and markers (F7)', () => {
  it('names freshness as the trigger and recommends an update', () => {
    const x = stageExplain(game('decline', 0.1), 'p1', OLD_STAGES);
    expect(x?.why).toMatch(/freshness is 10%/);
    expect(x?.fix).toMatch(/update/);
  });

  it('names relative features as the trigger and says an update will not help', () => {
    const x = stageExplain(game('decline', 0.75), 'p1', OLD_STAGES);
    expect(x?.why).toMatch(/features have fallen under 60%/);
    expect(x?.fix).toMatch(/new version/);
    expect(x?.fix).toMatch(/not fix/);
  });

  it('M39 B2: with revenue stages on, decline reads revenue and an outdated product points at a remaster', () => {
    const g = game('decline', 0.9);
    const fresh = stageExplain({ ...g, products: g.products.map((p) => ({ ...p, last: { ...p.last, featureRel: 0.9 } })) }, 'p1', NEW_STAGES);
    expect(fresh?.why).toMatch(/recent revenue is more than 5% below/);
    expect(fresh?.fix).toMatch(/Update it/);
    const old = stageExplain({ ...g, products: g.products.map((p) => ({ ...p, last: { ...p.last, featureRel: 0.4 } })) }, 'p1', NEW_STAGES);
    expect(old?.why).toMatch(/outdated/);
    expect(old?.fix).toMatch(/Remaster/);
  });

  it('records a rival launch and a price cut in the product category', () => {
    const prev = game('maturity', 0.8);
    const rivalBase = createGame({ seed: 2, difficulty: 'normal' }).rivals[0];
    if (!rivalBase) throw new Error('no rival');
    const rp = (price: number, id: string): RivalProduct => ({ ...(rivalBase.products[0] ?? ({} as RivalProduct)), id, name: `R-${id}`, categoryId: 'kit_computer', status: 'live', price });
    const withRival = (products: RivalProduct[]): GameState => ({ ...prev, rivals: [{ ...rivalBase, products }, ...prev.rivals.slice(1)] });
    const a = withRival([rp(100, 'a')]);
    const b: GameState = { ...withRival([rp(80, 'a'), rp(90, 'b')]), tick: 101 };
    const text = productMarkers(a, b, 'p1').map((m) => `${m.kind}`).join(',');
    expect(text).toContain('rival-launch');
    expect(text).toContain('rival-price');
    expect(productMarkers(a, { ...a, tick: 101 }, 'p1')).toEqual([]);
  });

  it('flags a big revenue move with its causes', () => {
    const marks = [{ tick: 65, kind: 'rival-price' as const, text: 'Rival cut the price.' }];
    const r = biggestChange([2600, 1600], marks, 65);
    expect(r?.change).toBeCloseTo(-0.385, 2);
    expect(r?.causes).toHaveLength(1);
    expect(biggestChange([100, 105], marks, 65)).toBeNull();
  });
});
