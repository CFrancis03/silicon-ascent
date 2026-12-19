// Victory selector figures: every blocker states current and target numbers (docs/specs/victory.md UI section).
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { createGame } from './index';
import { victoryPaths } from './victorySelectors';
import type { GameState, PublicState, VictoryPath } from './types';

const V = BALANCE.victory;
const PUBLIC: PublicState = { ipoTick: 0, shares: 1e9, marketCap: 0, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 };
const base = (era = 6): GameState => {
  const s = createGame({ seed: 5, difficulty: 'normal' });
  return { ...s, world: { ...s.world, era } };
};
const valued = (s: GameState, valuation: number, isPublic = true): GameState => ({
  ...s,
  finance: { ...s.finance, valuation, public: isPublic ? { ...PUBLIC, marketCap: valuation } : null },
});
const view = (s: GameState, path: VictoryPath) => {
  const v = victoryPaths(s).find((p) => p.path === path);
  if (!v) throw new Error(path);
  return v;
};
const pct = (x: number): string => `${String(Math.round(x * 100))}%`;

describe('victoryPaths blockers carry current and target figures', () => {
  it('market cap: value of target, then not public, then weeks held', () => {
    const s = base();
    expect(view(valued(s, 1.2e12), 'marketCap').blocker).toMatch(/^Company value \$1\.2T of \$\d/);
    expect(view(valued(s, 1.2e12, false), 'marketCap').blocker).toMatch(/^Not public yet \(value \$1\.2T of \$/);
    const held = { ...valued(s, V.marketCap.threshold * DIFFICULTY.normal.marketCapBarMult * 1.1), victory: { ...s.victory, marketCapWeeks: 40 } };
    expect(view(held, 'marketCap').blocker).toBe(`Held 40 of ${String(V.marketCap.holdWeeks)} weeks`);
    if (V.marketCap.minEra > 1) expect(view(base(V.marketCap.minEra - 1), 'marketCap').blocker).toMatch(/^Opens in era/);
  });

  it('dominance: segments at the share bar, then the era gate', () => {
    // M35: the clock's rate follows: nothing held drains at maxFade.
    const bar = pct(Math.min(1, V.dominance.share * DIFFICULTY.normal.dominanceBarMult));
    expect(view(base(), 'dominance').blocker).toBe(`0 of ${String(V.dominance.segments)} segments at ${bar}+ (5th segment 0% vs ${bar} bar: clock ×−${V.dominance.maxFade.toFixed(1)})`);
    expect(view(base(V.dominance.minEra - 1), 'dominance').blocker).toBe(`Opens in era ${String(V.dominance.minEra)} (now ${String(V.dominance.minEra - 1)})`);
  });

  it('legacy: share, third-party, hosted, ecosystem, then weeks held', () => {
    const s = base();
    const share = (n: number): GameState => ({ ...s, market: { ...s.market, legacyShare: { player: n } } });
    expect(view(share(0.41), 'legacy').blocker).toBe(`Platform share 41% of ${pct(V.legacy.share)}`);
    const withEma = (v: Partial<GameState['victory']>): GameState => ({ ...share(0.99), victory: { ...s.victory, ...v } });
    expect(view(withEma({ thirdPartyEma: 0.1 }), 'legacy').blocker).toBe(`Third-party revenue 10% of ${pct(V.legacy.minThirdParty * DIFFICULTY.normal.legacyThirdPartyMult)}`);
    expect(view(withEma({ thirdPartyEma: 0.9, hostedFracEma: 0.01 }), 'legacy').blocker).toMatch(/^Hosted software 1% of \d+% of the market$/);
    const wpy = BALANCE.time.weeksPerYear;
    const eco = view(withEma({ thirdPartyEma: 0.9, hostedFracEma: 0.9, ecosystemEma: 63e9 / wpy }), 'legacy');
    expect(eco.blocker).toMatch(/^Ecosystem \$63B\/yr of \$\S+\/yr$/);
    expect(eco.ecosystem?.perYear).toBeCloseTo(63e9, -3);
    const held = view(withEma({ thirdPartyEma: 0.9, hostedFracEma: 0.9, ecosystemEma: (V.legacy.minEcosystem / wpy) * 2, legacyWeeks: 12 }), 'legacy');
    expect(held.blocker).toBe(`Held 12 of ${String(Math.round(V.legacy.holdWeeks * DIFFICULTY.normal.legacyBarMult))} weeks`);
  });

  it('integrated Legacy shows the lower share bar the owner needs', () => {
    const s = base();
    const owned = { ...s.research.owned, [V.legacy.integrated.doctrine]: 0 };
    const st: GameState = { ...s, research: { ...s.research, owned }, market: { ...s.market, legacyShare: { player: 0.3 } } };
    const v = view(st, 'legacy');
    expect(v.integrated?.share).toBe(V.legacy.integrated.share);
    expect(v.blocker).toBe(`Platform share 30% of ${pct(V.legacy.integrated.share)}`);
    expect(view(s, 'legacy').integrated).toBeNull();
  });

  it('closed Legacy (VI + Walled Garden): no share or third-party row, device share then its own ecosystem target', () => {
    const s = base();
    const owned = { ...s.research.owned, [V.legacy.integrated.doctrine]: 0, [V.legacy.closed.doctrine]: 0 };
    const closed = (v: Partial<GameState['victory']>): GameState => ({
      ...s,
      research: { ...s.research, owned },
      market: { ...s.market, legacyShare: { player: 0 } },
      victory: { ...s.victory, thirdPartyEma: 0, hostedFracEma: 0.9, ...v },
    });
    const dev = view(closed({ deviceShareEma: 0.1 }), 'legacy');
    expect(dev.blocker).toBe(`Device share 10% of ${pct(V.legacy.closed.deviceShare)}`);
    expect(dev.integrated).toBeNull();
    expect(dev.closed?.deviceShare).toBe(V.legacy.closed.deviceShare);
    expect(dev.ecosystem?.target).toBe(V.legacy.closed.minEcosystem);
    const wpy = BALANCE.time.weeksPerYear;
    const eco = view(closed({ deviceShareEma: 0.9, ecosystemEma: 20e9 / wpy }), 'legacy');
    expect(eco.blocker).toBe(`Ecosystem $20B/yr of $${String(V.legacy.closed.minEcosystem / 1e9)}B/yr`);
  });
});

describe('victoryPaths moonshot progress', () => {
  it('no moonshot started: says so, no progress object', () => {
    const v = view(base(), 'moonshot');
    expect(v.blocker).toBe('No victory moonshot started');
    expect(v.moonshot).toBeNull();
  });

  it('a moonshot in flight shows research points, chance and compute instead of 0%', () => {
    const s = base(6);
    const owned = { ...s.research.owned, ai_transformers: 0, ai_scaling_laws: 0 };
    const st: GameState = { ...s, research: { ...s.research, owned, progress: { ai_agi: 1e5 }, active: ['ai_agi'], queue: ['ai_agi'] } };
    const v = view(st, 'moonshot');
    const m = v.moonshot;
    expect(m?.nodeId).toBe('ai_agi');
    expect(m?.done).toBe(1e5);
    expect(m?.cost).toBeGreaterThan(1e5);
    expect(m?.fraction).toBeCloseTo(1e5 / (m?.cost ?? 1), 9);
    expect(m?.chance).toBeGreaterThan(0);
    expect(m?.active).toBe(true);
    expect(m?.computeNeed).toBeGreaterThan(0);
    expect(v.blocker).toMatch(/^Artificial General Intelligence 100k of \S+ RP, \d+% chance/);
    expect(v.progress).toBeGreaterThan(0);
  });

  it('started with no points yet, paused, and failed with a cooldown', () => {
    const s = base(6);
    const started: GameState = { ...s, research: { ...s.research, active: ['ai_agi'], queue: ['ai_agi'] } };
    expect(view(started, 'moonshot').blocker).toMatch(/^Artificial General Intelligence 0 of \S+ RP, \d+% chance/);
    const paused: GameState = { ...s, research: { ...s.research, progress: { ai_agi: 5e4 } } };
    expect(view(paused, 'moonshot').blocker).toMatch(/RP, not queued$/);
    const failed: GameState = { ...paused, tick: 10, research: { ...paused.research, moonshots: { ai_agi: { attempts: 1, cooldownUntil: 36, completed: false } } } };
    expect(view(failed, 'moonshot').blocker).toMatch(/RP, retry in 26 wk$/);
  });
});
