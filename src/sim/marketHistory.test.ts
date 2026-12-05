// M11 sim: history.market (per-segment owner shares, size and player revenue, downsampled) and save v3.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { applyAction, createGame, deserialize, makeContext, serialize, step } from './index';
import {
  decodeDeltas,
  decodeMoney,
  emptyMarketHistory,
  encodeDeltas,
  encodeInt,
  encodeMoney,
  marketHistoryError,
} from './marketHistory';
import { MIGRATIONS, SAVE_VERSION, migrate } from './save';
import { marketHistory, marketHistoryAll } from './selectors';
import { createRng, seedRngState } from './rng';
import { MARKET_DATA, liveProduct, makeRival, makeRivalProduct, marketGame, runMarket } from './test-utils';
import type { Balance, GameState, TickContext } from './types';

const H = BALANCE.history.market;

/** Garage run on the real content: the founder builds a kit computer for hobbyists and sells it against the rivals. */
function garage(weeks: number, balance: Balance = BALANCE): { s: GameState; ctx: TickContext } {
  let s = createGame({ seed: 3, difficulty: 'normal' }, undefined, balance);
  const ctx = makeContext(s, undefined, balance);
  const founder = s.company.staff[0];
  const r = applyAction(
    s,
    {
      type: 'designProduct',
      design: {
        name: 'Garage Kit',
        categoryId: 'kit_computer',
        componentIds: ['cpu_8bit', 'mem_sram_4k'],
        qualityTarget: 60,
        price: 600,
        businessModel: 'oneTime',
        targetSegmentId: 'hobbyist',
        marketingBudget: 150,
        platformId: null,
        devMode: 'normal',
      },
      team: founder ? [founder.id] : [],
    },
    ctx,
  );
  expect(r.error).toBeNull();
  s = r.state;
  for (let t = 0; t < weeks && s.status === 'running'; t++) s = step(s, [], ctx);
  return { s, ctx };
}

describe('codec', () => {
  it('round-trips signed integers of any size through delta strings', () => {
    const rng = createRng(seedRngState(9));
    const values = [0, 1, -1, 15, 16, -16, 31, 32, 1000, -1000, 13_001, 2 ** 40, -(2 ** 40)];
    for (let i = 0; i < 500; i++) values.push(rng.int(-20_000, 20_000));
    const s = encodeDeltas(values);
    expect(s).toMatch(/^[A-Za-z0-9_-]*$/);
    expect(decodeDeltas(s)).toEqual(values);
    expect(decodeDeltas(encodeDeltas(values, 7), 7)).toEqual(values);
    // Small steps cost one character each.
    expect(encodeDeltas([1, 2, 3, 3, 2])).toHaveLength(5);
    expect(encodeInt(0)).toBe('A');
  });

  it('rejects malformed strings', () => {
    expect(decodeDeltas('AB!')).toBeNull();
    expect(decodeDeltas('A g')).toBeNull();
    expect(decodeDeltas('Ag')).toBeNull(); // cut off mid-number
    expect(decodeDeltas('')).toEqual([]);
  });

  it('money encoding keeps ~0.23% precision and maps < $1 to 0', () => {
    for (const x of [1, 3.5, 999, 1.234e6, 2.86e11, 1.5e12]) {
      expect(Math.abs(decodeMoney(encodeMoney(x, H), H) / x - 1)).toBeLessThan(0.0012);
    }
    expect(encodeMoney(0, H)).toBe(0);
    expect(encodeMoney(0.5, H)).toBe(0);
    expect(decodeMoney(0, H)).toBe(0);
  });
});

describe('market.playerSegmentRevenue', () => {
  it("splits each player product's revenue over the segments it sold in", () => {
    const rival = makeRival('r1', [makeRivalProduct({ id: 'r1-kit' })]);
    const s = runMarket(marketGame(MARKET_DATA, [liveProduct({ id: 'p1' })], [rival]), 3);
    const rev = s.market.playerSegmentRevenue;
    const p1 = s.products[0];
    // The fixture kit sells in Home (its target) and Business.
    expect(Object.keys(rev).sort()).toEqual(['biz', 'home']);
    expect((rev.home ?? 0) + (rev.biz ?? 0)).toBeCloseTo(p1?.last.revenue ?? -1, 6);
    expect(rev.home).toBeGreaterThan(rev.biz ?? 0);
  });
});

describe('history.market recording', () => {
  it('keeps the last recentWeeks samples weekly and older ones every olderEveryWeeks, aligned in every series', () => {
    const { s } = garage(300);
    const hm = s.history.market;
    expect(marketHistoryError(hm)).toBeNull();
    const all = marketHistoryAll(s);
    const ids = Object.keys(all);
    expect(ids.sort()).toEqual(Object.keys(s.market.segments).sort());
    const h = all.hobbyist;
    if (!h) throw new Error('no hobbyist history');
    const recent = h.ticks.slice(-H.recentWeeks);
    const older = h.ticks.slice(0, -H.recentWeeks);
    expect(recent).toEqual(Array.from({ length: H.recentWeeks }, (_, i) => s.tick - H.recentWeeks + i));
    expect(older.length).toBe(hm.oldCount);
    expect(older.every((t) => t % H.olderEveryWeeks === 0)).toBe(true);
    expect(older).toEqual(Array.from({ length: older.length }, (_, i) => i * H.olderEveryWeeks));
    for (const seg of Object.values(all)) {
      expect(seg.size).toHaveLength(seg.ticks.length);
      expect(seg.playerRevenue).toHaveLength(seg.ticks.length);
      for (const series of Object.values(seg.shares)) expect(series).toHaveLength(seg.ticks.length);
    }
  });

  it("the newest sample matches this week's segment sizes, owner shares and player revenue", () => {
    const { s } = garage(160);
    let sawRevenue = false;
    for (const id in s.market.segments) {
      const h = marketHistory(s, id);
      if (!h) throw new Error(`no history for ${id}`);
      const last = h.ticks.length - 1;
      expect(h.ticks[last]).toBe(s.tick - 1);
      const size = s.market.segments[id]?.size ?? 0;
      expect(Math.abs((h.size[last] ?? 0) / size - 1)).toBeLessThan(0.0012);
      const rev = s.market.playerSegmentRevenue[id] ?? 0;
      if (rev >= 1) {
        sawRevenue = true;
        expect(Math.abs((h.playerRevenue[last] ?? 0) / rev - 1)).toBeLessThan(0.0012);
      } else expect(h.playerRevenue[last]).toBe(0);
      const shares = s.market.segmentShares[id] ?? {};
      for (const owner in shares) {
        const want = shares[owner] ?? 0;
        if (want < 0.5 / H.shareScale) continue;
        expect(Math.abs((h.shares[owner]?.[last] ?? -1) - want), `${id}/${owner}`).toBeLessThanOrEqual(0.5 / H.shareScale + 1e-12);
      }
    }
    expect(sawRevenue).toBe(true);
    expect(Object.keys(marketHistory(s, 'hobbyist')?.shares ?? {})).toContain('player');
    expect(marketHistory(s, 'no-such-segment')).toBeNull();
  });

  it('honours the retention numbers in balance.ts', () => {
    const B: Balance = { ...BALANCE, history: { ...BALANCE.history, market: { ...H, recentWeeks: 10, olderEveryWeeks: 13 } } };
    const { s } = garage(100, B);
    const h = marketHistory(s, 'hobbyist', B);
    expect(h?.ticks).toEqual([0, 13, 26, 39, 52, 65, 78, ...Array.from({ length: 10 }, (_, i) => 90 + i)]);
  });

  it('a shorter recentWeeks (balance change on an old save) trims the recent part at the next tick', () => {
    const { s, ctx } = garage(150);
    expect(s.history.market.recentCount).toBe(H.recentWeeks);
    const B: Balance = { ...BALANCE, history: { ...BALANCE.history, market: { ...H, recentWeeks: 10 } } };
    const next = step(s, [], { ...ctx, balance: B });
    expect(next.history.market.recentCount).toBe(10);
    expect(marketHistoryError(next.history.market)).toBeNull();
    const ticks = marketHistory(next, 'hobbyist', B)?.ticks ?? [];
    expect(ticks.slice(-10)).toEqual(Array.from({ length: 10 }, (_, i) => s.tick - 9 + i));
    expect(ticks.slice(0, -10).every((t) => t % H.olderEveryWeeks === 0)).toBe(true);
    expect(ticks.slice(0, -10).at(-1)).toBe(140);
  });

  it('a full-length run keeps the market history under 150 KB of JSON', () => {
    // Enough cash to never go bankrupt: the garage kit sells against the real rivals through all six eras.
    const RICH: Balance = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e13 } };
    const { s } = garage(BALANCE.time.endTick, RICH);
    expect(s.tick).toBeGreaterThan(BALANCE.time.endTick - 10);
    expect(JSON.stringify(s.history.market).length).toBeLessThan(150_000);
  }, 60_000);

  it('is deterministic and never feeds back into the simulation', () => {
    const a = garage(200).s;
    const b = garage(200).s;
    expect(serialize(a)).toBe(serialize(b));
    // Wipe the recorded history mid-run: everything except history.market plays on identically.
    const { s: mid, ctx } = garage(120);
    let x = mid;
    let y: GameState = { ...mid, history: { ...mid.history, market: emptyMarketHistory() } };
    for (let i = 0; i < 80; i++) {
      x = step(x, [], ctx);
      y = step(y, [], ctx);
    }
    const strip = (s: GameState) => JSON.stringify({ ...s, history: { ...s.history, market: null } });
    expect(strip(y)).toBe(strip(x));
    expect(marketHistory(y, 'hobbyist')?.ticks).toHaveLength(80);
  });
});

describe('save v3', () => {
  it('round-trips byte-identically with a full market history', () => {
    const { s } = garage(400);
    expect(s.history.market.oldCount).toBeGreaterThan(0);
    const json = serialize(s);
    expect(serialize(deserialize(json))).toBe(json);
    expect(deserialize(json)).toEqual(s);
  });

  it('migrates v2 → v3: empty market history, then plays on exactly like the original', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(3);
    const { s: mid, ctx } = garage(150);
    const raw = JSON.parse(serialize(mid)) as Record<string, Record<string, unknown>>;
    delete raw.history?.market;
    delete raw.market?.playerSegmentRevenue;
    const v2 = JSON.stringify({ ...raw, version: 2 });
    const loaded = deserialize(v2);
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.history.market).toEqual(emptyMarketHistory());
    expect(loaded.market.playerSegmentRevenue).toEqual({});
    expect(loaded.history.cash).toEqual(mid.history.cash);
    let a = mid;
    let b = loaded;
    for (let i = 0; i < 30; i++) {
      a = step(a, [], ctx);
      b = step(b, [], ctx);
    }
    // (v3 → v4 drops the replay log: the migrated run is unverifiable, otherwise identical.)
    const strip = (s: GameState) => JSON.stringify({ ...s, history: { ...s.history, market: null }, replay: null });
    expect(strip(b)).toBe(strip(a));
    expect(marketHistory(b, 'hobbyist')?.ticks).toEqual(Array.from({ length: 30 }, (_, i) => mid.tick + i));
    expect(serialize(deserialize(serialize(b)))).toBe(serialize(b));
    // The migration itself, on a bare object.
    expect(migrate({ version: 2, history: { cash: [1] }, market: {} }, MIGRATIONS, 3)).toEqual({
      version: 3,
      history: { cash: [1], market: emptyMarketHistory() },
      market: { playerSegmentRevenue: {} },
    });
  });

  it('a v3 save without history.market (partial) loads with an empty one', () => {
    const { s } = garage(20);
    const raw = JSON.parse(serialize(s)) as { history: Record<string, unknown> };
    delete raw.history.market;
    expect(deserialize(JSON.stringify(raw)).history.market.segments).toEqual({});
  });

  it('rejects malformed market history as a corrupt save', () => {
    const { s } = garage(130);
    const json = serialize(s);
    type Series = { old: unknown; oldLast: unknown; recent: unknown; recentBase: unknown; last: unknown };
    type Hm = { oldCount: unknown; recentCount: unknown; ticks: Series; segments: Record<string, { size: Series; revenue: Series; shares: Record<string, Series> }> };
    type Save = { history: { market: unknown; cash: unknown }; market: Record<string, unknown> };
    const edit = (f: (hm: Hm, save: Save) => void): string => {
      const o = JSON.parse(json) as Save;
      f(o.history.market as Hm, o);
      return JSON.stringify(o);
    };
    const hob = (hm: Hm) => {
      const seg = hm.segments.hobbyist;
      if (!seg) throw new Error('no hobbyist');
      return seg;
    };
    const cases: [string, (hm: Hm, save: Save) => void, RegExp][] = [
      ['market history not an object', (_hm, o) => (o.history.market = []), /"history\.market"/],
      ['negative oldCount', (hm) => (hm.oldCount = -1), /history\.market\.oldCount/],
      ['oldCount off by one', (hm) => (hm.oldCount = (hm.oldCount as number) + 1), /history\.market\.ticks/],
      ['recentCount off by one', (hm) => (hm.recentCount = (hm.recentCount as number) - 1), /history\.market\.ticks/],
      ['recentCount missing', (hm) => delete (hm as Partial<Hm>).recentCount, /history\.market\.recentCount/],
      ['ticks missing', (hm) => delete (hm as Partial<Hm>).ticks, /history\.market\.ticks/],
      ['a bad character', (hm) => (hob(hm).size.old = `${String(hob(hm).size.old)}!`), /history\.market\.segments\.hobbyist\.size/],
      ['a number cut off', (hm) => (hob(hm).revenue.old = `${String(hob(hm).revenue.old)}g`), /segments\.hobbyist\.revenue/],
      ['oldLast out of step', (hm) => (hob(hm).size.oldLast = (hob(hm).size.oldLast as number) + 1), /segments\.hobbyist\.size/],
      ['a short recent part', (hm) => (hob(hm).shares.player = { ...(hob(hm).shares.player as Series), recent: 'C' }), /segments\.hobbyist\.shares\.player/],
      ['recent as a list', (hm) => (hob(hm).size.recent = [1, 2]), /segments\.hobbyist\.size/],
      ['last out of step', (hm) => (hob(hm).revenue.last = (hob(hm).revenue.last as number) + 1), /segments\.hobbyist\.revenue/],
      ['a fractional base', (hm) => (hob(hm).size.recentBase = 0.5), /segments\.hobbyist\.size/],
      ['shares not an object', (hm) => (hob(hm).shares = [] as unknown as Record<string, Series>), /segments\.hobbyist\.shares/],
      ['a null segment', (hm) => (hm.segments.hobbyist = null as unknown as Hm['segments'][string]), /segments\.hobbyist/],
      ['cash history with text', (_hm, o) => (o.history.cash = ['lots']), /history\.cash/],
      ['player segment revenue as text', (_hm, o) => (o.market.playerSegmentRevenue = { hobbyist: 'lots' }), /market\.playerSegmentRevenue/],
    ];
    for (const [name, f, field] of cases) {
      expect(() => deserialize(edit(f)), name).toThrow(/^Corrupt save: invalid or missing/);
      expect(() => deserialize(edit(f)), name).toThrow(field);
    }
    expect(deserialize(json)).toEqual(s);
  });
});
