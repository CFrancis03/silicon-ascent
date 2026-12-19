import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dismissEvent, freshStart, gotoScreen, loadSlot1, startSeededGame } from './helpers';
import { buildLateGame } from './lateGame';

/**
 * Tooltip hosts that are fully on screen and not covered, picked nearest each viewport edge
 * (leftmost, rightmost, topmost, bottommost). Returns their indexes among `.tooltip-host`.
 */
async function edgeHosts(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const hosts = Array.from(document.querySelectorAll<HTMLElement>('.tooltip-host'));
    const usable = hosts
      .map((el, i) => ({ el, i, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => {
        if (r.width < 4 || r.height < 4 || r.left < 0 || r.top < 0 || r.right > w || r.bottom > h) return false;
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit !== null && el.contains(hit);
      });
    const pick = new Set<number>();
    const by = (f: (r: DOMRect) => number) => {
      const best = usable.slice().sort((a, b) => f(a.r) - f(b.r))[0];
      if (best) pick.add(best.i);
    };
    by((r) => r.left);
    by((r) => -r.right);
    by((r) => r.top);
    by((r) => -r.bottom);
    return [...pick];
  });
}

async function checkTooltipsInside(page: Page, where: string, failures: string[]): Promise<number> {
  const picks = await edgeHosts(page);
  for (const i of picks) {
    const host = page.locator('.tooltip-host').nth(i);
    const box = await host.boundingBox();
    if (!box) continue;
    // Enter from outside: a click on a nav button leaves the pointer on it, and clicking no longer keeps its tooltip open.
    await page.mouse.move(1, 1);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const bubble = page.getByRole('tooltip');
    await expect(bubble).toBeVisible();
    const r = await bubble.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, w: window.innerWidth, h: window.innerHeight };
    });
    if (r.left < 0 || r.top < 0 || r.right > r.w || r.bottom > r.h) {
      failures.push(`${where} host #${String(i)}: bubble ${JSON.stringify(r)}`);
    }
    // Move away and let the bubble close before the next one.
    await page.mouse.move(1, 1);
    await expect(bubble).toHaveCount(0);
  }
  return picks.length;
}

let late: ReturnType<typeof buildLateGame> | null = null;
const CASES = [
  { width: 1280, height: 720, game: 'early' },
  { width: 1280, height: 720, game: 'late' },
  { width: 1920, height: 1080, game: 'late' },
] as const;

for (const c of CASES) {
  test(`tooltips near the viewport edges stay inside it at ${String(c.width)}x${String(c.height)} (${c.game} game)`, async ({ page }) => {
    await page.setViewportSize({ width: c.width, height: c.height });
    const failures: string[] = [];
    let checked = 0;
    if (c.game === 'early') {
      await freshStart(page);
      checked += await checkTooltipsInside(page, 'start', failures);
      await startSeededGame(page);
    } else {
      late ??= buildLateGame({ ticks: 2200 });
      await freshStart(page, late.envelope);
      await loadSlot1(page);
    }
    for (const screen of ['Dashboard', 'Finance', 'Market', 'Rivals', 'Company / People', 'Products']) {
      await gotoScreen(page, screen);
      await dismissEvent(page);
      checked += await checkTooltipsInside(page, screen, failures);
      // Scroll the screen to its end so hosts near the bottom edge get sampled too.
      await page.locator('#main').evaluate((el) => el.scrollTo(0, el.scrollHeight));
      checked += await checkTooltipsInside(page, `${screen} (scrolled)`, failures);
    }
    expect(checked).toBeGreaterThan(20);
    expect(failures, failures.join('\n')).toEqual([]);
  });
}
