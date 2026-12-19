// Help → Learn content validation (docs/specs/tutorial.md §7, §10.19, §10.21): the glossary, the
// "How to read this screen" cards and the placeholders they use. Pure functions that report through `err`.
import type { GlossaryEntry } from '../../src/data/glossary';
import type { ScreenGuide } from '../../src/data/screenGuides';
import { checkForbidden } from './validate';

type Err = (code: string, message: string) => void;

export interface LearnContent {
  glossary: readonly GlossaryEntry[];
  screenGuides: readonly ScreenGuide[];
  /** Placeholder values (LEARN_VALUES). */
  values: Readonly<Record<string, string>>;
  /** Allowed screen ids (LEARN_SCREEN_IDS); every one needs a guide. */
  screenIds: readonly string[];
}

export interface LearnRules {
  minGlossary: number;
  /** Glossary text: tooltip-sized. M32: ≤ 30 words. */
  maxGlossaryWords: number;
  maxGlossaryChars: number;
  maxTermChars: number;
  /** Whole screen card (purpose + read lines + watch out). M32: ≤ 55 words. */
  maxGuideWords: number;
  maxGuideLineChars: number;
}

export const DEFAULT_LEARN_RULES: LearnRules = {
  minGlossary: 50,
  maxGlossaryWords: 30,
  maxGlossaryChars: 280,
  maxTermChars: 32,
  maxGuideWords: 55,
  maxGuideLineChars: 160,
};

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Same syntax as LEARN_PLACEHOLDER in src/data/learnValues.ts (a fresh regex: no shared lastIndex). */
const PLACEHOLDER_RE = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

export const wordCount = (text: string): number => text.split(/\s+/).filter((w) => w.length > 0).length;

/** Text as the player reads it: placeholders replaced by their values (unknown ones left as written). */
export const fillLearnText = (text: string, values: LearnContent['values']): string =>
  text.replace(PLACEHOLDER_RE, (whole, key: string) => (Object.hasOwn(values, key) ? (values[key] as string) : whole));

/** Problems with one piece of copy: empty, untrimmed, bad placeholders, exclamation marks, real names. */
function checkText(where: string, text: unknown, values: LearnContent['values'], err: Err): text is string {
  if (typeof text !== 'string' || text.trim().length === 0) {
    err('LEARN_EMPTY', `${where}: empty text`);
    return false;
  }
  if (text !== text.trim() || /\s{2,}/.test(text)) err('LEARN_WHITESPACE', `${where}: leading, trailing or doubled whitespace`);
  for (const m of text.matchAll(PLACEHOLDER_RE)) {
    const key = m[1] as string;
    if (!Object.hasOwn(values, key)) err('LEARN_PLACEHOLDER', `${where}: unknown placeholder {${key}}`);
  }
  if (/[{}]/.test(text.replace(PLACEHOLDER_RE, ''))) err('LEARN_PLACEHOLDER', `${where}: stray brace (placeholders are {key})`);
  if (text.includes('!')) err('LEARN_STYLE', `${where}: no exclamation marks`);
  checkForbidden(where, text, err);
  return true;
}

function validateGlossary(c: LearnContent, rules: LearnRules, err: Err): Set<string> {
  const ids = new Set<string>();
  const words = new Map<string, string>(); // lower-cased term or alias → owning id
  const screens = new Set(c.screenIds);
  if (c.glossary.length < rules.minGlossary) err('GLOSSARY_COUNT', `glossary has ${c.glossary.length} entries (min ${rules.minGlossary})`);

  for (const g of c.glossary) {
    const id = `glossary ${g.id}`;
    if (!ID_RE.test(g.id)) err('GLOSSARY_ID', `${id}: id must be kebab-case`);
    if (ids.has(g.id)) err('GLOSSARY_DUP', `${id}: duplicate id`);
    ids.add(g.id);

    if (checkText(`${id} term`, g.term, c.values, err) && g.term.length > rules.maxTermChars) {
      err('LEARN_LENGTH', `${id}: term over ${rules.maxTermChars} characters`);
    }
    if (checkText(`${id} text`, g.text, c.values, err)) {
      const shown = fillLearnText(g.text, c.values);
      const n = wordCount(shown);
      if (n > rules.maxGlossaryWords) err('LEARN_LENGTH', `${id}: ${n} words (max ${rules.maxGlossaryWords})`);
      if (shown.length > rules.maxGlossaryChars) err('LEARN_LENGTH', `${id}: ${shown.length} characters (max ${rules.maxGlossaryChars})`);
    }
    for (const a of g.aliases ?? []) checkText(`${id} alias`, a, c.values, err);
    if (g.aliases?.length === 0) err('LEARN_EMPTY', `${id}: empty aliases list (omit it instead)`);
    if (g.seeAlso?.length === 0) err('LEARN_EMPTY', `${id}: empty seeAlso list (omit it instead)`);

    for (const w of [g.term, ...(g.aliases ?? [])]) {
      if (typeof w !== 'string') continue;
      const key = w.trim().toLowerCase();
      const owner = words.get(key);
      if (owner !== undefined && owner !== g.id) err('GLOSSARY_TERM_DUP', `${id}: "${w}" is already used by ${owner}`);
      else if (owner === g.id) err('GLOSSARY_TERM_DUP', `${id}: "${w}" repeated`);
      words.set(key, g.id);
    }
    if (g.screen !== undefined && !screens.has(g.screen)) err('LEARN_SCREEN', `${id}: unknown screen "${g.screen}"`);
  }

  for (const g of c.glossary) {
    const seen = new Set<string>();
    for (const s of g.seeAlso ?? []) {
      if (!ids.has(s)) err('GLOSSARY_SEE_ALSO', `glossary ${g.id}: seeAlso "${s}" does not exist`);
      if (s === g.id) err('GLOSSARY_SEE_ALSO', `glossary ${g.id}: seeAlso points at itself`);
      if (seen.has(s)) err('GLOSSARY_SEE_ALSO', `glossary ${g.id}: seeAlso "${s}" repeated`);
      seen.add(s);
    }
  }
  return ids;
}

function validateGuides(c: LearnContent, glossaryIds: Set<string>, rules: LearnRules, err: Err): void {
  const allowed = new Set(c.screenIds);
  const covered = new Set<string>();
  for (const s of c.screenGuides) {
    const id = `screen guide ${s.id}`;
    if (!allowed.has(s.id)) err('GUIDE_SCREEN', `${id}: not a screen id (${c.screenIds.join(', ')})`);
    if (covered.has(s.id)) err('GUIDE_DUP', `${id}: duplicate`);
    covered.add(s.id);

    checkText(`${id} title`, s.title, c.values, err);
    const read: readonly unknown[] = Array.isArray(s.read) ? s.read : [];
    if (read.length !== 3) err('GUIDE_SHAPE', `${id}: needs exactly 3 read lines, has ${read.length}`);
    const lines: [string, unknown][] = [['purpose', s.purpose], ...read.map((r, i): [string, unknown] => [`read ${i + 1}`, r]), ['watchOut', s.watchOut]];
    let words = 0;
    for (const [name, text] of lines) {
      if (!checkText(`${id} ${name}`, text, c.values, err)) continue;
      const shown = fillLearnText(text, c.values);
      words += wordCount(shown);
      if (shown.length > rules.maxGuideLineChars) err('LEARN_LENGTH', `${id} ${name}: ${shown.length} characters (max ${rules.maxGuideLineChars})`);
    }
    if (words > rules.maxGuideWords) err('LEARN_LENGTH', `${id}: ${words} words (max ${rules.maxGuideWords})`);
    for (const t of s.terms) if (!glossaryIds.has(t)) err('GUIDE_TERM', `${id}: term "${t}" is not a glossary id`);
  }
  for (const sid of c.screenIds) if (!covered.has(sid)) err('GUIDE_MISSING', `no screen guide for screen "${sid}"`);
}

export function validateLearn(c: LearnContent, err: Err, rules: LearnRules = DEFAULT_LEARN_RULES): void {
  for (const [k, v] of Object.entries(c.values)) if (v.trim().length === 0) err('LEARN_EMPTY', `LEARN_VALUES.${k} is empty`);
  const ids = validateGlossary(c, rules, err);
  validateGuides(c, ids, rules, err);
}

/**
 * Screen ids declared by `SCREENS` in src/ui/store.ts, read from its source text (tools must not pull the UI
 * store and its dependencies into the validator). Returns null when the declaration can't be found.
 */
export function uiScreenIdsFromSource(source: string): string[] | null {
  const block = /export const SCREENS\s*=\s*\[([\s\S]*?)\]\s*as const/.exec(source);
  if (!block) return null;
  return [...(block[1] as string).matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1] as string);
}

/** LEARN_SCREEN_IDS must list exactly the UI's screens, in any order. */
export function checkScreenIdsMatch(learnIds: readonly string[], uiIds: readonly string[] | null, err: Err): void {
  if (uiIds === null || uiIds.length === 0) {
    err('LEARN_SCREEN_SYNC', 'could not read SCREENS from src/ui/store.ts');
    return;
  }
  for (const id of uiIds) if (!learnIds.includes(id)) err('LEARN_SCREEN_SYNC', `UI screen "${id}" is missing from LEARN_SCREEN_IDS`);
  for (const id of learnIds) if (!uiIds.includes(id)) err('LEARN_SCREEN_SYNC', `LEARN_SCREEN_IDS has "${id}", which is not a UI screen`);
}

export interface LearnSummary {
  glossary: number;
  screenGuides: number;
  maxGlossaryWords: number;
  maxGuideWords: number;
  totalWords: number;
}

/** Glossary plus screen-guide words before M32 (recorded 1664); the shipped total must stay at or under LEARN_TOTAL_RATIO of it. */
export const LEARN_BASELINE_WORDS = 1664;
export const LEARN_TOTAL_RATIO = 0.7;

export function summarizeLearn(c: LearnContent): LearnSummary {
  const words = (t: string): number => wordCount(fillLearnText(t, c.values));
  const guideWords = (s: ScreenGuide): number => [s.purpose, ...s.read, s.watchOut].reduce((n, t) => n + words(t), 0);
  return {
    glossary: c.glossary.length,
    screenGuides: c.screenGuides.length,
    maxGlossaryWords: Math.max(0, ...c.glossary.map((g) => words(g.text))),
    maxGuideWords: Math.max(0, ...c.screenGuides.map(guideWords)),
    totalWords: c.glossary.reduce((n, g) => n + words(g.text), 0) + c.screenGuides.reduce((n, g) => n + guideWords(g), 0),
  };
}
