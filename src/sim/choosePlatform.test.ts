// market.md §11 test 15: host families in choosePlatform (M16).
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import type { GameData } from './types';
import { choosePlatform } from './market';
import { MARKET_DATA, liveProduct, makeRival, makeRivalProduct, marketGame } from './test-utils';

const K = { ...BALANCE.market, hostIBExp: 0.7, feeElasticity: 2 };
const os = (id: string, installedBase: number) => makeRivalProduct({ id, categoryId: 'os', installedBase, users: 0 });
const kit = (id: string, installedBase: number) => makeRivalProduct({ id, categoryId: 'kit', installedBase, users: 0 });
/** MARKET_DATA with `app` hostable on kits as well as OSes. */
const TWO_HOSTS = {
  ...MARKET_DATA,
  categories: MARKET_DATA.categories.map((c) => (c.id === 'app' ? { ...c, hostCategories: ['os', 'kit'] } : c)),
} as GameData;

describe('choosePlatform host families', () => {
  it('sums an owner family and picks its biggest member', () => {
    const s = marketGame(MARKET_DATA, [], [makeRival('a', [os('a1', 60), os('a2', 50)]), makeRival('b', [os('b1', 100)])]);
    expect(choosePlatform(s, MARKET_DATA, K, 'app', 'r9')).toBe('a1');
  });

  it('a larger single host still beats a smaller family', () => {
    const s = marketGame(MARKET_DATA, [], [makeRival('a', [os('a1', 60), os('a2', 50)]), makeRival('b', [os('b1', 120)])]);
    expect(choosePlatform(s, MARKET_DATA, K, 'app', 'r9')).toBe('b1');
  });

  it('families are per host category: a phone-like kit does not add to the OS family', () => {
    const rivals = [makeRival('a', [os('a1', 60), os('a2', 50), kit('ak', 200)]), makeRival('b', [os('b1', 100)])];
    // app only allows OS hosts: A's kit is not a candidate, A's OS family (110) beats B (100).
    expect(choosePlatform(marketGame(MARKET_DATA, [], rivals), MARKET_DATA, K, 'app', 'r9')).toBe('a1');
    // Both allowed: A-kit (200) and A-os (110) are separate families; the kit family wins alone.
    const big = [makeRival('a', [os('a1', 60), os('a2', 50), kit('ak', 200)]), makeRival('b', [os('b1', 150)])];
    expect(choosePlatform(marketGame(TWO_HOSTS, [], big), TWO_HOSTS, K, 'app', 'r9')).toBe('ak');
    // If they were summed (310) A would also beat a 250 host; as separate families B's 250 wins.
    const b250 = [makeRival('a', [os('a1', 60), os('a2', 50), kit('ak', 200)]), makeRival('b', [os('b1', 250)])];
    expect(choosePlatform(marketGame(TWO_HOSTS, [], b250), TWO_HOSTS, K, 'app', 'r9')).toBe('b1');
  });

  it('fees apply per family', () => {
    const feeA = makeRival('a', [os('a1', 60), os('a2', 50)], {
      unlocked: { components: [], categories: [], businessModels: ['oneTime', 'platformFees'], segments: [] },
    });
    // 110^0.7 × 0.9^2 ≈ 21.8 < 100^0.7 ≈ 25.1
    const s = marketGame(MARKET_DATA, [], [feeA, makeRival('b', [os('b1', 100)])]);
    expect(choosePlatform(s, MARKET_DATA, K, 'app', 'r9')).toBe('b1');
    // The owner itself pays no fee on its own family.
    expect(choosePlatform(s, MARKET_DATA, K, 'app', 'a')).toBe('a1');
  });

  it('player SKUs form one family; ties go to the first candidate; no host gives null', () => {
    const player = [
      liveProduct({ id: 'p1', categoryId: 'os', installedBase: 40 }),
      liveProduct({ id: 'p2', categoryId: 'os', installedBase: 70 }),
      liveProduct({ id: 'p3', categoryId: 'os', installedBase: 0, stage: 'retired' }),
    ];
    const noFees = (st: ReturnType<typeof marketGame>) => ({
      ...st,
      research: { ...st.research, unlocked: { ...st.research.unlocked, businessModels: ['oneTime' as const] } },
    });
    const s = noFees(marketGame(MARKET_DATA, player, [makeRival('b', [os('b1', 100)])]));
    expect(choosePlatform(s, MARKET_DATA, K, 'app', 'r9')).toBe('p2');
    const tie = noFees(marketGame(MARKET_DATA, [liveProduct({ id: 'p1', categoryId: 'os', installedBase: 100 })], [makeRival('b', [os('b1', 100)])]));
    expect(choosePlatform(tie, MARKET_DATA, K, 'app', 'r9')).toBe('p1');
    expect(choosePlatform(marketGame(MARKET_DATA, [], []), MARKET_DATA, K, 'app', 'r9')).toBeNull();
    expect(choosePlatform(s, MARKET_DATA, K, 'kit', 'r9')).toBeNull();
  });
});
