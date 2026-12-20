import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

/** In-game screens, by their nav button's accessible name (see SCREENS in src/ui/store.ts). */
export const SCREENS = ['Dashboard', 'Company / People', 'Products', 'Tech Tree', 'Market', 'Rivals', 'Finance', 'Events'] as const;
/** Start-screen menu tabs. */
export const MENU_TABS = ['New game', 'Founder tree', 'Achievements', 'Legacy', 'Leaderboard'] as const;
/** Era theme overrides 1..6 (the "Visual theme" select). */
export const THEMES = [1, 2, 3, 4, 5, 6] as const;

export const SEED = '20261205';
const ERA_CLASS = ['garage', 'pc', 'web', 'mobile', 'cloud', 'ai'];

/**
 * Fresh profile and settings: dark mode, no saved theme, no tutorial. `save1` pre-fills save slot 1, `profile` the
 * meta profile. M37: the year-end card is off unless `yearCard` asks for it (older specs play past year ends at speed);
 * dismissEvent closes it too.
 */
export async function freshStart(page: Page, save1?: string, opts: { yearCard?: 'yearly' | 'every5' | 'off'; profile?: string } = {}): Promise<void> {
  await page.addInitScript(
    ({ save, yearCard, profile }) => {
      if (sessionStorage.getItem('e2e-init') === null) {
        localStorage.clear();
        localStorage.setItem('silicon-ascent.mode', JSON.stringify({ mode: 'dark' }));
        // M32: existing specs target the full screens; Simple has its own specs.
        localStorage.setItem('silicon-ascent.prefs', JSON.stringify({ view: 'detailed', yearCard }));
        if (save !== null) localStorage.setItem('silicon-ascent.save.1', save);
        if (profile !== null) localStorage.setItem('silicon-ascent:profile', profile);
        sessionStorage.setItem('e2e-init', '1');
      }
    },
    { save: save1 ?? null, yearCard: opts.yearCard ?? 'off', profile: opts.profile ?? null },
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Silicon Ascent' })).toBeVisible();
}

/** Loads save slot 1 from the start screen. */
export async function loadSlot1(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Load slot 1' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
  await dismissEvent(page);
}

/** Starts a seeded Normal game from the start screen and steps a few weeks so screens have data. */
export async function startSeededGame(page: Page, weeks = 6): Promise<void> {
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'Start company' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
  for (let i = 0; i < weeks; i++) {
    await dismissEvent(page);
    await page.keyboard.press('.');
  }
  await dismissEvent(page);
}

/** Resolves pending events/offers by picking their first available choice, so modals don't cover the screen under test. */
export async function dismissEvent(page: Page): Promise<void> {
  // An era change shows a full-screen card and pauses the clock until Continue (M33).
  const era = page.getByTestId('era-card');
  if ((await era.count()) > 0) await era.getByRole('button', { name: 'Continue' }).click().catch(() => undefined);
  // M37: the year-end card queues behind the era card and pauses the same way.
  const year = page.getByTestId('year-card');
  if ((await year.count()) > 0) await year.getByRole('button', { name: 'Continue' }).click().catch(() => undefined);
  for (let i = 0; i < 4; i++) {
    const dialog = page.getByRole('alertdialog');
    if ((await dialog.count()) === 0) return;
    const choice = dialog.locator('.offer-choice button:not([disabled])').first();
    if ((await choice.count()) === 0) return;
    await choice.click();
  }
}

/** Opens the header's "⋯" menu when a tool sits in it (the theme and dark-mode settings below 1366 px). */
async function headerTool(page: Page, role: 'combobox' | 'switch', name: string) {
  const tool = page.getByRole(role, { name });
  const inMenu = !(await tool.isVisible());
  if (inMenu) await page.locator('.more-menu > summary').first().click();
  return { tool, close: async () => (inMenu ? page.keyboard.press('Escape') : undefined) };
}

/** Toggles dark mode and closes the "⋯" menu again so it doesn't cover the page. */
export async function toggleDarkMode(page: Page): Promise<void> {
  const t = await headerTool(page, 'switch', 'Dark mode');
  await t.tool.click();
  await t.close();
}

export async function setTheme(page: Page, era: number): Promise<void> {
  const t = await headerTool(page, 'combobox', 'Visual theme');
  await t.tool.selectOption(String(era));
  await t.close();
  await expect(page.locator('.app')).toHaveClass(new RegExp(`\\bera-${ERA_CLASS[era - 1] ?? ''}\\b`));
}

export async function gotoScreen(page: Page, name: string): Promise<void> {
  const btn = page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name, exact: true });
  await btn.click();
  await expect(btn).toHaveAttribute('aria-current', 'page');
}

export interface Overflow {
  /** Largest content extent of the document and the overflow-hidden shell (html, body, #root, .app, .app-body). */
  scrollWidth: number;
  scrollHeight: number;
  innerWidth: number;
  innerHeight: number;
  /** `.main` scrolls vertically by design, but must never need a horizontal scrollbar. */
  mainScrollWidth: number;
  mainClientWidth: number;
  /** Outermost elements that stick out, to make a failure actionable. */
  culprits: string[];
}

/**
 * Page-level overflow. The shell is `overflow: hidden`, so `documentElement.scrollHeight` alone would always fit
 * (overflowing content is clipped, not scrolled, which is worse): measure the shell containers' own scroll extents too.
 */
export async function measureOverflow(page: Page): Promise<Overflow> {
  return page.evaluate(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const shell = [document.documentElement, document.body, document.getElementById('root'), document.querySelector('.app'), document.querySelector('.app-body')].filter(
      (el): el is HTMLElement => el instanceof HTMLElement,
    );
    const scrollWidth = Math.max(...shell.map((el) => el.scrollWidth));
    const scrollHeight = Math.max(...shell.map((el) => el.scrollHeight));
    const main = document.getElementById('main');
    const culprits: string[] = [];
    const mainRect = main?.getBoundingClientRect();
    const right = Math.min(w, mainRect?.right ?? w);
    const tooWide = (main?.scrollWidth ?? 0) > (main?.clientWidth ?? 0);
    if (scrollWidth > w || scrollHeight > h || tooWide) {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
        if (el.closest('.tt-viewport, .tooltip-bubble')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const inMain = main?.contains(el) ?? false;
        const out = inMain ? r.right > right + 0.5 : r.right > w + 0.5 || r.bottom > h + 0.5;
        if (!out) continue;
        const p = el.parentElement?.getBoundingClientRect();
        const parentOut = p && (inMain ? p.right > right + 0.5 : p.right > w + 0.5 || p.bottom > h + 0.5);
        if (parentOut) continue;
        culprits.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').filter(Boolean).join('.')} right=${String(Math.round(r.right))} bottom=${String(Math.round(r.bottom))}`);
        if (culprits.length >= 6) break;
      }
    }
    return { scrollWidth, scrollHeight, innerWidth: w, innerHeight: h, mainScrollWidth: main?.scrollWidth ?? 0, mainClientWidth: main?.clientWidth ?? 0, culprits };
  });
}
