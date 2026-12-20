// Playtest M38 display and explain fixes (reports/playtest-m38/report.md, "Ranked fix list"): #2 the "research stalled"
// advice, #4 the true odds of an event roll, #8 every cash line of an event choice, #17 the price preview's settled
// figures, #7 the support shortfall figures.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { applyAction } from './actions';
import { advise, researchStall, tryFix } from './advisor';
import type { Advice } from './advisor';
import { makeContext } from './context';
import { createGame } from './create';
import { chanceText, choiceOdds, choicePreview, pendingEventOdds, scaleTextFigures } from './eventExplain';
import { choiceCashHint, eventById, ROLL_LOG_PREFIX } from './events';
import { channelShortfalls, contractOfferText } from './capacityExplain';
import { priceOutlook } from './estimateSelectors';
import { weeklyChallenge } from './meta/weekly';
import { makeProduct } from './test-utils';
import { pendingEvent } from './victorySelectors';
import { activeAfterQueueChange } from './research';
import { step } from './tick';
import { withCompany } from './test-utils';
import type { Action, Balance, EventParams, GameState } from './types';

// --- #2 research slot -----------------------------------------------------------------------------------------------

const R = BALANCE.research;
const words = (t: string): number => t.trim().split(/\s+/).length;
const garage = (): GameState => createGame({ seed: 11, difficulty: 'normal' });
const gctx = makeContext(garage());

/**
 * The playtest's dead end: one slot, held by a Software tech fed 0.03 RP/wk, while the founder's Hardware bank sits
 * at its cap. `queue` lists the queued ids in order; the slot goes to the first one that can progress.
 */
function stalled(queue: string[] = ['sw_assembler', 'hw_dram_chips'], hwBankFrac = 1): GameState {
  let s = garage();
  const hwRate = 3;
  const cap = R.bankCapWeeks * Math.max(hwRate, R.bankCapFloor);
  s = withCompany({ ...s, tick: s.tick + 40 }, { rpRate: { ...s.company.rpRate, hardware: hwRate, software: 0.03 } });
  s = { ...s, research: { ...s.research, queue, banks: { ...s.research.banks, hardware: cap * hwBankFrac, software: 0.5 } } };
  return { ...s, research: { ...s.research, active: activeAfterQueueChange(s, gameData, BALANCE, gctx.diff) } };
}

describe('#2 advisor: research stalled', () => {
  it('flags the held slot as a Soon item whose fix starts the tech that uses the full bank', () => {
    const s = stalled();
    const stall = researchStall(s, gctx);
    expect(stall).toMatchObject({ heldId: 'sw_assembler', discipline: 'hardware', useId: 'hw_dram_chips', useQueued: true });
    const item = advise(s, gctx).find((a) => a.cause === 'research-stall') as Advice;
    expect(item).toBeDefined();
    expect(item.severity).toBe('warn');
    expect(item.fix).toEqual([{ type: 'queueResearch', nodeId: 'hw_dram_chips', index: 0 }]);
    expect(item.text).toContain('Hardware bank full');
    expect(words(item.text)).toBeLessThanOrEqual(14);
    expect(words(item.fixText)).toBeLessThanOrEqual(14);
    expect(item.replaces).toContain('research-overflow');
    const after = tryFix(s, gctx, item.fix) as GameState;
    expect(after.research.active).toEqual(['hw_dram_chips']);
    // Once fixed, the item is gone; the research cause does not repeat the same bank.
    const again = advise(after, gctx);
    expect(again.some((a) => a.cause === 'research-stall')).toBe(false);
    expect(advise(s, gctx).filter((a) => a.cause === 'research').every((a) => !a.text.includes('Hardware bank'))).toBe(true);
  });

  it('with nothing queued in the full field, the fix queues its cheapest available tech at the top', () => {
    const s = stalled(['sw_assembler']);
    const item = advise(s, gctx).find((a) => a.cause === 'research-stall') as Advice;
    expect(item).toBeDefined();
    const fix = item.fix[0] as Extract<Action, { type: 'queueResearch' }>;
    expect(fix.index).toBe(0);
    expect(gameData.techTree.find((n) => n.id === fix.nodeId)?.discipline).toBe('hardware');
    expect((tryFix(s, gctx, item.fix) as GameState).research.active).toEqual([fix.nodeId]);
  });

  it('stays quiet when the bank is not full, or when the slot holder finishes soon', () => {
    expect(researchStall(stalled(undefined, 0.5), gctx)).toBeNull();
    const fast = withCompany(stalled(), { rpRate: { ...stalled().company.rpRate, software: 5 } });
    expect(researchStall(fast, gctx)).toBeNull();
    expect(advise(fast, gctx).some((a) => a.cause === 'research-stall')).toBe(false);
  });

  it('is pure: the state is unchanged and the answer repeats', () => {
    const s = stalled();
    const before = JSON.stringify(s);
    expect(advise(s, gctx)).toEqual(advise(s, gctx));
    expect(JSON.stringify(s)).toBe(before);
  });
});

// --- #4 / #8 event previews -----------------------------------------------------------------------------------------

/** A garage with one live kit selling `revenue` a week, consumer reputation `rep`, and `eventId` pending. */
function withEvent(eventId: string, rep: number, revenue = 3_000): { s: GameState; params: EventParams } {
  let s = garage();
  const product = makeProduct({ id: 'p1', categoryId: 'kit_computer', stage: 'growth', launchedTick: s.tick - 20, last: { ...makeProduct({ id: 'x' }).last, revenue } });
  s = withCompany({ ...s, tick: s.tick + 30, products: [product] }, { reputation: { ...s.company.reputation, consumer: rep }, cash: 200_000, revenueLastWeek: revenue });
  const params: EventParams = { rivalId: null, employeeId: null, productId: 'p1', amount: null };
  s = { ...s, events: { ...s.events, pending: { id: 'pe', eventId, params, queuedTick: s.tick, expiresTick: null, firedTick: s.tick, autoResolveTick: s.tick + 3, major: false } } };
  return { s, params };
}

describe('#4 an event card shows the chance the roll really uses', () => {
  it('the magazine review at consumer reputation 28: 55% base, 66% rolled, and the card says 66%', () => {
    const { s } = withEvent('magazine_review', 28);
    const odds = pendingEventOdds(s, gctx);
    expect(odds[0]).toEqual([]);
    const o = odds[1]?.[0];
    expect(o?.base).toBe(0.55);
    expect(o?.stat).toBe('repConsumer');
    expect(o?.p).toBeCloseTo(0.55 + 0.004 * 28, 9);
    const view = pendingEvent(s, gctx);
    const tip = view?.choices[1]?.tooltip ?? '';
    expect(tip).toContain('66% chance (55% base, +11 points for your consumer reputation) of a rave');
    expect(tip).not.toMatch(/^55% chance/);
    const preview = choicePreview(s, eventById(gameData, 'magazine_review')?.choices[1]?.effects ?? [], s.events.pending?.params ?? ({} as EventParams), gctx);
    expect(preview.some((l) => l.startsWith('66% chance (55% base'))).toBe(true);
    expect(preview.some((l) => l.startsWith('55% chance'))).toBe(false);
  });

  it('the log reports the same percent the card shows', () => {
    const { s } = withEvent('magazine_review', 28);
    const shown = chanceText(pendingEventOdds(s, gctx)[1]?.[0] as NonNullable<ReturnType<typeof pendingEventOdds>[number][number]>);
    const r = applyAction(s, { type: 'resolveEvent', choiceIndex: 1 }, makeContext(s));
    expect(r.error).toBeNull();
    const line = r.state.log.find((l) => l.text.startsWith(ROLL_LOG_PREFIX))?.text ?? '';
    expect(line).toContain(`the ${shown.slice(0, shown.indexOf('%') + 1)} roll`);
    expect(line).toContain('the 66% roll');
  });

  it('with no bonus (or a bonus that rounds to nothing) the text is unchanged', () => {
    const { s, params } = withEvent('magazine_review', 0);
    const ch = eventById(gameData, 'magazine_review')?.choices[1];
    expect(scaleTextFigures(ch?.tooltip ?? '', ch?.effects ?? [], s, params, gctx)).toMatch(/^55% chance of a rave/);
    expect(choiceOdds(s, ch?.effects ?? [], params, gctx)[0]?.p).toBe(0.55);
  });

  it('every bonus roll in the content says its base percent, so the card can restate it', () => {
    for (const ev of gameData.events) {
      for (const ch of ev.choices) {
        for (const o of choiceOdds(garage(), ch.effects, { rivalId: null, employeeId: null, productId: null, amount: null }, gctx)) {
          if (o.stat === null) continue;
          expect(ch.tooltip, `${ev.id}: ${ch.label}`).toContain(`${String(Math.round(o.base * 100))}% chance`);
        }
      }
    }
  });
});

describe('#8 event cash lines add up to the bracket', () => {
  it('"2 weeks of revenue and a fixed amount" lists both lines, and they sum to the [bracket]', () => {
    const { s, params } = withEvent('magazine_review', 15);
    const ch = eventById(gameData, 'magazine_review')?.choices[2];
    const lines = choicePreview(s, ch?.effects ?? [], params, gctx).filter((l) => l.startsWith('Cash '));
    expect(lines).toHaveLength(2);
    expect(lines.some((l) => l.includes('weeks of revenue'))).toBe(true);
    expect(lines.some((l) => l.includes('a fixed amount'))).toBe(true);
    const parse = (l: string): number => {
      const m = /^Cash ([-+])\$([\d.]+)(k|M)?/.exec(l);
      if (!m) throw new Error(l);
      const n = Number(m[2]) * (m[3] === 'k' ? 1e3 : m[3] === 'M' ? 1e6 : 1);
      return m[1] === '-' ? -n : n;
    };
    const sum = lines.reduce((t, l) => t + parse(l), 0);
    const hint = choiceCashHint(s, ch as NonNullable<typeof ch>, params, gctx);
    expect(Math.abs(sum - hint)).toBeLessThanOrEqual(Math.abs(hint) * 0.02 + 10);
  });

  it('a lone fixed amount gets its line too', () => {
    const { s, params } = withEvent('magazine_review', 15);
    const ch = eventById(gameData, 'magazine_review')?.choices[0];
    expect(choicePreview(s, ch?.effects ?? [], params, gctx).filter((l) => l.startsWith('Cash -'))).toHaveLength(1);
  });
});

// --- #17 price preview ----------------------------------------------------------------------------------------------

/**
 * The playtest's run: weekly #0, Bazaar Online built by five engineers, support short (its rep let go), a year in.
 * M39 C: these cases are about the support gate, so they run with market.service off (the gate's "off" value); with
 * service on, support never caps fill and the shortfall is a cost (m39BC.test.ts).
 */
const GATE: Balance = { ...BALANCE, market: { ...BALANCE.market, service: { ...BALANCE.market.service, enabled: false } } };
function bazaar(): { s: GameState; ctx: ReturnType<typeof makeContext> } {
  const c = weeklyChallenge(0);
  let s = createGame({ seed: 12345, difficulty: c.difficulty, weekly: 0 });
  const ctx = makeContext(s, gameData, GATE);
  const prod = s.products[0];
  if (!prod) throw new Error('no product');
  for (const e of s.company.staff.filter((x) => x.role === 'engineer' && !x.isFounder).slice(0, 5)) {
    s = act2(s, { type: 'assign', employeeId: e.id, assignment: { kind: 'product', productId: prod.id } }, ctx);
  }
  const rep = s.company.staff.find((x) => x.role === 'support');
  if (rep) s = act2(s, { type: 'fire', employeeId: rep.id }, ctx);
  for (let w = 0; w < 60; w++) s = step(s, [], ctx);
  return { s, ctx };
}
function act2(s: GameState, a: Action, ctx: ReturnType<typeof makeContext>): GameState {
  const r = applyAction(s, a, ctx);
  expect(r.error).toBeNull();
  return r.state;
}

describe('#17 the price preview says where a subscription settles', () => {
  it('tripling the price: the cooldown figures match the weeks played, and the settled figure matches the long run', () => {
    const { s, ctx } = bazaar();
    const p = s.products[0];
    if (!p) throw new Error('no product');
    expect(p.businessModel).toBe('subscription');
    const o = priceOutlook(s, p.id, p.price * 3, ctx);
    if (!o) throw new Error('no outlook');
    // The cooldown mean is the dip (a tripled price sheds every subscriber at once)...
    expect(o.typed.revenue).toBeLessThan(0.5 * o.current.revenue);
    // ...but capacity, not demand, sets this revenue, so it settles near today's.
    expect(o.typed.settledRevenue).toBeGreaterThan(0.8 * o.current.revenue);
    expect(o.typed.weeksToSettle).toBeGreaterThan(o.weeks);
    let t = act2(s, { type: 'setPrice', productId: p.id, price: p.price * 3 }, ctx);
    let mean = 0;
    for (let w = 0; w < o.weeks; w++) {
      t = step(t, [], ctx);
      mean += (t.products[0]?.last.revenue ?? 0) / o.weeks;
    }
    expect(Math.abs(mean - o.typed.revenue)).toBeLessThan(0.15 * o.typed.revenue + 1);
    expect(Math.abs((t.products[0]?.users ?? 0) - o.typed.users)).toBeLessThan(0.15 * o.typed.users + 1);
    for (let w = o.weeks; w < o.typed.weeksToSettle; w++) t = step(t, [], ctx);
    const late = t.products[0]?.last.revenue ?? 0;
    expect(late).toBeGreaterThan(0.6 * o.typed.settledRevenue);
    expect(late).toBeLessThan(1.4 * o.typed.settledRevenue);
  }, 60_000);

  it('no change in price: settled is where it is heading, and unit sales settle at once', () => {
    const { s, ctx } = bazaar();
    const p = s.products[0];
    if (!p) throw new Error('no product');
    const o = priceOutlook(s, p.id, p.price, ctx);
    expect(o?.current).toEqual(o?.typed);
    expect(o?.typed.settledUsers).toBeGreaterThan(0);
  }, 60_000);
});

// --- #7 support shortfall -------------------------------------------------------------------------------------------

describe('#7 the support shortfall figures are in one unit, and the contract offer says when it is a sliver', () => {
  it('load and capacity are weekly revenue dollars: the served revenue sits at capacity, the rest is unfilled demand', () => {
    const { s } = bazaar();
    const sf = channelShortfalls(s, 1, gameData, GATE).find((x) => x.channel === 'support');
    if (!sf) throw new Error('no shortfall');
    const c = s.market.capacity.support;
    expect(sf.utilization).toBeGreaterThan(10);
    expect(sf.lostDemand).toBeCloseTo(c.load - c.cap, 0);
    // What the channel carried is this week's revenue, at (not above) capacity: same unit as the cap.
    expect(sf.served).toBeCloseTo(s.products[0]?.last.revenue ?? 0, 6);
    expect(sf.served).toBeLessThanOrEqual(c.cap * 1.0001);
    expect(sf.served).toBeGreaterThan(0.5 * c.cap);
    // A user stock's load is wanted users × revenue per user (market.md §5.6b), i.e. revenue at full adoption.
    const p = s.products[0];
    if (!p) throw new Error('no product');
    expect(p.last.demand).toBeCloseTo(c.load, 6);
  }, 60_000);

  it('the contract offer is sized to the limit and says it covers only a sliver of the gap', () => {
    const { s } = bazaar();
    const sf = channelShortfalls(s, 1, gameData, GATE).find((x) => x.channel === 'support');
    if (!sf) throw new Error('no shortfall');
    const q = sf.contract;
    expect(q.settles).toBeCloseTo(Math.min(q.limit, q.unmetLoad), 6);
    expect(q.limit).toBeCloseTo(BALANCE.market.contracts.maxMult * q.inHouse, 6);
    expect(sf.contractCovers).toBeLessThan(0.1);
    expect(sf.contractCovers).toBeCloseTo((q.settles - q.contracted) / (s.market.capacity.support.load - s.market.capacity.support.cap), 9);
    const text = contractOfferText(q, (n) => `$${String(Math.round(n))}`);
    expect(text).toMatch(/It covers only (under 1|\d+)% of the shortfall: hires are the real fix\./);
  }, 60_000);
});
