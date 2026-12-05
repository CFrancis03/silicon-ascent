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
