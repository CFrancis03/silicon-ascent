// M32 word budget (docs/specs/clean-screens-m32.md §4): visible words per main screen at 1280x720, Simple vs Detailed,
// plus the words in the tooltips of the values on screen. RECORD_WORDS=1 rewrites e2e/wordBaseline.json
// (record it on the last commit before M32, in Detailed).
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1, SCREENS, startSeededGame } from './helpers';
import { buildLateGame } from './lateGame';

const BASELINE = new URL('./wordBaseline.json', import.meta.url);
const RECORD = process.env['RECORD_WORDS'] === '1';
type Counts = Record<string, { visible: number; rendered: number; tooltips: number }>;
type Baseline = Record<string, Counts>;

/** Words (tokens with a letter or digit) in the visible text of #main, inside the viewport. */
async function countWords(page: Page): Promise<{ visible: number; rendered: number }> {
  return page.evaluate(() => {
    const main = document.querySelector('#main');
    if (!main) return { visible: 0, rendered: 0 };
    const words = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const skip = '.tooltip-bubble, .sr-only, [aria-hidden="true"]';
    let visible = 0;
    let rendered = 0;
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest(skip)) continue;
      const w = words(n.textContent ?? '');
      if (w === 0) continue;
      if (!el.checkVisibility()) continue;
      rendered += w;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth) visible += w;
    }
    return { visible, rendered };
  });
}

/** Opens the tooltip of each on-screen value (cap 150) and sums the bubble words. */
async function tooltipWords(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const words = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const hosts = [...document.querySelectorAll<HTMLElement>('#main .tooltip-host')].filter((h) => {
      if (!h.checkVisibility()) return false;
      const r = h.getBoundingClientRect();
      return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    }).slice(0, 150);
    let total = 0;
    for (const h of hosts) {
      h.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      await frame();
      const b = document.querySelector('.tooltip-bubble');
      if (b) total += words(b.textContent ?? '');
      h.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await frame();
    }
    return total;
  });
}



test('word budget: Simple is at most half of the baseline per screen; tooltips are cut', async ({ browser }) => {
  test.setTimeout(900_000);
  const late = buildLateGame();
  const fixtures: Record<string, (page: Page) => Promise<void>> = {
    early: async (page) => {
      await startSeededGame(page, 30);
    },
    late: async (page) => {
      await loadSlot1(page);
    },
  };
  const result: Record<string, Record<string, Counts>> = {};
  for (const [name, loader] of Object.entries(fixtures)) {
    result[name] = {};
    for (const view of ['detailed', 'simple'] as const) {
      // Early starts a new game from the start screen; late loads the slot-1 save.
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce', baseURL: `http://127.0.0.1:${process.env['E2E_PORT'] ?? '5179'}` });
      const page = await ctx.newPage();
      await freshStart(page, name === 'late' ? late.envelope : undefined);
      // The reload in setView drops a started game, so seed the prefs first and then load.
      await page.evaluate((v) => {
        const raw = localStorage.getItem('silicon-ascent.prefs');
        const p = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        p['view'] = v;
        localStorage.setItem('silicon-ascent.prefs', JSON.stringify(p));
      }, view);
      await page.reload();
      await loader(page);
      const out: Counts = {};
      for (const screen of SCREENS) {
        await gotoScreen(page, screen);
        await page.waitForTimeout(150);
        out[screen] = { ...(await countWords(page)), tooltips: await tooltipWords(page) };
      }
      result[name]![view] = out;
      await ctx.close();
    }
  }
  const lines = ['fixture view screen visible rendered tooltips'];
  for (const [f, views] of Object.entries(result)) for (const [v, cs] of Object.entries(views)) for (const [s, c] of Object.entries(cs)) lines.push(`${f} ${v} ${s} ${String(c.visible)} ${String(c.rendered)} ${String(c.tooltips)}`);
  console.log(lines.join('\n'));
  if (RECORD) {
    const base: Baseline = {};
    for (const [f, views] of Object.entries(result)) base[f] = views['detailed']!;
    writeFileSync(BASELINE, JSON.stringify(base, null, 2) + '\n');
    return;
  }
  const base = JSON.parse(readFileSync(BASELINE, 'utf8')) as Baseline;
  const fails: string[] = [];
  for (const [f, views] of Object.entries(result)) {
    let tipSum = 0;
    let tipBase = 0;
    for (const screen of SCREENS) {
      const b = base[f]![screen]!;
      const s = views['simple']![screen]!;
      const d = views['detailed']![screen]!;
      if (s.visible > 0.5 * b.visible) fails.push(`${f}/${screen}: Simple ${String(s.visible)} > 50% of ${String(b.visible)}`);
      if (d.visible > 1.02 * b.visible) fails.push(`${f}/${screen}: Detailed ${String(d.visible)} > 102% of ${String(b.visible)}`);
      tipSum += d.tooltips;
      tipBase += b.tooltips;
    }
    if (tipSum > 0.7 * tipBase) fails.push(`${f}: Detailed tooltips ${String(tipSum)} > 70% of ${String(tipBase)}`);
  }
  expect(fails, fails.join('\n')).toEqual([]);
});
