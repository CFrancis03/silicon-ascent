import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1, measureOverflow, MENU_TABS, SCREENS, setTheme, startSeededGame, THEMES, VIEWPORTS } from './helpers';
import { buildLateGame } from './lateGame';

async function overflowFailures(page: Page, where: string): Promise<string[]> {
  const o = await measureOverflow(page);
  const out: string[] = [];
  if (o.scrollWidth > o.innerWidth || o.scrollHeight > o.innerHeight) {
    out.push(`${where}: page ${String(o.scrollWidth)}x${String(o.scrollHeight)} > ${String(o.innerWidth)}x${String(o.innerHeight)} ${o.culprits.join(' | ')}`);
  }
  if (o.mainScrollWidth > o.mainClientWidth) {
    out.push(`${where}: main scrolls sideways ${String(o.mainScrollWidth)} > ${String(o.mainClientWidth)} ${o.culprits.join(' | ')}`);
  }
  return out;
}

// M9: the page itself never scrolls. Every screen, at every supported size, in every era theme, fits the viewport
// (screens scroll inside their own panels).
for (const vp of VIEWPORTS) {
  test(`no page overflow at ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await freshStart(page);
    const failures: string[] = [];
    const check = async (where: string) => {
      failures.push(...(await overflowFailures(page, where)));
    };

    for (const theme of THEMES) {
      await setTheme(page, theme);
      for (const tab of MENU_TABS) {
        await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: tab, exact: true }).click();
        await check(`start/${tab} theme ${String(theme)}`);
      }
    }

    await startSeededGame(page);
    for (const theme of THEMES) {
      await setTheme(page, theme);
      for (const screen of SCREENS) {
        await gotoScreen(page, screen);
        await check(`${screen} theme ${String(theme)}`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
}

// Same check on a late-game company (era 5, 400 staff, ~150 products): dense screens are where layouts break.
// Built once per worker by a strategy bot playing the sim headlessly, then loaded through save slot 1.
let late: ReturnType<typeof buildLateGame> | null = null;
for (const vp of VIEWPORTS) {
  test(`no page overflow in a late game at ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    late ??= buildLateGame({ ticks: 2200 });
    await page.setViewportSize(vp);
    await freshStart(page, late.envelope);
    await loadSlot1(page);
    await expect(page.locator('.top-bar')).toContainText(`Era ${String(late.era)}`);
    const failures: string[] = [];
    for (const theme of THEMES) {
      await setTheme(page, theme);
      for (const screen of SCREENS) {
        await gotoScreen(page, screen);
        failures.push(...(await overflowFailures(page, `late ${screen} theme ${String(theme)}`)));
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
}

for (const vp of VIEWPORTS) {
  test(`Save / Load popup is fully on screen at ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await freshStart(page);
    await startSeededGame(page, 1);
    await page.getByText('Save / Load').click();
    const box = await page.locator('.save-pop').boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    await page.locator('.slot-row', { hasText: 'Slot 1' }).getByRole('button', { name: 'Save' }).click();
  });
}

// M22: a ranked Ironman run has the most header content (badges, autosave note); at 1280 it must stay on one row.
test('header stays on one row at 1280x720 for a ranked Ironman late game', async ({ page }) => {
  const late = buildLateGame({ ticks: 1700 });
  const env = JSON.parse(late.envelope) as { meta: unknown; data: string };
  const data = JSON.parse(env.data) as { meta: { ironman: boolean; ranked: boolean; ironmanBroken: boolean }; world: { macro: Record<string, unknown> } };
  data.meta.ironman = true;
  data.meta.ranked = true;
  data.meta.ironmanBroken = true;
  // M28 C15: a bust, so the market mood chip is in the header too (the widest header).
  Object.assign(data.world.macro, { phase: 'recession', episodeId: 'creditCrunch', valuation: 0.55, weeksLeft: 40 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await freshStart(page, JSON.stringify({ meta: env.meta, data: JSON.stringify(data) }));
  await loadSlot1(page);
  await expect(page.getByTestId('mood-chip')).toBeVisible();
  const bar = await page.locator('.top-bar').boundingBox();
  expect(bar?.height ?? 999).toBeLessThan(64);
  const save = await page.getByText('Save / Load').boundingBox();
  expect((save?.x ?? 9999) + (save?.width ?? 0)).toBeLessThanOrEqual(1280);
  // M36: raised from +9% to +12% after the header passed here (1,233 px) but failed on CI (1,273 px) for five pushes.
  // M29 E9: CI fonts render about 5% wider than ours (this test failed there three times; CI reads about 3.5% wider than local), so the header's children must still
  // fit one row when every one of them is 9% wider (CI's ~3.5% on top of a 5% margin). The mood chip keeps a direction mark below 1500 px, so it counts here.
  const need = await page.locator('.top-bar').evaluate((el) => {
    // Absolutely positioned children (the visually hidden autosave note) are not flex items and take no row space.
    const kids = [...el.children].filter((c) => (c as HTMLElement).offsetWidth > 0 && getComputedStyle(c).position !== 'absolute') as HTMLElement[];
    const cs = getComputedStyle(el);
    const gap = parseFloat(cs.columnGap) || 0;
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    return kids.reduce((t, k) => t + k.getBoundingClientRect().width * 1.12, 0) + gap * Math.max(0, kids.length - 1) + pad;
  });
  expect(need, `header needs ${String(Math.round(need))}px at +12% font width`).toBeLessThanOrEqual(1280 - 24);
  expect(await page.getByTestId('mood-chip').locator('.mood-arrow').evaluate((n) => getComputedStyle(n, '::before').content)).toContain('\u25BC');
});

// L22: at 1920x1080 the People table must start above the fold (office and candidates sit beside each other).
test('People table starts above the fold at 1920x1080 with 400 staff', async ({ page }) => {
  const late = buildLateGame({ ticks: 1700 });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Company / People');
  const grid = await page.getByRole('grid', { name: 'Staff' }).boundingBox();
  expect(grid?.y ?? 9999).toBeLessThan(1080 - 100);
});
