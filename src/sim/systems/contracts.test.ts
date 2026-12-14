// Fulfilment contracts (docs/specs/midlate-game.md §3, §8 test 4): ramp, limit, in-house-first split, fee and
// retainer accounting, the era gate, the clamp when staff leave, the action, replay coding and save migration.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { applyAction, cashFlow, createGame, deserialize, makeContext, serialize } from '../index';
import { encodeAction, INITIAL_CURSOR, RAW_CODE, Reader, readBody, readHeader } from '../replay/codec';
import { MARKET_DATA, liveProduct as live, marketGame, productById as prod, runMarket, segEra, withCompany } from '../test-utils';
import type { Balance, Channel, GameData, GameState, Segment } from '../types';
import { financeSystem } from './finance';

const K = BALANCE.market;
const C = K.contracts;
const ERA = 2;
const CAP_PER_OUT = K.capPerOut[ERA - 1] as number;

function oneSegment(): GameData {
  const e = segEra({});
  const seg: Segment = { id: 'home', name: 'Home', requiresUnlock: false, eras: [e, e, e, e, e, e] };
  return { ...MARKET_DATA, segments: [seg] };
}
const DATA = oneSegment();
/** Awareness and freshness frozen, so demand is the same every week. */
const STATIC: Balance = { ...BALANCE, market: { ...BALANCE.market, awareGain: 0, awareDecay: 0, freshDecay: 0 } };
const mkt = (s: GameState, n = 1, balance: Balance = STATIC): GameState => runMarket(s, n, DATA, balance);

/** In-house ops capacity for `ops` out-units in era 2 (no capacity techs). */
const inHouseOf = (ops: number): number => (K.founderCap + ops) * CAP_PER_OUT * K.channelMult.ops;

/** An era-2 company selling one kit computer, with `ops` out-units of ops staff and the given ops contract. */
function company(ops: number, target = 0, cap = 0, products = [live({ id: 'a' })]): GameState {
  const s = marketGame(DATA, products);
  return withCompany(
    { ...s, world: { ...s.world, era: ERA } },
    {
      functions: { ops, sales: 0, support: 0, marketing: 0 },
      contracts: { ...s.company.contracts, ops: { target, cap } },
    },
  );
}

/** STATIC with every contract fee at 0: the same fills and units, so cogs differ by the fee alone. */
const NO_FEE: Balance = { ...STATIC, market: { ...STATIC.market, contracts: { ...C, fee: { ops: 0, sales: 0, support: 0 } } } };

/** Weekly ops load of `company(…)` (fixed by STATIC). */
const LOAD = mkt(company(0)).market.capacity.ops.load;

describe('fulfilment contracts: capacity', () => {
  it('no contracts: fill, revenue and cogs identical to a run with contracts switched off', () => {
    const off: Balance = { ...STATIC, market: { ...STATIC.market, contracts: { ...C, maxMult: 0 } } };
    const s0 = company(0);
    const a = mkt(s0, 5);
    const b = mkt(s0, 5, off);
    expect(a.products).toEqual(b.products);
    expect(a.market.capacity.ops.cap).toBe(a.market.capacity.ops.inHouse);
    expect(a.market.capacity.ops.contract).toBe(0);
    expect(a.company.contractRetainerLastWeek).toBe(0);
    expect(a.company.burn).toEqual(s0.company.burn);
  });

  it('ramps 15% of the gap a week toward a target under the limit', () => {
    const ops = 10;
    const limit = C.maxMult * inHouseOf(ops);
    const T = limit / 2;
    let s = company(ops, T);
    for (let n = 1; n <= 8; n++) {
      s = mkt(s);
      expect(s.company.contracts.ops.cap).toBeCloseTo(T * (1 - (1 - C.ramp) ** n), 3);
      expect(s.market.capacity.ops.contract).toBe(s.company.contracts.ops.cap);
      expect(s.market.capacity.ops.limit).toBeCloseTo(limit, 6);
    }
    // ... and down again (both ways) once the target drops.
    s = withCompany(s, { contracts: { ...s.company.contracts, ops: { ...s.company.contracts.ops, target: 0 } } });
    const before = s.company.contracts.ops.cap;
    s = mkt(s);
    expect(s.company.contracts.ops.cap).toBeCloseTo(before * (1 - C.ramp), 3);
    s = mkt(s, 200);
    expect(s.company.contracts.ops.cap).toBe(0);
    expect(s.company.contractRetainerLastWeek).toBe(0);
  });

  it(`a target above the limit converges to ${String(C.maxMult)}× in-house capacity and never passes it`, () => {
    const ops = 4;
    const limit = C.maxMult * inHouseOf(ops);
    let s = company(ops, 100 * limit);
    for (let n = 0; n < 60; n++) {
      s = mkt(s);
      expect(s.company.contracts.ops.cap).toBeLessThanOrEqual(limit * (1 + 1e-12));
    }
    expect(s.company.contracts.ops.cap).toBeCloseTo(limit, 6);
    expect(s.market.capacity.ops.cap).toBeCloseTo(inHouseOf(ops) * (1 + C.maxMult), 6);
    expect(s.company.contracts.ops.target).toBe(100 * limit);
  });

  it('losing ops staff clamps the contract at once to the founder-only limit', () => {
    const limitAt = (ops: number): number => C.maxMult * inHouseOf(ops);
    let s = company(10, limitAt(10), limitAt(10));
    s = mkt(s);
    expect(s.company.contracts.ops.cap).toBeCloseTo(limitAt(10), 6);
    s = withCompany(s, { functions: { ...s.company.functions, ops: 0 } });
    s = mkt(s);
    expect(s.company.contracts.ops.cap).toBeCloseTo(C.maxMult * K.founderCap * CAP_PER_OUT * K.channelMult.ops, 6);
  });

  it('era 1: the limit is 0, so nothing is contracted even with a target in state', () => {
    let s = company(10, 1e6, 0);
    s = { ...s, world: { ...s.world, era: 1 } };
    s = mkt(s, 5);
    expect(s.market.capacity.ops.limit).toBe(0);
    expect(s.company.contracts.ops.cap).toBe(0);
    expect(s.company.contractRetainerLastWeek).toBe(0);
  });
});

describe('fulfilment contracts: in-house first, fee and retainer', () => {
  it('fills from in-house capacity first; the fee is charged only on the share contractors carry', () => {
    const ops = 0;
    const inHouse = inHouseOf(ops);
    expect(LOAD).toBeGreaterThan(2 * inHouse); // the fixture is capacity-bound
    const contract = Math.min(C.maxMult * inHouse, LOAD - inHouse) / 2;
    const s = mkt(company(ops, contract, contract));
    const cap = s.market.capacity.ops;
    expect(cap.contract).toBeCloseTo(contract, 9);
    expect(cap.fill).toBeCloseTo((inHouse + contract) / LOAD, 12);
    const a = prod(s, 'a');
    const sales = a.last.units * a.price;
    const frac = contract / (inHouse + contract);
    const fee = sales * frac * C.fee.ops;
    expect(cap.fee).toBeCloseTo(fee, 6);
    const plain = prod(mkt(company(ops, contract, contract), 1, NO_FEE), 'a');
    expect(plain.last.units).toBe(a.last.units);
    expect(a.last.cogs).toBeCloseTo(plain.last.cogs + fee, 6);
    expect(s.company.cogsLastWeek).toBeCloseTo(a.last.cogs, 6);
    // The retainer: contracted capacity × retainer, in burn (opex), not in cogs.
    expect(s.company.contractRetainerLastWeek).toBeCloseTo(contract * C.retainer, 9);
    expect(s.company.burn.contracts).toBe(s.company.contractRetainerLastWeek);
    const b = s.company.burn;
    expect(b.total).toBe(b.salaries + b.rent + b.compute + b.other + b.contracts);
  });

  it('no fee while in-house capacity covers the load; the retainer is still paid', () => {
    const ops = Math.ceil(LOAD / (CAP_PER_OUT * K.channelMult.ops));
    const contract = 50_000;
    const s = mkt(company(ops, contract, contract));
    expect(s.market.capacity.ops.inHouse).toBeGreaterThan(LOAD);
    expect(s.market.capacity.ops.fee).toBe(0);
    expect(prod(s, 'a').last.cogs).toBe(prod(mkt(company(ops, contract, contract), 1, NO_FEE), 'a').last.cogs);
    expect(s.company.contractRetainerLastWeek).toBeCloseTo(contract * C.retainer, 9);
  });

  it('finance books the retainer as opex; cashFlow shows retainer + fees as Contracts and still sums to the cash change', () => {
    const inHouse = inHouseOf(0);
    const contract = C.maxMult * inHouse;
    const s = mkt(company(0, contract, contract));
    const cf = cashFlow(s);
    const row = cf.outflows.find((c) => c.id === 'contracts');
    expect(row?.perWeek).toBeCloseTo(s.company.contractRetainerLastWeek + s.market.capacity.ops.fee, 6);
    expect(cf.outflows.find((c) => c.id === 'cogs')?.perWeek).toBeCloseTo(s.company.cogsLastWeek - s.market.capacity.ops.fee, 6);
    const ctx = makeContext(s, DATA, STATIC);
    const after = financeSystem(s, ctx);
    expect(after.company.cash - s.company.cash).toBeCloseTo(cf.net, 6);
    expect(after.finance.quarter.opex - s.finance.quarter.opex).toBeCloseTo(s.company.marketingLastWeek + s.company.burn.total, 6);
    expect(s.company.burn.total).toBeGreaterThanOrEqual(s.company.contractRetainerLastWeek);
  });
});

describe('setContract action', () => {
  const era2 = (): GameState => {
    const s = createGame({ seed: 4, difficulty: 'normal' });
    return { ...s, world: { ...s.world, era: ERA } };
  };

  it('sets the target (no one-off cost) from minEra on', () => {
    const s = era2();
    const r = applyAction(s, { type: 'setContract', channel: 'sales', target: 25_000 }, makeContext(s));
    expect(r.error).toBeNull();
    expect(r.state.company.contracts.sales).toEqual({ target: 25_000, cap: 0 });
    expect(r.state.company.cash).toBe(s.company.cash);
  });

  it.each<[string, unknown, unknown]>([
    ['negative', 'ops', -1],
    ['NaN', 'ops', Number.NaN],
    ['infinite', 'ops', Number.POSITIVE_INFINITY],
    ['not a number', 'ops', '100'],
    ['unknown channel', 'marketing', 100],
  ])('rejects a %s target or channel, state unchanged', (_label, channel, target) => {
    const s = era2();
    const r = applyAction(s, { type: 'setContract', channel: channel as Channel, target: target as number }, makeContext(s));
    expect(r.error).not.toBeNull();
    expect(r.state).toBe(s);
  });

  it(`errors before era ${String(C.minEra)}`, () => {
    const s = createGame({ seed: 4, difficulty: 'normal' });
    expect(s.world.era).toBeLessThan(C.minEra);
    const r = applyAction(s, { type: 'setContract', channel: 'ops', target: 1000 }, makeContext(s));
    expect(r.error).toMatch(/era/);
    expect(r.state).toBe(s);
  });

  it('round-trips through the replay codec (channel as an enum, target as a number)', () => {
    const s = era2();
    const ctx = makeContext(s);
    for (const action of [
      { type: 'setContract', channel: 'support', target: 123_456 },
      { type: 'setContract', channel: 'ops', target: 0.5 },
    ] as const) {
      const enc = encodeAction(s, action, INITIAL_CURSOR, ctx);
      expect(enc.action).toEqual(action);
      const r = new Reader(enc.text);
      const { code } = readHeader(r, INITIAL_CURSOR);
      expect(code).not.toBe(RAW_CODE);
      expect(readBody(r, code, s, { ...INITIAL_CURSOR, tick: s.tick, type: code }, ctx)).toEqual(action);
    }
  });
});

describe('save migration', () => {
  it('a save from before contracts loads with zero contracts, a zero retainer and burn.contracts 0', () => {
    const s = createGame({ seed: 2, difficulty: 'hard' });
    const raw = JSON.parse(serialize(s)) as { company: Record<string, unknown>; market: { capacity: Record<string, Record<string, unknown>> } };
    const co = raw.company;
    delete co.contracts;
    delete co.contractRetainerLastWeek;
    delete (co.burn as Record<string, unknown>).contracts;
    for (const ch of Object.values(raw.market.capacity)) for (const k of ['inHouse', 'contract', 'limit', 'fee']) delete ch[k];
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.company.contracts).toEqual({ ops: { target: 0, cap: 0 }, sales: { target: 0, cap: 0 }, support: { target: 0, cap: 0 } });
    expect(loaded.company.contractRetainerLastWeek).toBe(0);
    expect(loaded.company.burn.contracts).toBe(0);
    expect(loaded.market.capacity.ops.fee).toBe(0);
    expect(cashFlow(loaded).outflows.find((c) => c.id === 'contracts')?.perWeek).toBe(0);
  });
});
