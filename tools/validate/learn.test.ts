// Tests for the Help → Learn validator: the shipped glossary and screen guides pass, and deliberately broken
// data is caught.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glossary, LEARN_PLACEHOLDER, LEARN_SCREEN_IDS, LEARN_VALUES, screenGuides } from '../../src/data';
import type { GlossaryEntry, ScreenGuide } from '../../src/data';
import { BALANCE } from '../../src/data/balance';
import {
  checkScreenIdsMatch,
  fillLearnText,
  summarizeLearn,
  LEARN_BASELINE_WORDS,
  LEARN_TOTAL_RATIO,
  uiScreenIdsFromSource,
  validateLearn,
  wordCount,
} from './learn';
import type { LearnContent } from './learn';

type Mutable<T> = { -readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? U[] : T[K] };
interface Draft {
  glossary: Mutable<GlossaryEntry>[];
  screenGuides: Mutable<ScreenGuide>[];
  values: Record<string, string>;
  screenIds: string[];
}
const fresh = (): Draft =>
  structuredClone({ glossary, screenGuides, values: LEARN_VALUES, screenIds: LEARN_SCREEN_IDS }) as unknown as Draft;

function run(d: Draft | LearnContent): string[] {
  const out: string[] = [];
  validateLearn(d as LearnContent, (code) => void out.push(code));
  return out;
}
const entry = (d: Draft, id: string): Mutable<GlossaryEntry> => {
  const g = d.glossary.find((x) => x.id === id);
  if (!g) throw new Error(`fixture: no glossary entry ${id}`);
  return g;
};
const guide = (d: Draft, id: string): Mutable<ScreenGuide> => {
  const s = d.screenGuides.find((x) => x.id === id);
  if (!s) throw new Error(`fixture: no screen guide ${id}`);
  return s;
};
const storeSource = readFileSync(new URL('../../src/ui/store.ts', import.meta.url), 'utf8');

describe('shipped Learn content', () => {
  it('passes every Learn check', () => {
    expect(run({ glossary, screenGuides, values: LEARN_VALUES, screenIds: LEARN_SCREEN_IDS })).toEqual([]);
  });

  it('covers the spec: 51 glossary entries and one guide per screen', () => {
    const s = summarizeLearn({ glossary, screenGuides, values: LEARN_VALUES, screenIds: LEARN_SCREEN_IDS });
    expect(s.glossary).toBe(51);
    expect(s.screenGuides).toBe(8);
    expect(screenGuides.map((g) => g.id).sort()).toEqual([...LEARN_SCREEN_IDS].sort());
  });

  it('M32: total Learn words are at most 70% of the pre-M32 baseline', () => {
    const s = summarizeLearn({ glossary, screenGuides, values: LEARN_VALUES, screenIds: LEARN_SCREEN_IDS });
    expect(s.totalWords).toBeLessThanOrEqual(LEARN_BASELINE_WORDS * LEARN_TOTAL_RATIO);
  });

  it('screen ids match SCREENS in src/ui/store.ts', () => {
    const ui = uiScreenIdsFromSource(storeSource);
    expect(ui).not.toBeNull();
    expect([...(ui ?? [])].sort()).toEqual([...LEARN_SCREEN_IDS].sort());
    const out: string[] = [];
    checkScreenIdsMatch(LEARN_SCREEN_IDS, ui, (c) => void out.push(c));
    expect(out).toEqual([]);
  });

  it('placeholder values come from BALANCE', () => {
    expect(LEARN_VALUES.refocusRampWeeks).toBe(String(BALANCE.economy.refocusRampWeeks));
    expect(LEARN_VALUES.rampOutputPct).toBe(String(Math.round(BALANCE.economy.rampMult * 100)));
    expect(LEARN_VALUES.founderBonusCapPct).toBe(String(Math.round(BALANCE.meta.totalCap * 100)));
    expect(LEARN_VALUES.bankruptWeeks).toBe(String(BALANCE.economy.bankruptWeeks));
    expect(LEARN_VALUES.startYear).toBe('1978');
    expect(LEARN_VALUES.endYear).toBe('2045');
  });

  it('the shared placeholder regex fills every text completely', () => {
    const all = [...glossary.map((g) => g.text), ...screenGuides.flatMap((s) => [s.purpose, ...s.read, s.watchOut])];
    for (const t of all) {
      const shown = t.replace(LEARN_PLACEHOLDER, (_, k: keyof typeof LEARN_VALUES) => LEARN_VALUES[k]);
      expect(shown).toBe(fillLearnText(t, LEARN_VALUES));
      expect(shown).not.toMatch(/[{}]/);
    }
    expect(fillLearnText(entry(fresh(), 'ramp').text, LEARN_VALUES)).toContain(`${LEARN_VALUES.refocusRampWeeks} weeks`);
  });

  it('counts words on whitespace', () => {
    expect(wordCount('  One week   of game time. ')).toBe(5);
  });
});

describe('broken glossary is caught', () => {
  it('duplicate id', () => {
    const d = fresh();
    entry(d, 'burn').id = 'cash';
    expect(run(d)).toContain('GLOSSARY_DUP');
  });

  it('id that is not kebab-case', () => {
    const d = fresh();
    entry(d, 'tech-debt').id = 'Tech_Debt';
    expect(run(d)).toContain('GLOSSARY_ID');
  });

  it('seeAlso that does not resolve, points at itself, or repeats', () => {
    const d = fresh();
    entry(d, 'cash').seeAlso = ['no-such-term'];
    expect(run(d)).toContain('GLOSSARY_SEE_ALSO');
    const self = fresh();
    entry(self, 'cash').seeAlso = ['cash'];
    expect(run(self)).toContain('GLOSSARY_SEE_ALSO');
    const twice = fresh();
    entry(twice, 'cash').seeAlso = ['burn', 'burn'];
    expect(run(twice)).toContain('GLOSSARY_SEE_ALSO');
  });

  it('empty strings and empty lists', () => {
    for (const patch of [{ term: '' }, { text: '   ' }, { aliases: [''] }, { aliases: [] }, { seeAlso: [] }]) {
      const d = fresh();
      Object.assign(entry(d, 'runway'), patch);
      expect(run(d), JSON.stringify(patch)).toContain('LEARN_EMPTY');
    }
  });

  it('untrimmed or doubled whitespace', () => {
    const d = fresh();
    entry(d, 'runway').text = 'Weeks until  cash runs out.';
    expect(run(d)).toContain('LEARN_WHITESPACE');
  });

  it('text over the word budget', () => {
    const d = fresh();
    entry(d, 'tick').text = Array.from({ length: 46 }, () => 'word').join(' ') + '.';
    expect(run(d)).toContain('LEARN_LENGTH');
  });

  it('text over the character budget (counted after filling placeholders)', () => {
    const d = fresh();
    entry(d, 'tick').text = `${'x'.repeat(270)} {bankruptWeeks}`;
    expect(run(d)).toEqual([]);
    entry(d, 'tick').text = `${'x'.repeat(280)} {bankruptWeeks}`;
    expect(run(d)).toContain('LEARN_LENGTH');
  });

  it('unknown placeholder and stray braces', () => {
    const d = fresh();
    entry(d, 'ramp').text = 'Half output for {rampWeeksTypo} weeks.';
    expect(run(d)).toContain('LEARN_PLACEHOLDER');
    const stray = fresh();
    entry(stray, 'ramp').text = 'Half output for {4 weeks.';
    expect(run(stray)).toContain('LEARN_PLACEHOLDER');
  });

  it('exclamation marks and real company names', () => {
    const d = fresh();
    entry(d, 'crunch').text = 'Overtime. Watch out!';
    expect(run(d)).toContain('LEARN_STYLE');
    const real = fresh();
    entry(real, 'platform').text = 'A product others build on, like Windows.';
    expect(run(real)).toContain('REAL_NAME');
  });

  it('a term or alias used by two entries', () => {
    const d = fresh();
    entry(d, 'burn').aliases = ['Runway'];
    expect(run(d)).toContain('GLOSSARY_TERM_DUP');
  });

  it('unknown screen', () => {
    const d = fresh();
    (entry(d, 'cash') as { screen?: string }).screen = 'bank';
    expect(run(d)).toContain('LEARN_SCREEN');
  });

  it('too few entries', () => {
    const d = fresh();
    d.glossary = d.glossary.slice(0, 10).map((g) => ({ ...g, seeAlso: undefined }));
    for (const s of d.screenGuides) s.terms = [];
    expect(run(d)).toEqual(['GLOSSARY_COUNT']);
  });
});

describe('broken screen guides are caught', () => {
  it('id outside the allowed set', () => {
    const d = fresh();
    (guide(d, 'events') as { id: string }).id = 'inbox';
    const codes = run(d);
    expect(codes).toContain('GUIDE_SCREEN');
    expect(codes).toContain('GUIDE_MISSING');
  });

  it('a screen with no guide, and a screen with two', () => {
    const d = fresh();
    d.screenGuides = d.screenGuides.filter((s) => s.id !== 'market');
    expect(run(d)).toEqual(['GUIDE_MISSING']);
    const dup = fresh();
    dup.screenGuides.push(structuredClone(guide(dup, 'tech')));
    expect(run(dup)).toContain('GUIDE_DUP');
  });

  it('wrong number of read lines', () => {
    const d = fresh();
    (guide(d, 'tech') as { read: string[] }).read = ['One.', 'Two.'];
    expect(run(d)).toContain('GUIDE_SHAPE');
  });

  it('empty fields', () => {
    for (const field of ['title', 'purpose', 'watchOut'] as const) {
      const d = fresh();
      guide(d, 'finance')[field] = '';
      expect(run(d), field).toContain('LEARN_EMPTY');
    }
    const d = fresh();
    (guide(d, 'finance') as { read: string[] }).read = ['One.', '', 'Three.'];
    expect(run(d)).toContain('LEARN_EMPTY');
  });

  it('card over the word budget', () => {
    const d = fresh();
    const long = Array.from({ length: 25 }, () => 'word').join(' ');
    (guide(d, 'dashboard') as { read: string[] }).read = [long, long, long];
    expect(run(d)).toContain('LEARN_LENGTH');
  });

  it('term that is not a glossary id', () => {
    const d = fresh();
    guide(d, 'rivals').terms = ['grudge'];
    expect(run(d)).toContain('GUIDE_TERM');
  });

  it('bad placeholder in a guide', () => {
    const d = fresh();
    guide(d, 'people').watchOut = 'Moves cost {rampWeeks} weeks.';
    expect(run(d)).toContain('LEARN_PLACEHOLDER');
  });
});

describe('screen id sync with the UI', () => {
  const store = (ids: string[]): string =>
    `export const SCREENS = [\n${ids.map((id) => `  { id: '${id}', label: 'X', key: 'x' },`).join('\n')}\n] as const;`;

  it('reads ids from the SCREENS declaration', () => {
    expect(uiScreenIdsFromSource(store(['a', 'b']))).toEqual(['a', 'b']);
    expect(uiScreenIdsFromSource('export const OTHER = [];')).toBeNull();
  });

  it('flags a UI screen with no Learn id, a Learn id with no UI screen, and an unreadable store', () => {
    const codes = (learn: string[], ui: string[] | null): string[] => {
      const out: string[] = [];
      checkScreenIdsMatch(learn, ui, (c, m) => void out.push(`${c}: ${m}`));
      return out;
    };
    expect(codes(['a', 'b'], ['a', 'b', 'c'])).toEqual(['LEARN_SCREEN_SYNC: UI screen "c" is missing from LEARN_SCREEN_IDS']);
    expect(codes(['a', 'b'], ['a'])).toEqual(['LEARN_SCREEN_SYNC: LEARN_SCREEN_IDS has "b", which is not a UI screen']);
    expect(codes(['a'], null)).toHaveLength(1);
  });
});
