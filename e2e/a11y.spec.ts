import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { freshStart, gotoScreen, MENU_TABS, SCREENS, setTheme, startSeededGame } from './helpers';

interface Stop {
  tag: string;
  desc: string;
  name: string;
  focusVisible: boolean;
  id: string;
}

/** Describes the focused element: accessible name (approximation of the accname algorithm) and whether the focus style is visible. */
async function probe(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body || el === document.documentElement) return null;
    const text = (n: Element | null): string => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const byId = (ids: string | null): string => (ids ?? '').split(/\s+/).map((i) => text(document.getElementById(i))).join(' ').trim();
    let name = el.getAttribute('aria-label')?.trim() || byId(el.getAttribute('aria-labelledby'));
    if (!name && (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) {
      name = [...(el.labels ?? [])].map((l) => text(l)).join(' ').trim();
      if (!name && el instanceof HTMLInputElement && (el.type === 'button' || el.type === 'submit')) name = el.value;
    }
    if (!name) name = text(el) || el.getAttribute('title')?.trim() || (el.querySelector('img[alt]')?.getAttribute('alt') ?? '') || (el.querySelector('svg title') ? text(el.querySelector('svg title')) : '');
    const cs = getComputedStyle(el);
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && cs.outlineColor !== 'rgba(0, 0, 0, 0)';
    const shadow = cs.boxShadow !== 'none' && /\d/.test(cs.boxShadow) && !/^rgba\(0, 0, 0, 0\)/.test(cs.boxShadow);
    const cls = typeof el.className === 'string' ? el.className.split(' ')[0] : '';
    return { tag: el.tagName.toLowerCase(), desc: `${el.tagName.toLowerCase()}.${cls ?? ''}[${el.getAttribute('role') ?? ''}]`, name, focusVisible: outline || shadow, id: el.id };
  });
}

/** Tabs through the page (bounded), returning every problem found. */
async function tabAudit(page: Page, where: string, max = 140): Promise<string[]> {
  const problems: string[] = [];
  // A key press puts the page in keyboard modality, so :focus-visible applies to the programmatic first focus.
  await page.keyboard.press('Shift');
  // Start at the first tab stop in the document, then walk forward with Tab.
  await page.evaluate(() => {
    const first = [...document.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]')].find((e) => e.tabIndex >= 0);
    first?.focus();
  });
  const seen = new Set<string>();
  let stops = 0;
  for (let i = 0; i < max; i++) {
    if (i > 0) await page.keyboard.press('Tab');
    const s = await probe(page);
    if (!s) break;
    stops += 1;
    if (!s.name) problems.push(`${where}: no accessible name on ${s.desc}`);
    if (!s.focusVisible) problems.push(`${where}: no visible focus style on ${s.desc} "${s.name.slice(0, 30)}"`);
    const key = `${s.desc}|${s.name}|${s.id}`;
    if (seen.has(key) && i > 3 && seen.size > 3) {
      // Wrapped around to something already visited.
      if (seen.size === i) break;
    }
    seen.add(key);
  }
  // Guards against a vacuous pass: every screen has several tab stops (nav, speed controls, content).
  if (stops < 8) problems.push(`${where}: only ${String(stops)} tab stops reached`);
  return problems;
}

test('every focusable element on the start screen has a name and a visible focus style', async ({ page }) => {
  await freshStart(page);
  const problems: string[] = [];
  for (const tab of MENU_TABS) {
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: tab, exact: true }).click();
    problems.push(...(await tabAudit(page, `start/${tab}`)));
  }
  expect(problems).toEqual([]);
});

for (const mode of ['dark', 'light'] as const) {
  test(`keyboard audit of every in-game screen (${mode})`, async ({ page }) => {
    test.setTimeout(240_000);
    await freshStart(page);
    await page.evaluate((m) => localStorage.setItem('silicon-ascent.mode', JSON.stringify({ mode: m })), mode);
    await page.reload();
    await startSeededGame(page);
    const problems: string[] = [];
    const themes = mode === 'dark' ? [1, 4] : [2, 6];
    for (const t of themes) {
      await setTheme(page, t);
      for (const screen of SCREENS) {
        await gotoScreen(page, screen);
        problems.push(...(await tabAudit(page, `${mode}/era${String(t)}/${screen}`, 90)));
      }
    }
    expect(problems).toEqual([]);
  });
}

test('help dialog traps focus, closes on Escape and returns focus', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 2);
  const nav = page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Finance', exact: true });
  await nav.focus();
  await page.keyboard.press('?');
  const dialog = page.getByRole('dialog', { name: 'Help' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(nav).toBeFocused();
});

test("What's new: dot on the Help button until the list is opened", async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 2);
  const help = page.getByRole('button', { name: 'Help and shortcuts' });
  await expect(help.locator('.news-dot')).toHaveCount(1);
  await help.click();
  await page.getByRole('tab', { name: "What's new" }).click();
  await expect(page.getByTestId('whats-new')).toContainText('Weekly challenge');
  await page.keyboard.press('Escape');
  await expect(help.locator('.news-dot')).toHaveCount(0);
  await expect(help).toBeFocused();
});
