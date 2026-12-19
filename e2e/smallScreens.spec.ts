import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1, measureOverflow, MENU_TABS, SCREENS } from './helpers';
import { buildLateGame } from './lateGame';

// Small-screen layout: 1024x768 (small laptop / landscape tablet), 1366x768 (common laptop), 768x1024 (portrait tablet).
const SIZES = [
  { width: 1024, height: 768, oneRow: true },
  { width: 1366, height: 768, oneRow: true },
  { width: 768, height: 1024, oneRow: false },
] as const;
const VIEWS = ['simple', 'detailed'] as const;

let late: ReturnType<typeof buildLateGame> | null = null;

/** Rewrites the late-game envelope's game state (e.g. to end the run). */
function withState(envelope: string, edit: (state: { status: string }) => void): string {
  const env = JSON.parse(envelope) as { meta: unknown; data: string };
  const data = JSON.parse(env.data) as { status: string };
  edit(data);
  return JSON.stringify({ meta: env.meta, data: JSON.stringify(data) });
}

async function check(page: Page, vp: { width: number }, where: string, failures: string[]): Promise<void> {
  const o = await measureOverflow(page);
  if (o.scrollWidth > o.innerWidth) failures.push(`${where}: document ${String(o.scrollWidth)} > ${String(o.innerWidth)} ${o.culprits.join(' | ')}`);
  if (o.mainScrollWidth > o.mainClientWidth) failures.push(`${where}: main scrolls sideways ${String(o.mainScrollWidth)} > ${String(o.mainClientWidth)} ${o.culprits.join(' | ')}`);
  const wide = await page.evaluate((w) => {
    const main = document.getElementById('main');
    if (!main) return [] as string[];
    const out: string[] = [];
    // Content inside any container that scrolls sideways on its own is fine (the page-level checks above still catch real overflow).
    const inScroller = (el: HTMLElement): boolean => {
      for (let p = el.parentElement; p && p !== main; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'auto' || ox === 'scroll') return true;
      }
      return false;
    };
    for (const el of Array.from(main.querySelectorAll<HTMLElement>('*'))) {
      if (el.closest('.tt-viewport, .tooltip-bubble, .table-scroll, .tt-graph, .ft-board, [role="grid"], .scroll-x') || inScroller(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width > w + 0.5) out.push(`${el.tagName.toLowerCase()}.${String(el.className)} ${String(Math.round(r.width))}`);
      if (out.length >= 4) break;
    }
    return out;
  }, vp.width);
  if (wide.length > 0) failures.push(`${where}: wider than viewport ${wide.join(' | ')}`);
}

/** One row: the bar is under 64 px tall and no child sticks out of it sideways. */
async function headerRows(page: Page): Promise<{ height: number; overflow: number }> {
  return page.locator('.top-bar').evaluate((el) => ({ height: el.getBoundingClientRect().height, overflow: el.scrollWidth - el.clientWidth }));
}

for (const vp of SIZES) {
  for (const view of VIEWS) {
    test(`late game fits ${String(vp.width)}x${String(vp.height)} in ${view} view`, async ({ page }) => {
      late ??= buildLateGame({ ticks: 2200 });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await freshStart(page, late.envelope);
      await page.evaluate((v) => localStorage.setItem('silicon-ascent.prefs', JSON.stringify({ view: v })), view);
      await page.reload();
      const failures: string[] = [];
      for (const tab of MENU_TABS) {
        await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: tab, exact: true }).click();
        await check(page, vp, `${view} start/${tab}`, failures);
      }
      await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'New game', exact: true }).click();
      await loadSlot1(page);
      for (const screen of SCREENS) {
        await gotoScreen(page, screen);
        await check(page, vp, `${view} ${screen}`, failures);
        if (vp.oneRow) {
          const h = await headerRows(page);
          if (h.height >= 64 || h.overflow > 0) failures.push(`${view} ${screen}: top bar is ${String(Math.round(h.height))}px tall, overflows by ${String(h.overflow)}`);
        }
      }
      expect(failures, failures.join('\n')).toEqual([]);
    });
  }

  test(`score screen fits ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    late ??= buildLateGame({ ticks: 2200 });
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await freshStart(page, withState(late.envelope, (s) => { s.status = 'lost'; }));
    await page.getByRole('button', { name: 'Load slot 1' }).click();
    await expect(page.locator('#main')).toBeVisible();
    const failures: string[] = [];
    await check(page, vp, 'score', failures);
    expect(failures, failures.join('\n')).toEqual([]);
  });
}

test('the "⋯" menu holds the tools below 1280 and the header stays one row at 1024', async ({ page }) => {
  late ??= buildLateGame({ ticks: 2200 });
  await page.setViewportSize({ width: 1024, height: 768 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await expect(page.getByRole('combobox', { name: 'Visual theme' })).toHaveCount(0);
  await page.getByText('\u22EF').click();
  await expect(page.getByRole('combobox', { name: 'Visual theme' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Help and shortcuts' })).toBeVisible();
  const box = await page.locator('.more-pop').boundingBox();
  expect((box?.x ?? -1) + (box?.width ?? 0)).toBeLessThanOrEqual(1024);
  expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
});

// Screenshots for review (reports/layout-small/shots/). Not an assertion about looks; run by the full suite.
for (const vp of SIZES) {
  test(`screenshots at ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    late ??= buildLateGame({ ticks: 2200 });
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await freshStart(page, late.envelope);
    await loadSlot1(page);
    for (const [screen, name] of [['Dashboard', 'dashboard'], ['Products', 'products'], ['Tech Tree', 'tech-tree']] as const) {
      await gotoScreen(page, screen);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `reports/layout-small/shots/${name}-${String(vp.width)}x${String(vp.height)}.png` });
    }
  });
}

// The existing 1280 header check lives in layout.spec.ts; the same +12% check at 1024 and 1366 (below 1280 the tools sit in the "⋯" menu).
for (const width of [1024, 1366]) {
  test(`header stays on one row at ${String(width)}x768 for a ranked Ironman late game`, async ({ page }) => {
    late ??= buildLateGame({ ticks: 1700 });
    const env = JSON.parse(late.envelope) as { meta: unknown; data: string };
    const data = JSON.parse(env.data) as { meta: { ironman: boolean; ranked: boolean; ironmanBroken: boolean }; world: { macro: Record<string, unknown> } };
    data.meta.ironman = true;
    data.meta.ranked = true;
    data.meta.ironmanBroken = true;
    Object.assign(data.world.macro, { phase: 'recession', episodeId: 'creditCrunch', valuation: 0.55, weeksLeft: 40 });
    await page.setViewportSize({ width, height: 768 });
    await freshStart(page, JSON.stringify({ meta: env.meta, data: JSON.stringify(data) }));
    await loadSlot1(page);
    await expect(page.getByTestId('mood-chip')).toBeVisible();
    const bar = await page.locator('.top-bar').boundingBox();
    expect(bar?.height ?? 999).toBeLessThan(64);
    const save = await page.getByText('Save / Load').boundingBox();
    expect((save?.x ?? 9999) + (save?.width ?? 0)).toBeLessThanOrEqual(width);
    const need = await page.locator('.top-bar').evaluate((el) => {
      const kids = [...el.children].filter((c) => (c as HTMLElement).offsetWidth > 0 && getComputedStyle(c).position !== 'absolute') as HTMLElement[];
      const cs = getComputedStyle(el);
      const gap = parseFloat(cs.columnGap) || 0;
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      return kids.reduce((t, k) => t + k.getBoundingClientRect().width * 1.12, 0) + gap * Math.max(0, kids.length - 1) + pad;
    });
    expect(need, `header needs ${String(Math.round(need))}px at +12% font width`).toBeLessThanOrEqual(width - 24);
  });
}
