// Pure logic of the Market screen: headline, badges, opportunity, history helpers, why line, tab status.
import { describe, expect, it } from 'vitest';
import type { CapacityInfo, MarketHistorySeries, RevenueBreakdown, SegmentDetail } from '../../../sim';
import { FEATURE_DIMS } from '../../../sim';
import { computeBadges } from './badges';
import type { BadgeInput } from './badges';
import { MUI } from './constants';
import { marketHeadline, sentenceText } from './headline';
import type { HeadlineInput } from './headline';
import { shareAt } from './history';
import { fmtGrowth, fmtShare } from './rows';
import type { SegRow } from './rows';
import { capacityStatus, revenueStatus } from './tabStatus';
import { rankWants } from './wants';
import { whyLine } from './why';
import type { WhyInfo } from './why';

const input = (over: Partial<BadgeInput> & { id: string }): BadgeInput => ({
  targetable: true,
  buildable: true,
  size: 1e6,
  growth: 0.1,
  myShare: 0,
  share13: 0,
  top: 0,
  youFirst: false,
  ...over,
});

const kind = (rows: BadgeInput[], id: string) => computeBadges(rows).get(id)?.kind ?? null;

describe('status badges', () => {
  it('Locked, Losing ground, Leader, Gaining, Opportunity, Can\'t build yet, none', () => {
    expect(kind([input({ id: 'a', targetable: false })], 'a')).toBe('locked');
    expect(kind([input({ id: 'a', myShare: 0.2, share13: 0.4, top: 0.3 })], 'a')).toBe('losing');
    expect(kind([input({ id: 'a', myShare: 0.6, share13: 0.6, youFirst: true })], 'a')).toBe('leader');
    expect(kind([input({ id: 'a', myShare: 0.1, share13: 0.05, top: 0.8 })], 'a')).toBe('gaining');
    expect(kind([input({ id: 'a', myShare: 0, share13: 0 })], 'a')).toBe('opportunity');
    expect(kind([input({ id: 'a', buildable: false })], 'a')).toBe('cantBuild');
    // Opportunity needs headroom share: a tiny segment next to a big one gets none.
    const rows = [input({ id: 'a', size: 1e9 }), input({ id: 'b', size: 1e6 }), input({ id: 'c', size: 1e6 })];
    expect(kind(rows, 'c')).toBeNull();
  });

  it('priority holds: Losing ground beats Opportunity and Leader', () => {
    const losingAndOpen = input({ id: 'a', myShare: 0.1, share13: 0.3, top: 0.2 });
    expect(kind([losingAndOpen], 'a')).toBe('losing');
    const leaderAndGaining = input({ id: 'a', myShare: 0.5, share13: 0.3, youFirst: true });
    expect(kind([leaderAndGaining], 'a')).toBe('leader');
  });

  it('shows no trend badge with less than 13 weeks of history', () => {
    expect(kind([input({ id: 'a', myShare: 0.1, share13: null, top: 0.8 })], 'a')).not.toBe('losing');
    expect(kind([input({ id: 'a', myShare: 0.3, share13: null, top: 0.5 })], 'a')).not.toBe('gaining');
    expect(computeBadges([input({ id: 'a', share13: null })]).get('a')?.delta).toBeNull();
  });

  it('needs a base share before it calls a trend', () => {
    // 0.01 -> 0 is below trendMinBase: no Losing ground.
    expect(kind([input({ id: 'a', myShare: 0, share13: 0.01 })], 'a')).not.toBe('losing');
  });

  it('opportunity goes to the top two eligible rows by headroom, if each is at least 10% of the total', () => {
    // Equal growth and no shares: headroom is proportional to size.
    const sized = (a: number, b: number, c: number) => [input({ id: 'a', size: a }), input({ id: 'b', size: b }), input({ id: 'c', size: c })];
    const r1 = computeBadges(sized(60, 30, 10));
    expect([r1.get('a')?.kind, r1.get('b')?.kind, r1.get('c')?.kind]).toEqual(['opportunity', 'opportunity', null]);
    const r2 = computeBadges(sized(60, 35, 5));
    expect([r2.get('a')?.kind, r2.get('b')?.kind, r2.get('c')?.kind]).toEqual(['opportunity', 'opportunity', null]);
    // Only one row is above the cut: 90/5/5 gives the badge to a alone.
    const r3 = computeBadges(sized(90, 5, 5));
    expect([r3.get('a')?.kind, r3.get('b')?.kind, r3.get('c')?.kind]).toEqual(['opportunity', null, null]);
  });

  it('a Leader row never gets Opportunity, and a rival-held segment is discounted', () => {
    const leader = input({ id: 'a', size: 1e9, myShare: 0.5, share13: 0.5, youFirst: true });
    const other = input({ id: 'b', size: 1e6 });
    const r = computeBadges([leader, other]);
    expect(r.get('a')?.kind).toBe('leader');
    expect(r.get('a')?.headroom).toBeNull();
    const held = computeBadges([input({ id: 'a', size: 100, top: 0.8 }), input({ id: 'b', size: 100 })]);
    expect((held.get('a')?.headroom ?? 0) / (held.get('b')?.headroom ?? 1)).toBeCloseTo(0.6, 6);
  });
});

// --- headline ---------------------------------------------------------------------------------------------------

function row(over: Partial<SegRow> & { id: string; name: string }): SegRow {
  return {
    order: 0,
    size: 1e6,
    weeklySpend: 1e4,
    growth: 0.1,
    targetable: true,
    buildable: true,
    brandTrack: 'consumer',
    priceSensitivity: 1,
    myShare: 0,
    share13: null,
    delta: null,
    spark: [],
    top: 0,
    youFirst: false,
    youRank: null,
    leader: null,
    owners: [],
    yours: [],
    badge: { kind: null, headroom: null, delta: null },
    size52: null,
    revenue: null,
    summary: {} as SegRow['summary'],
    ...over,
  };
}

const numbers = (s: string) => s.match(/\d[\d,.]*/g) ?? [];
const text = (i: HeadlineInput) => marketHeadline(i).map(sentenceText);
const base: HeadlineInput = { rows: [], liveProducts: 0, developing: [], eraName: 'The Network Era', weeksSinceEra: null };

describe('marketHeadline', () => {
  const home = row({ id: 'home', name: 'Home Users', order: 0, growth: 0.1, size: 5e6 });
  const ent = row({ id: 'ent', name: 'Enterprise', order: 1, growth: 0.4, size: 3e6, badge: { kind: 'opportunity', headroom: 9e6, delta: null } });

  it('P1 + M2: nothing on sale, the top opening has no product of yours', () => {
    const t = text({ ...base, rows: [home, ent] });
    expect(t).toEqual(['You have nothing on sale yet.', 'Enterprise is growing fastest and you have no product there.']);
  });

  it('P2: first product in development names its target', () => {
    const t = text({ ...base, rows: [home, ent], developing: ['home'] });
    expect(t[0]).toBe('Your first product is in development, aimed at Home Users.');
  });

  it('P3: leads some segments, with and without a segment losing ground', () => {
    const lead = row({ id: 'a', name: 'Alpha', myShare: 0.6, badge: { kind: 'leader', headroom: null, delta: 0 } });
    const lose = row({ id: 'b', name: 'Beta', myShare: 0.1, delta: -0.2, badge: { kind: 'losing', headroom: null, delta: -0.2 } });
    const worse = row({ id: 'c', name: 'Gamma', myShare: 0.05, delta: -0.3, badge: { kind: 'losing', headroom: null, delta: -0.3 } });
    expect(text({ ...base, rows: [lead, home, ent], liveProducts: 1 })[0]).toBe('You lead 1 of 3 segments.');
    expect(text({ ...base, rows: [lead, lose, worse], liveProducts: 1 })[0]).toBe('You lead 1 of 3 segments, but you are losing ground in Gamma.');
  });

  it('P4: leads none; names the best segment and says when it is slipping', () => {
    const a = row({ id: 'a', name: 'Alpha', myShare: 0.2, size: 1, badge: { kind: null, headroom: null, delta: 0 } });
    const b = row({ id: 'b', name: 'Beta', myShare: 0.12, delta: -0.1, badge: { kind: 'losing', headroom: null, delta: -0.1 } });
    expect(text({ ...base, rows: [a, b], liveProducts: 1 })[0]).toBe('You lead no segment. Your best is Alpha at 20% (a segment counts as led from 30% share).');
    const slipping = { ...a, badge: { kind: 'losing' as const, headroom: null, delta: -0.1 } };
    expect(text({ ...base, rows: [slipping, b], liveProducts: 1 })[0]).toBe('You lead no segment. Your best is Alpha at 20%, and it is slipping (a segment counts as led from 30% share).');
  });

  it('P4b: 39% is not "led" while a rival holds 43%: the headline names the rival (M24)', () => {
    const g = row({
      id: 'g', name: 'Gamers', myShare: 0.39, size: 1, badge: { kind: null, headroom: null, delta: 0 },
      leader: { id: 'ironclad', name: 'Ironclad', share: 0.43, isYou: false },
    });
    expect(text({ ...base, rows: [g], liveProducts: 1 })[0]).toBe(
      'You lead no segment. Your best is Gamers at 39%, second to Ironclad (43%): leading needs the top share as well as 30%.',
    );
    // Below the minimum the original wording stays.
    const low = { ...g, myShare: 0.2 };
    expect(text({ ...base, rows: [low], liveProducts: 1 })[0]).toMatch(/\(a segment counts as led from 30% share\)\.$/);
  });

  it('M0: an era that began 3 weeks ago', () => {
    expect(text({ ...base, rows: [home], liveProducts: 1, weeksSinceEra: 3 })[1]).toBe('The Network Era began: segment sizes and buyer tastes have shifted.');
    expect(text({ ...base, rows: [home], liveProducts: 1, weeksSinceEra: MUI.eraNewsWeeks + 1 })[1]).not.toMatch(/began/);
  });

  it('M1: every segment locked or unbuildable', () => {
    const locked = row({ id: 'g', name: 'Government', targetable: false, buildable: false, badge: { kind: 'locked', headroom: null, delta: null } });
    expect(text({ ...base, rows: [locked] })).toEqual(['You have nothing on sale yet.', 'No market is open to you yet. Unlock a product category on the Tech Tree.']);
  });

  it('M2 (not fastest) and M3: the top opening, without and with a product of yours', () => {
    const bigSlow = row({ id: 'big', name: 'Big', growth: 0.05, size: 9e6, badge: { kind: 'opportunity', headroom: 9e6, delta: null } });
    const fast = row({ id: 'fast', name: 'Fast', growth: 0.5, size: 1e6 });
    expect(text({ ...base, rows: [bigSlow, fast] })[1]).toBe('Big is the biggest opening, and you have no product there.');
    const mine = row({ id: 'm', name: 'Mine', myShare: 0.12, yours: [{ productId: 'p', name: 'P', pool: 'x', poolShare: 0.1 }], badge: { kind: 'opportunity', headroom: 1, delta: 0 } });
    expect(text({ ...base, rows: [mine], liveProducts: 1 })[1]).toBe('Mine has the most room left: you hold 12% of it.');
  });

  it('M4: no opening, with and without segments losing', () => {
    const quiet = row({ id: 'q', name: 'Quiet' });
    expect(text({ ...base, rows: [quiet], liveProducts: 1 })[1]).toBe('No clear opening right now. New categories on the Tech Tree reach more buyers.');
    const lose = row({ id: 'l', name: 'Lose', badge: { kind: 'losing', headroom: null, delta: -0.1 } });
    expect(text({ ...base, rows: [quiet, lose], liveProducts: 1 })[1]).toBe('No clear opening right now. Fix the segments you are losing first.');
  });

  it('always gives two sentences with at most 3 numbers, and makes segment names clickable', () => {
    const cases: HeadlineInput[] = [
      { ...base },
      { ...base, rows: [home, ent] },
      { ...base, rows: [home, ent], developing: ['ent'] },
      { ...base, rows: [home, ent], liveProducts: 2, weeksSinceEra: 2 },
      { ...base, rows: [row({ id: 'a', name: 'Alpha', myShare: 0.6, badge: { kind: 'leader', headroom: null, delta: 0 } }), ent], liveProducts: 3 },
    ];
    for (const c of cases) {
      const h = marketHeadline(c);
      expect(h).toHaveLength(2);
      expect(numbers(h.map(sentenceText).join(' ')).length).toBeLessThanOrEqual(3);
    }
    const links = marketHeadline({ ...base, rows: [home, ent] })[1]?.filter((p) => typeof p !== 'string');
    expect(links).toEqual([{ segmentId: 'ent', label: 'Enterprise' }]);
  });
});

// --- history, formats, wants ------------------------------------------------------------------------------------

describe('history and formats', () => {
  const hist: MarketHistorySeries = {
    segmentId: 's',
    ticks: [10, 14, 18, 19, 20],
    size: [1, 1, 1, 1, 1],
    playerRevenue: [0, 0, 0, 0, 0],
    shares: { player: [0.1, 0.2, 0.3, 0.4, 0.5] },
  };
  it('shareAt returns the sample at or before tick - ticksAgo, null when history is shorter', () => {
    expect(shareAt(hist, 'player', 0)).toBe(0.5);
    expect(shareAt(hist, 'player', 2)).toBe(0.3);
    expect(shareAt(hist, 'player', 3)).toBe(0.2);
    expect(shareAt(hist, 'player', 10)).toBe(0.1);
    expect(shareAt(hist, 'player', 11)).toBeNull();
    expect(shareAt(hist, 'ghost', 0)).toBe(0);
    expect(shareAt(null, 'player', 0)).toBeNull();
  });

  it('formats the share column: dash for 0, <1% below 0.5%, whole percent otherwise', () => {
    expect(fmtShare(0)).toBe('—');
    expect(fmtShare(0.004)).toBe('<1%');
    expect(fmtShare(0.005)).toBe('1%');
    expect(fmtShare(0.347)).toBe('35%');
    expect(fmtGrowth(0.214)).toBe('+21%');
    expect(fmtGrowth(-0.04)).toBe('-4%');
  });

  it('ranks wants: weights >= 0.05, highest first, at most six, arrows follow `moving`', () => {
    const fw = [0.3, 0.04, 0.2, 0.1, 0.05, 0.06, 0.07, 0.01];
    const drift = { features: FEATURE_DIMS.map((dim, i) => ({ dim, start: 0, now: fw[i] ?? 0, target: 0.5, delta: 0.2, moving: i === 2 })) } as never;
    const w = rankWants(fw, drift);
    expect(w.map((x) => x.index)).toEqual([0, 2, 3, 6, 5, 4]);
    expect(w.map((x) => x.moving)).toEqual([false, true, false, false, false, false]);
    expect(rankWants([0.01, 0.02], undefined)).toEqual([]);
  });
});

// --- why line ---------------------------------------------------------------------------------------------------

describe('why line', () => {
  const parts = { feature: 0, quality: 0, brand: 0, price: 0, fresh: 0, network: 0, ecosystem: 0, host: 0, sales: 0, offTarget: 0, ads: 0, total: 0, featureRel: 1 };
  const cmp = (name: string, owner: string, over: object = {}) => ({
    productId: name,
    name,
    ownerId: owner,
    ownerName: owner,
    poolShare: 0.2,
    dims: FEATURE_DIMS.map(() => 1),
    quality: 50,
    effPrice: 100,
    refPrice: 100,
    awareness: 0.3,
    freshness: 1,
    fill: 1,
    parts,
    ...over,
  });
  const detail = (over: Partial<SegmentDetail>): SegmentDetail => ({
    segmentId: 's',
    targetable: true,
    buildable: true,
    pools: [{ categoryId: 'c', name: 'Kits', weeklySpend: 1, mix: 1, buildable: true, hasMine: true }],
    poolId: 'c',
    poolMaxDims: FEATURE_DIMS.map(() => 1),
    mine: cmp('Mine', 'player'),
    rival: cmp('Acme Kit', 'Acme'),
    gap: [],
    unlock: [],
    ...over,
  });
  const info: WhyInfo = { poolName: 'Kits', track: 'consumer', fw: FEATURE_DIMS.map((_, i) => (i === 0 ? 0.1 : i === 1 ? 0.6 : 0.2)), segmentName: (id) => id, mineTarget: 'home', channel: 'ops' };

  it('names awareness, price and the features dimension with its rank', () => {
    const aw = whyLine(detail({ gap: [{ term: 'awareness', value: -3 }, { term: 'price', value: -0.1 }] }), info);
    expect(aw.term).toBe('awareness');
    expect(aw.text).toBe('Too few buyers know your product. Raise its marketing budget.');
    expect(aw.prefix).toBe("Why you're behind:");
    expect(whyLine(detail({ gap: [{ term: 'price', value: -1.1 }, { term: 'quality', value: 0 }] }), info).text).toMatch(/too expensive/);
    const rivalDims = FEATURE_DIMS.map((_, i) => (i === 1 ? 5 : 1));
    const f = whyLine(detail({ rival: cmp('Acme Kit', 'Acme', { dims: rivalDims }), gap: [{ term: 'features', value: -1 }] }), info);
    expect(f.text).toBe(`Acme Kit has better ${FEATURE_DIMS[1] as string}, and buyers here rank ${FEATURE_DIMS[1] as string} 1st of ${String(FEATURE_DIMS.length)} features. Research or redesign for ${FEATURE_DIMS[1] as string}.`);
  });

  it('says which rival it compares with when the segment leader is someone else (F24)', () => {
    const gap = [{ term: 'price' as const, value: -1.1 }];
    const other = whyLine(detail({ gap }), { ...info, leaderName: 'Grandmark' });
    expect(other.text).toBe('You are too expensive for these buyers next to Acme Kit. (Acme Kit is the top rival in Kits; Grandmark leads the segment overall.)');
    expect(whyLine(detail({ gap }), { ...info, leaderName: 'Acme' }).text).toBe('You are too expensive for these buyers next to Acme Kit.');
    expect(whyLine(detail({ gap }), info).text).not.toMatch(/leads the segment/);
  });

  it('handles no product, no rival, leading and close', () => {
    expect(whyLine(detail({ mine: null }), info).text).toBe('You have no product in Kits. Acme Kit leads it.');
    expect(whyLine(detail({ mine: null, rival: null }), info).text).toBe('Nobody sells Kits here yet.');
    expect(whyLine(detail({ rival: null }), info).text).toMatch(/^No rival sells Kits here yet\. Your share is limited by/);
    expect(whyLine(detail({ gap: [{ term: 'price', value: 0.5 }, { term: 'quality', value: 0.1 }] }), info).text).toMatch(/^You lead Kits here\./);
    const close = whyLine(detail({ gap: [{ term: 'price', value: -0.05 }, { term: 'quality', value: 0.01 }] }), info);
    expect(close.kind).toBe('close');
    expect(close.prefix).toBeNull();
  });
});

// --- tab badges -------------------------------------------------------------------------------------------------

describe('tab status', () => {
  const cap = (util: number, over: Partial<CapacityInfo> = {}): CapacityInfo => {
    const ch = (channel: 'ops' | 'sales' | 'support', u: number) => ({ channel, cap: 100, inHouse: 100, contract: 0, limit: 0, fee: 0, load: u * 100, fill: 1, utilization: u, products: [] });
    return { channels: { ops: ch('ops', util), sales: ch('sales', 0), support: ch('support', 0) }, computeShortfall: 0, stockoutEma: 0, stockoutTolerance: 0.1, ...over };
  };
  it('capacity: bad at 1.2, warn at 0.9, none at 0.5; compute shortfall is bad', () => {
    expect(capacityStatus(cap(1.2)).level).toBe('bad');
    expect(capacityStatus(cap(0.9)).level).toBe('warn');
    expect(capacityStatus(cap(0.5)).level).toBeNull();
    // M26 L16: a compute shortfall is only an issue when it throttles something.
    const NOT_BUNDLED = { bundled: 0, bundledCost: 0, bundledMult: 1.5 };
    const throttles = { shortfall: 0.2, throttled: ['cloud 1'], researchThrottled: false, canBuy: false, ...NOT_BUNDLED };
    expect(capacityStatus(cap(0.5, { computeShortfall: 0.2 }), throttles).level).toBe('bad');
    expect(capacityStatus(cap(0.5, { computeShortfall: 0.2 }), throttles).issues[0]).toBe(
      'Compute is 20% short, throttling cloud 1 (sales capped). Compute cannot be bought yet: research a cloud or datacenter technology.',
    );
    expect(capacityStatus(cap(0.5, { computeShortfall: 1 }), { shortfall: 1, throttled: [], researchThrottled: false, canBuy: false, ...NOT_BUNDLED }).level).toBeNull();
    expect(capacityStatus(cap(1.2)).issues[0]).toMatch(/Ops is at 120%/);
  });
  it('revenue: bad when gross profit is negative', () => {
    const rev = (grossProfit: number) => ({ grossProfit, products: [] }) as unknown as RevenueBreakdown;
    const game = { tick: 100, products: [] } as never;
    expect(revenueStatus(game, rev(-1)).level).toBe('bad');
    expect(revenueStatus(game, rev(1)).level).toBeNull();
  });
});
