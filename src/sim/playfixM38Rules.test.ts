// Playtest M38 sim fixes that change the rules (SIM_RULES_REV 19; reports/playtest-m38/report.md, "Ranked fix list"):
// #1 the opening pool's engineer, #2 the research slot moves at once on a queue change, #25 the term sheet range.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction } from './actions';
import { makeContext } from './context';
import { createGame, weeklyCompanyName } from './create';
import { hireFee, uniqueCandidateName } from './economy';
import { createRng, seedRngState } from './rng';
import { fundingOptions } from './financeSelectors';
import { weeklyChallenge } from './meta/weekly';
import { activeAfterQueueChange } from './research';
import { step } from './tick';
import { withCompany } from './test-utils';
import type { Action, Difficulty, GameState } from './types';

const E = BALANCE.economy;
const DIFFS = Object.keys(DIFFICULTY) as Difficulty[];

/** Affordable: the hiring fee plus half a year of the ask fit in the starting cash. */
const AFFORD_WEEKS = 26;
function affordableEngineers(g: GameState): number {
  return g.company.candidates.filter(
    (c) => c.role === 'engineer' && c.skill <= E.openingPool.engineerMaxSkill && hireFee(c.askSalary, E, g.research.modifiers) + AFFORD_WEEKS * c.askSalary <= g.company.cash,
  ).length;
}

describe('#1 the opening candidate pool always has an affordable engineer', () => {
  it('the playtest seed (1100777227, Normal) now opens with an engineer', () => {
    const g = createGame({ seed: 1100777227, difficulty: 'normal' });
    expect(g.company.candidates.some((c) => c.role === 'engineer')).toBe(true);
    expect(affordableEngineers(g)).toBeGreaterThanOrEqual(E.openingPool.minEngineers);
  });

  it('holds across many seeds, every difficulty and every scenario', () => {
    for (const scenario of gameData.scenarios) {
      for (const difficulty of DIFFS) {
        for (let seed = 1; seed <= 12; seed++) {
          const g = createGame({ seed: seed * 7919 + 13, difficulty, scenarioId: scenario.id });
          expect(affordableEngineers(g), `${scenario.id} ${difficulty} seed ${String(seed)}`).toBeGreaterThanOrEqual(1);
          // The fulfillment minimum still holds.
          expect(g.company.candidates.filter((c) => c.role === 'ops' || c.role === 'sales' || c.role === 'support').length).toBeGreaterThanOrEqual(
            Math.min(g.company.candidates.length, E.minFulfillmentCandidates),
          );
        }
      }
    }
  }, 60_000);

  it('holds for weekly challenges too', () => {
    for (let w = 0; w < 30; w++) {
      const c = weeklyChallenge(w);
      for (const seed of [c.seed, 5, 99]) {
        const g = createGame({ seed, difficulty: c.difficulty, weekly: w });
        expect(affordableEngineers(g), `week ${String(w)} seed ${String(seed)}`).toBeGreaterThanOrEqual(1);
      }
    }
  }, 60_000);
});

// --- #2 research slot -----------------------------------------------------------------------------------------------

const R = BALANCE.research;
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

function act(s: GameState, a: Action): GameState {
  const r = applyAction(s, a, gctx);
  expect(r.error).toBeNull();
  return r.state;
}

describe('#2 a queue change moves the research slot at once', () => {
  it('the fixture reproduces the playtest: the slow Software tech holds the only slot', () => {
    expect(stalled().research.active).toEqual(['sw_assembler']);
  });

  it('"Research now" (index 0) takes the slot the same week, before the week is played', () => {
    const s = act(stalled(), { type: 'queueResearch', nodeId: 'hw_dram_chips', index: 0 });
    expect(s.research.queue).toEqual(['hw_dram_chips', 'sw_assembler']);
    expect(s.research.active).toEqual(['hw_dram_chips']);
  });

  it('moving a tech up (the queue panel arrow) takes the slot at once', () => {
    const s = act(stalled(['sw_assembler', 'hw_dram_chips', 'hw_cassette_storage']), { type: 'queueResearch', nodeId: 'hw_dram_chips', index: 0 });
    expect(s.research.active).toEqual(['hw_dram_chips']);
    // Moving the slow tech down does the same.
    const t = act(stalled(), { type: 'queueResearch', nodeId: 'sw_assembler', index: 1 });
    expect(t.research.active).toEqual(['hw_dram_chips']);
  });

  it('cancelling the active tech hands its slot on at once', () => {
    const s = act(stalled(), { type: 'dequeueResearch', nodeId: 'sw_assembler' });
    expect(s.research.active).toEqual(['hw_dram_chips']);
  });

  it('the week then spends on the new top item, and the step agrees with the action', () => {
    const s = act(stalled(), { type: 'queueResearch', nodeId: 'hw_dram_chips', index: 0 });
    const next = step(s, [], gctx);
    expect(next.research.progress.hw_dram_chips ?? 0).toBeGreaterThan(0);
    expect(next.research.progress.sw_assembler ?? 0).toBe(s.research.progress.sw_assembler ?? 0);
    // The same queue change as an action of the step itself gives the same week.
    const viaStep = step(stalled(), [{ type: 'queueResearch', nodeId: 'hw_dram_chips', index: 0 }], gctx);
    expect(viaStep.research.progress).toEqual(next.research.progress);
  });

  it('appending to the queue leaves a full slot alone', () => {
    const s = act(stalled(), { type: 'queueResearch', nodeId: 'hw_cassette_storage', index: null });
    expect(s.research.active).toEqual(['sw_assembler']);
  });
});

// --- #25 term sheet range -------------------------------------------------------------------------------------------

describe('#25 the funding card range covers every sheet it can lead to', () => {
  it('each requested sheet raises within offerMinRaise..offerMaxRaise, and the range is wider than the expected one', () => {
    let beyondExpected = 0;
    let checked = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const g = withCompany(createGame({ seed, difficulty: 'normal' }), { cash: 100_000 });
      const ctx = makeContext(g);
      const opt = fundingOptions(g, ctx).rounds.find((o) => o.available);
      if (!opt) continue;
      expect(opt.offerMinRaise).toBeLessThanOrEqual(opt.minRaise);
      expect(opt.offerMaxRaise).toBeGreaterThanOrEqual(opt.maxRaise);
      const r = applyAction(g, { type: 'requestTermSheet', roundId: opt.roundId }, ctx);
      expect(r.error).toBeNull();
      const sheet = r.state.finance.termSheet;
      if (!sheet) throw new Error('no sheet');
      checked += 1;
      expect(sheet.minRaise).toBeGreaterThanOrEqual(opt.offerMinRaise * (1 - 1e-9));
      expect(sheet.maxRaise).toBeLessThanOrEqual(opt.offerMaxRaise * (1 + 1e-9));
      if (sheet.maxRaise > opt.maxRaise) beyondExpected += 1;
    }
    expect(checked).toBeGreaterThan(100);
    // The playtest case: a sheet above the old card's top (expected pre-money) happens about half the time.
    expect(beyondExpected).toBeGreaterThan(0);
  });

  it('the pre-money noise is clamped at ±termNoiseMax', () => {
    const F = BALANCE.finance;
    expect(F.termNoiseMax).toBeGreaterThan(0);
    const g = withCompany(createGame({ seed: 3, difficulty: 'normal' }), { cash: 100_000 });
    const opt = fundingOptions(g, makeContext(g)).rounds.find((o) => o.available);
    if (!opt) throw new Error('no round');
    expect(opt.offerMaxRaise / opt.maxRaise).toBeCloseTo(1 + F.termNoiseMax, 9);
    expect(opt.offerMinRaise / opt.minRaise).toBeCloseTo(1 - F.termNoiseMax, 9);
  });
});

// --- lead extras: weekly company name, unique candidate names -------------------------------------------------------

describe('a weekly run is named after its week', () => {
  it('not the garage default, and the opening log line uses it', () => {
    const c = weeklyChallenge(0);
    const g = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: 0 });
    // M39 §G: a sprint week takes the scenario's company name; with sprints off it is "Week N Challenger".
    const scenario = gameData.scenarios.find((s) => s.id === c.scenarioId);
    expect(g.company.name).toBe(scenario?.companyName);
    expect(weeklyCompanyName(0)).toBe('Week 1 Challenger');
    expect(g.company.name).not.toBe(gameData.meta.defaultCompanyName);
    expect(g.log[0]?.text.startsWith(g.company.name)).toBe(true);
    expect(g.company.name.length).toBeLessThanOrEqual(BALANCE.company.maxNameLength);
    // Normal runs keep the default.
    expect(createGame({ seed: 1, difficulty: 'normal' }).company.name).toBe(gameData.meta.defaultCompanyName);
  });
});

describe('candidate names are unique within the pool', () => {
  it('uniqueCandidateName redraws, then numbers, deterministically', () => {
    const names = { first: ['Dana'], last: ['Kowalski'] };
    const taken = new Set<string>();
    const a = [0, 1, 2].map((i) => uniqueCandidateName(names, 'engineer', `cand-${String(i)}`, createRng(seedRngState(7)), taken, 3));
    expect(a).toEqual(['Dana Kowalski', 'Dana Kowalski 2', 'Dana Kowalski 3']);
  });

  it('no opening pool (with the scenario staff) repeats a name, over many seeds and scenarios', () => {
    for (const scenario of gameData.scenarios) {
      for (let seed = 1; seed <= 15; seed++) {
        const g = createGame({ seed, difficulty: 'normal', scenarioId: scenario.id });
        const all = [...g.company.staff.map((e) => e.name), ...g.company.candidates.map((c) => c.name)];
        expect(new Set(all).size, `${scenario.id} ${String(seed)}`).toBe(all.length);
      }
    }
  }, 60_000);

  it('refreshed pools avoid the names already there, and the run stays deterministic', () => {
    const run = (): string[] => {
      let s = createGame({ seed: 5, difficulty: 'normal', scenarioId: 'crash-2001' });
      const ctx = makeContext(s);
      const seen: string[] = [];
      for (let w = 0; w < 120; w++) {
        s = step(s, [], ctx);
        const names = s.company.candidates.map((c) => c.name);
        expect(new Set(names).size, `week ${String(w)}`).toBe(names.length);
        for (const c of s.company.candidates) expect(s.company.staff.some((e) => e.name === c.name)).toBe(false);
        seen.push(...names);
      }
      return seen;
    };
    expect(run()).toEqual(run());
  }, 60_000);
});
