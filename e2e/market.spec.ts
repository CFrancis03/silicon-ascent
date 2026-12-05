import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1, measureOverflow, startSeededGame, VIEWPORTS } from './helpers';
import { buildLateGame } from './lateGame';

// M11 (docs/specs/market-ui.md acceptance 14): the Market screen never scrolls the document, with no tab open and
// with each tab open, and only the three named panels (the table body, the detail body, a tab body) may scroll.

/** Elements inside #main (and #main itself) whose content is taller than the box, other than the allowed panels. */
async function strayScrollers(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const allowed = (el: Element): boolean => el.matches('.mk-detail-body, .mk-tab-body') || (el.matches('.dt-scroll') && el.closest('.mk-table-body') !== null);
    const main = document.getElementById('main');
    if (!main) return ['#main missing'];
    const out: string[] = [];
    for (const el of [main, ...Array.from(main.querySelectorAll<HTMLElement>('*'))]) {
      if (el.closest('svg') || el.matches('.sr-only')) continue;
      if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0 && !allowed(el)) {
        out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').filter(Boolean).join('.')} ${String(el.scrollHeight)} > ${String(el.clientHeight)}`);
      }
    }
    return out;
  });
}

async function check(page: Page, where: string, failures: string[]): Promise<void> {
  const o = await measureOverflow(page);
  if (o.scrollWidth > o.innerWidth || o.scrollHeight > o.innerHeight) {
    failures.push(`${where}: page ${String(o.scrollWidth)}x${String(o.scrollHeight)} > ${String(o.innerWidth)}x${String(o.innerHeight)} ${o.culprits.join(' | ')}`);
  }
  if (o.mainScrollWidth > o.mainClientWidth) failures.push(`${where}: main scrolls sideways ${String(o.mainScrollWidth)} > ${String(o.mainClientWidth)} ${o.culprits.join(' | ')}`);
  const stray = await strayScrollers(page);
  if (stray.length > 0) failures.push(`${where}: unexpected scroller(s) ${stray.join(' | ')}`);
}

async function allStates(page: Page, label: string): Promise<string[]> {
  const failures: string[] = [];
  await gotoScreen(page, 'Market');
  await expect(page.getByRole('grid', { name: 'Segments' })).toBeVisible();
  await check(page, `${label} no tab`, failures);
  for (const tab of ['Capacity', 'Revenue mix']) {
    const t = page.getByRole('tab', { name: new RegExp(tab) });
    await t.click();
    await expect(page.getByRole('tabpanel')).toBeVisible();
    await check(page, `${label} ${tab} tab`, failures);
    await t.click();
    await expect(page.getByRole('tabpanel')).toHaveCount(0);
  }
  return failures;
}

for (const vp of VIEWPORTS) {
  test(`market: no page overflow at ${String(vp.width)}x${String(vp.height)} (new game)`, async ({ page }) => {
    await page.setViewportSize(vp);
    await freshStart(page);
    await startSeededGame(page);
    const failures = await allStates(page, 'new game');
    expect(failures, failures.join('\n')).toEqual([]);
  });
}

let late: ReturnType<typeof buildLateGame> | null = null;
for (const vp of VIEWPORTS) {
  test(`market: no page overflow at ${String(vp.width)}x${String(vp.height)} (late game)`, async ({ page }) => {
    late ??= buildLateGame({ ticks: 2200 });
    await page.setViewportSize(vp);
    await freshStart(page, late.envelope);
    await loadSlot1(page);
    const failures = await allStates(page, 'late game');
    // The table fits all nine segments without scrolling at 1280x720 and up (spec §2).
    const table = await page.locator('.mk-table-body .dt-scroll').evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
    if (vp.height >= 720) expect(table.sh, 'table body should not need to scroll').toBeLessThanOrEqual(table.ch + 1);
    expect(failures, failures.join('\n')).toEqual([]);
  });
}
