// docs/specs/weekly-m36.md §12.4: the weekly validator rejects bad content; the shipped data passes.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/data/balance';
import { gameData } from '../../src/data';
import type { Balance, GameData, ModifierKey, WeeklyMutatorDef } from '../../src/sim/types';
import { validateGameData } from './validate';
import { hasHarmfulPart, validateWeekly } from './weekly';

function codesOf(data: GameData, balance: Balance = BALANCE): string[] {
  const out: string[] = [];
  validateWeekly(data, (code, message) => void out.push(`${code} ${message}`), balance);
  return out;
}

const base = gameData.weeklyMutators;
const withMutator = (m: WeeklyMutatorDef): GameData => ({ ...gameData, weeklyMutators: [...base, m] });
const plain: WeeklyMutatorDef = {
  id: 'test-twist',
  name: 'Test twist',
  description: 'A test.',
  severity: 1,
  rules: [{ key: 'salaryCost', op: 'mul', value: 1.1, weeks: 'run' }],
  start: {},
  bans: {},
  excludeScenarios: [],
};

describe('weekly validator', () => {
  it('the shipped data passes (and validate:data has no weekly errors)', () => {
    expect(codesOf(gameData)).toEqual([]);
    expect(validateGameData(gameData).errors.filter((e) => e.code.startsWith('WEEKLY'))).toEqual([]);
    expect(codesOf(withMutator(plain))).toEqual([]);
  });

  it('a sprintStart needs techs or rules, and its rules a known key, their own op and whole weeks', () => {
    const withStart = (id: string, sprintStart: GameData['scenarios'][number]['sprintStart']): GameData => ({
      ...gameData,
      scenarios: gameData.scenarios.map((sc) => (sc.id === id ? { ...sc, sprintStart } : sc)),
    });
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [], rules: [{ key: 'adRevenue', op: 'mul', value: 0.5, weeks: 520 }] }))).toEqual([]);
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [] })).join('\n')).toMatch(/WEEKLY_SPRINT.*no techs and no rules/);
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [], rules: [] })).join('\n')).toMatch(/WEEKLY_SPRINT/);
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [], rules: [{ key: 'adRevenue', op: 'add', value: 0.5, weeks: 520 }] })).join('\n')).toMatch(/WEEKLY_SPRINT.*adRevenue/);
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [], rules: [{ key: 'adRevenue', op: 'mul', value: 0, weeks: 520 }] })).join('\n')).toMatch(/WEEKLY_SPRINT/);
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [], rules: [{ key: 'nope' as ModifierKey, op: 'mul', value: 0.5, weeks: 520 }] })).join('\n')).toMatch(/WEEKLY_SPRINT/);
    expect(codesOf(withStart('pocket-2007', { ownedTechs: [], rules: [{ key: 'adRevenue', op: 'mul', value: 0.5, weeks: 0 }] })).join('\n')).toMatch(/WEEKLY_SPRINT/);
  });

  it('rejects an unknown key, an op/kind mismatch, ×2.0 and candidateSkill −15', () => {
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'nope' as ModifierKey, op: 'mul', value: 1.1, weeks: 'run' }] })).join('\n')).toMatch(/WEEKLY_RULE_KEY/);
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'salaryCost', op: 'add', value: 1, weeks: 'run' }] })).join('\n')).toMatch(/WEEKLY_RULE_OP/);
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'salaryCost', op: 'mul', value: 2.0, weeks: 'run' }] })).join('\n')).toMatch(/WEEKLY_RULE_RANGE/);
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'candidateSkill', op: 'add', value: -15, weeks: 'run' }] })).join('\n')).toMatch(/WEEKLY_RULE_RANGE/);
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'qualityBonus', op: 'add', value: -1, weeks: 'run' }] })).join('\n')).toMatch(/WEEKLY_RULE_RANGE/);
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'salaryCost', op: 'mul', value: 1.1, weeks: 0 }] })).join('\n')).toMatch(/WEEKLY_RULE_WEEKS/);
    // M39 G: an eras window must be whole eras inside 1..eraCount, lo ≤ hi.
    for (const eras of [[0, 1], [2, 1], [1, 7], [1.5, 2]] as [number, number][]) {
      expect(codesOf(withMutator({ ...plain, rules: [{ key: 'salaryCost', op: 'mul', value: 1.1, weeks: 'run', eras }] })).join('\n'), String(eras)).toMatch(/WEEKLY_RULE_ERAS/);
    }
    expect(codesOf(withMutator({ ...plain, rules: [{ key: 'salaryCost', op: 'mul', value: 1.1, weeks: 'run', eras: [1, 2] }] }))).toEqual([]);
    expect(codesOf(withMutator({ ...plain, excludeSprintHard: ['nowhere-1900'] })).join('\n')).toMatch(/WEEKLY_SCENARIO/);
    expect(codesOf(withMutator({ ...plain, start: { cashMult: 3 } })).join('\n')).toMatch(/WEEKLY_START_RANGE/);
    expect(codesOf(withMutator({ ...plain, bans: { ipoEraOffset: 5 } })).join('\n')).toMatch(/WEEKLY_START_RANGE/);
  });

  it('rejects a mutator with no harmful part; counts start tweaks and bans as harm', () => {
    const buff: WeeklyMutatorDef = { ...plain, rules: [{ key: 'salaryCost', op: 'mul', value: 0.9, weeks: 'run' }], start: { cashMult: 1.2 } };
    expect(hasHarmfulPart(buff)).toBe(false);
    expect(codesOf(withMutator(buff)).join('\n')).toMatch(/WEEKLY_NO_HARM/);
    expect(hasHarmfulPart({ ...buff, bans: { loans: true } })).toBe(true);
    expect(hasHarmfulPart({ ...buff, start: { rep: { consumer: -5 } } })).toBe(true);
    expect(hasHarmfulPart({ ...buff, start: { staffMult: 0.5 } })).toBe(true);
    for (const m of base) expect(hasHarmfulPart(m), m.id).toBe(true);
  });

  it('rejects text that is too long, duplicate ids and bad severities', () => {
    expect(codesOf(withMutator({ ...plain, name: 'x'.repeat(25) })).join('\n')).toMatch(/WEEKLY_TEXT/);
    expect(codesOf(withMutator({ ...plain, description: 'x'.repeat(81) })).join('\n')).toMatch(/WEEKLY_TEXT/);
    expect(codesOf(withMutator({ ...plain, id: 'stagflation' })).join('\n')).toMatch(/WEEKLY_DUPLICATE_ID/);
    expect(codesOf(withMutator({ ...plain, severity: 4 as 1 })).join('\n')).toMatch(/WEEKLY_SEVERITY/);
  });

  it('rejects a self-pair, a duplicate pair and an unknown id in a pair', () => {
    const pairs = (p: readonly (readonly [string, string])[]): GameData => ({ ...gameData, weeklyBannedPairs: [...gameData.weeklyBannedPairs, ...p] });
    expect(codesOf(pairs([['stagflation', 'stagflation']])).join('\n')).toMatch(/itself/);
    expect(codesOf(pairs([['hot-money', 'bootstrapped']])).join('\n')).toMatch(/twice/);
    expect(codesOf(pairs([['stagflation', 'nope']])).join('\n')).toMatch(/unknown mutator/);
  });

  it('rejects an unknown excluded scenario and unknown or too few pool scenarios', () => {
    expect(codesOf(withMutator({ ...plain, excludeScenarios: ['mars-2100'] })).join('\n')).toMatch(/WEEKLY_SCENARIO/);
    const pool = (scenarioPool: string[]): Balance => ({ ...BALANCE, weekly: { ...BALANCE.weekly, scenarioPool } });
    expect(codesOf(gameData, pool([...BALANCE.weekly.scenarioPool, 'mars-2100'])).join('\n')).toMatch(/WEEKLY_POOL/);
    expect(codesOf(gameData, pool(['garage-1978', 'web-1995', 'crash-2001', 'cloud-2016'])).join('\n')).toMatch(/WEEKLY_POOL/);
  });

  it('rejects a pool scenario × difficulty with fewer than 2 eligible mutators', () => {
    const few: GameData = { ...gameData, weeklyBannedPairs: [], weeklyMutators: base.filter((m) => m.id === 'stagflation' || m.id === 'bootstrapped') };
    const withCloud: Balance = { ...BALANCE, weekly: { ...BALANCE.weekly, scenarioPool: [...BALANCE.weekly.scenarioPool.filter((id) => id !== 'cloud-2016'), 'cloud-2016'] } };
    // bootstrapped is excluded on cloud-2016, leaving one eligible mutator there.
    expect(codesOf(few, withCloud).join('\n')).toMatch(/WEEKLY_ELIGIBLE weekly cloud-2016/);
    const capped: Balance = { ...BALANCE, weekly: { ...BALANCE.weekly, scenarioBudget: { 'web-1995': { normal: { minSeverity: 1, budget: 0 } } } } };
    expect(codesOf(gameData, capped).join('\n')).toMatch(/WEEKLY_ELIGIBLE weekly web-1995/);
  });

  it('rejects a mutator set that makes a pool scenario inconsistent', () => {
    // Shipped mutators can't break a start (staff only shrinks, equity and rep are clamped), so the hook is checked
    // with a synthetic pool scenario that is over its office cap.
    const crowded = { ...gameData.scenarios[2], id: 'crowded', staff: [{ role: 'engineer' as const, skill: 50, specialty: null, count: 400 }] };
    const data: GameData = { ...gameData, scenarios: [...gameData.scenarios, crowded as GameData['scenarios'][number]] };
    const b: Balance = { ...BALANCE, weekly: { ...BALANCE.weekly, scenarioPool: [...BALANCE.weekly.scenarioPool, 'crowded'] } };
    expect(codesOf(data, b).join('\n')).toMatch(/WEEKLY_START weekly crowded/);
  });
});
