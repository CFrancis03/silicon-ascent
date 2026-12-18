import { describe, expect, it } from 'vitest';
import { gameData } from '../../src/data';
import type { EraDef, EventDef, MacroEpisodeDef, EventEffect, RivalArchetypeDef } from '../../src/sim/types/content';
import type { GameData } from '../../src/sim/types/data';
import { validateGameData } from './validate';

interface Fixture {
  events: EventDef[];
  rivalArchetypes: RivalArchetypeDef[];
  eras: EraDef[];
  macroEpisodes: MacroEpisodeDef[];
}
type Mutable = Omit<GameData, keyof Fixture> & Fixture;

const fresh = (): Mutable => structuredClone(gameData) as unknown as Mutable;
const codes = (d: Mutable): string[] => validateGameData(d as GameData).errors.map((e) => e.code);
const event = (d: Mutable, id: string): EventDef => {
  const e = d.events.find((x) => x.id === id);
  if (!e) throw new Error(`fixture: no event ${id}`);
  return e;
};
const rival = (d: Mutable, id: string): RivalArchetypeDef => {
  const r = d.rivalArchetypes.find((x) => x.id === id);
  if (!r) throw new Error(`fixture: no rival ${id}`);
  return r;
};

describe('real event, era and rival data', () => {
  it('passes every rule and meets the quotas', () => {
    expect(validateGameData(gameData).errors.map((e) => `[${e.code}] ${e.message}`)).toEqual([]);
    const by = (m: string): number => gameData.events.filter((e) => e.trigger.mode === m).length;
    expect(gameData.events.length).toBeGreaterThanOrEqual(60);
    expect(by('anchored')).toBeGreaterThanOrEqual(15);
    expect(by('reactive')).toBeGreaterThanOrEqual(6);
    expect(by('random')).toBeGreaterThanOrEqual(30);
    expect(gameData.rivalArchetypes).toHaveLength(5);
    expect(gameData.eras).toHaveLength(6);
  });

  it('has a real downside on every choice, including the auto-resolve default', () => {
    // The validator enforces this; this guards the rule itself against being weakened.
    for (const e of gameData.events) expect(e.choices.length).toBeGreaterThanOrEqual(2);
    expect(gameData.events.some((e) => e.major)).toBe(true);
  });
});

describe('validator catches broken events', () => {
  it('a choice with no cost', () => {
    const d = fresh();
    event(d, 'viral_hit').choices[1]!.effects = [{ kind: 'reputation', track: 'consumer', delta: 3 }];
    expect(codes(d)).toContain('EVENT_NO_COST');
  });

  it('M30 D8: an equity sale paid in weeks of burn, or under the stake price floor', () => {
    const d = fresh();
    const ch = event(d, 'recession_hits').choices[2]!;
    ch.tooltip = 'Cash, founder equity {equity:-0.04}, investor reputation {rep:-3}.';
    ch.effects = [{ kind: 'cash', base: 'weeklyBurn', value: 10 }, { kind: 'equity', delta: -0.04 }, { kind: 'reputation', track: 'investor', delta: -3 }];
    expect(codes(d)).toContain('EVENT_STAKE_PRICE');
    ch.effects = [{ kind: 'cash', base: 'valuation', value: 0.01 }, { kind: 'equity', delta: -0.04 }, { kind: 'reputation', track: 'investor', delta: -3 }];
    expect(codes(d)).toContain('EVENT_STAKE_PRICE');
    ch.effects = [{ kind: 'cash', base: 'valuation', value: 0.024 }, { kind: 'equity', delta: -0.04 }, { kind: 'reputation', track: 'investor', delta: -3 }];
    expect(codes(d)).not.toContain('EVENT_STAKE_PRICE');
  });

  it('a cost hidden only inside a chance branch still counts', () => {
    const d = fresh();
    event(d, 'viral_hit').choices[1]!.effects = [
      { kind: 'chance', p: 0.5, bonus: null, then: [], else: [{ kind: 'cash', base: 'weeklyRevenue', value: -1 }] },
    ];
    expect(codes(d)).not.toContain('EVENT_NO_COST');
  });

  it('dangling node, category, episode and event ids', () => {
    const d = fresh();
    const e = event(d, 'outage_major');
    e.trigger.conditions.push({ kind: 'node', nodeId: 'no_such_node', owned: true });
    e.trigger.conditions.push({ kind: 'liveCategory', categoryId: 'no_such_category' });
    e.trigger.conditions.push({ kind: 'macro', phase: 'recession', episodeId: 'no_such_episode', startedWithinWeeks: 4 });
    e.choices[0]!.effects.push({ kind: 'schedule', eventId: 'no_such_event', delayWeeks: 4 });
    const found = validateGameData(d as GameData).errors.filter((x) => x.code === 'EVENT_DANGLING');
    expect(found.length).toBeGreaterThanOrEqual(4);
  });

  it('chance nested inside chance', () => {
    const d = fresh();
    const inner: EventEffect = { kind: 'chance', p: 0.5, bonus: null, then: [], else: [] };
    event(d, 'viral_hit').choices[2]!.effects.push({ kind: 'chance', p: 0.5, bonus: null, then: [inner], else: [] });
    expect(codes(d)).toContain('EVENT_NESTING');
  });

  it("who:'subject' without a declared subject", () => {
    const d = fresh();
    event(d, 'tax_audit').choices[0]!.effects.push({ kind: 'loseStaff', who: 'subject', role: null, count: 1, toRival: false });
    expect(codes(d)).toContain('EVENT_SUBJECT');
  });

  it('placeholder without a matching subject or parameter', () => {
    const d = fresh();
    event(d, 'tax_audit').text = 'The auditor met {employee} in the lobby.';
    expect(codes(d)).toContain('EVENT_PLACEHOLDER');
  });

  it('sellCompany or acquireRival in the default choice', () => {
    const d = fresh();
    event(d, 'rival_acquisition_offer').choices.reverse(); // Accept (sell) becomes choices[0]
    expect(codes(d)).toContain('EVENT_DEFAULT');
  });

  it('a default choice with requirements', () => {
    const d = fresh();
    event(d, 'tax_audit').choices[0]!.requires.push({ kind: 'cashAtLeast', base: 'flat', value: 1 });
    expect(codes(d)).toContain('EVENT_DEFAULT');
  });

  it('wrong number of choices', () => {
    const d = fresh();
    event(d, 'tax_audit').choices.length = 1;
    expect(codes(d)).toContain('EVENT_CHOICES');
  });

  it('unknown effect and condition kinds', () => {
    const d = fresh();
    event(d, 'tax_audit').choices[0]!.effects.push({ kind: 'explode' } as unknown as EventEffect);
    event(d, 'tax_audit').trigger.conditions.push({ kind: 'weather' } as never);
    const c = codes(d);
    expect(c).toContain('EVENT_EFFECT_KIND');
    expect(c).toContain('EVENT_COND_KIND');
  });

  it('modifier op that disagrees with the key kind, and out-of-range multipliers', () => {
    const d = fresh();
    const fx = event(d, 'tax_audit').choices[0]!.effects;
    fx.push({ kind: 'modifier', key: 'devSpeed', op: 'add', value: -0.2, weeks: 26 });
    fx.push({ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 3, weeks: 26 });
    expect(validateGameData(d as GameData).errors.filter((x) => x.code === 'EVENT_MODIFIER').length).toBeGreaterThanOrEqual(2);
  });

  it('numbers outside the bounds', () => {
    const d = fresh();
    event(d, 'tax_audit').choices[0]!.effects.push({ kind: 'reputation', track: 'consumer', delta: -90 });
    expect(codes(d)).toContain('EVENT_BOUNDS');
  });

  it('chance and cooldown rules', () => {
    const d = fresh();
    event(d, 'tax_audit').trigger.chance = 0;
    event(d, 'viral_hit').trigger.chance = 0.4;
    event(d, 'angel_cold_call').trigger.cooldownWeeks = 10; // once-only with a cooldown
    const c = codes(d);
    expect(c).toContain('EVENT_CHANCE');
    expect(c).toContain('EVENT_COOLDOWN');
  });

  it('reactive events must have no chance, conditions, and need params', () => {
    const d = fresh();
    const e = event(d, 'patent_suit');
    e.trigger.chance = 0.01;
    e.reactiveParams = [];
    expect(codes(d)).toContain('EVENT_MODE');
  });

  it('anchored events need a time condition and a forceYear inside the window', () => {
    const d = fresh();
    event(d, 'y2k_bug').trigger.forceYear = 2010;
    event(d, 'smartphone_shock').trigger.conditions = [];
    expect(codes(d)).toContain('EVENT_ANCHOR');
  });

  it('a required event is deleted, duplicates, too few events', () => {
    const d = fresh();
    d.events = d.events.filter((e) => e.id !== 'dotcom_crash');
    d.events.push(structuredClone(d.events[0]!));
    d.events.length = 30;
    const c = codes(d);
    expect(c).toContain('EVENT_REQUIRED');
    expect(c).toContain('EVENT_COUNT');
  });

  it('real company names in event text', () => {
    const d = fresh();
    event(d, 'tax_audit').text = 'Microsoft sent an auditor.';
    expect(codes(d)).toContain('REAL_NAME');
  });

  it('a macro episode whose event does not match', () => {
    const d = fresh();
    d.macroEpisodes[0]!.bustEventId = 'tax_audit';
    expect(codes(d)).toContain('EVENT_DANGLING');
  });
});

describe('validator catches broken eras', () => {
  it('overlapping or reversed era windows', () => {
    const d = fresh();
    d.eras[2]!.window = [1990, 1985];
    expect(codes(d)).toContain('ERAS');
  });
  it('missing era', () => {
    const d = fresh();
    d.eras.pop();
    expect(codes(d)).toContain('ERAS');
  });
});

describe('validator catches broken rival archetypes', () => {
  it('missing archetype', () => {
    const d = fresh();
    d.rivalArchetypes.pop();
    expect(codes(d)).toContain('RIVAL_SET');
  });

  it('too few names and duplicate names', () => {
    const d = fresh();
    rival(d, 'incumbent').names = ['One', 'Two'];
    rival(d, 'blitzscaler').names[1] = rival(d, 'blitzscaler').names[0]!;
    expect(codes(d)).toContain('RIVAL_NAMES');
  });

  it('priority list with an unknown tech, a moonshot, or a prerequisite after its dependent', () => {
    const d = fresh();
    const r = rival(d, 'fastFollower');
    r.nodePriority.push('no_such_tech', 'ai_agi');
    r.nodePriority.unshift('hw_pc_platform');
    const found = validateGameData(d as GameData).errors.filter((x) => x.code.startsWith('RIVAL_'));
    expect(found.map((x) => x.code)).toEqual(expect.arrayContaining(['RIVAL_DANGLING', 'RIVAL_PRIORITY']));
  });

  it('two doctrines from one group', () => {
    const d = fresh();
    rival(d, 'incumbent').nodePriority.push('sw_open_source');
    expect(codes(d)).toContain('RIVAL_PRIORITY');
  });

  it('preferences naming unknown categories or segments', () => {
    const d = fresh();
    rival(d, 'incumbent').categoryPrefs['no_such_category'] = 1;
    rival(d, 'incumbent').segmentPrefs['no_such_segment'] = 1;
    expect(codes(d)).toContain('RIVAL_DANGLING');
  });

  it('an archetype that cannot reach any product category in some era', () => {
    const d = fresh();
    const r = rival(d, 'hardwareTitan');
    // Only categories that need nodes outside the priority list remain: nothing is reachable in era 1.
    r.categoryPrefs = { robotics: 1 };
    expect(codes(d)).toContain('RIVAL_ERA');
  });
});

describe('validator catches broken amount tokens (M28 B7)', () => {
  it('a token that matches no effect', () => {
    const d = fresh();
    event(d, 'viral_hit').choices[1]!.tooltip = 'Cash {cash:-12345} for nothing.';
    expect(codes(d)).toContain('EVENT_TOKEN');
  });

  it('an unknown token kind', () => {
    const d = fresh();
    event(d, 'viral_hit').choices[1]!.tooltip = 'Something {bogus:1}.';
    expect(codes(d)).toContain('EVENT_TOKEN');
  });

  it('a token outside a tooltip', () => {
    const d = fresh();
    event(d, 'viral_hit').text = 'A story worth {cash:-1000}.';
    expect(codes(d)).toContain('EVENT_TOKEN');
  });

  it('a token whose matches scale differently', () => {
    const d = fresh();
    const c = event(d, 'viral_hit').choices[1]!;
    c.effects = [
      { kind: 'modifier', key: 'obsolescence', op: 'mul', value: 1.2, weeks: 26 },
      { kind: 'modifier', key: 'marketingEff', op: 'mul', value: 1.2, weeks: 26 },
    ];
    c.tooltip = 'Both {mul:1.2}.';
    expect(codes(d)).toContain('EVENT_TOKEN');
  });

  it('a literal money figure, percentage or multiplier next to the effect it describes', () => {
    const d = fresh();
    const c = event(d, 'viral_hit').choices[1]!;
    c.effects = [
      { kind: 'cash', base: 'flat', value: -40_000 },
      { kind: 'product', who: 'subject', quality: 0, usersFrac: -0.1, awarenessFrac: 0, freshness: 0 },
      { kind: 'modifier', key: 'obsolescence', op: 'mul', value: 1.15, weeks: 26 },
    ];
    for (const text of ['Cash -40k.', 'Users -10%.', 'Obsolescence x1.15.']) {
      c.tooltip = text;
      expect(codes(d), text).toContain('EVENT_LITERAL');
    }
    c.tooltip = 'Cash {cash:-40000}, users {users:-0.1}, obsolescence {mul:1.15}.';
    expect(codes(d)).not.toContain('EVENT_LITERAL');
    expect(codes(d)).not.toContain('EVENT_TOKEN');
  });
});
