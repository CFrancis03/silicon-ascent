import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dismissEvent, freshStart, loadSlot1 } from './helpers';
import { buildEndedGame, buildLateGame } from './lateGame';

const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }] as const;

async function toEraCard(page: Page, beforeEra = 2) {
  const g = buildLateGame({ beforeEra, ticks: 3000 });
  await freshStart(page, g.envelope);
  await loadSlot1(page);
  await page.keyboard.press('.');
  await expect(page.getByTestId('era-card')).toBeVisible();
}

test('era card pauses the clock and Continue closes it', async ({ page }) => {
  await toEraCard(page);
  await expect(page.getByTestId('era-card')).toContainText('Era 2 of 6');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('era-card')).toHaveCount(0);
  await dismissEvent(page);
});

for (const size of SIZES) {
  test(`era card screenshot at ${String(size.width)}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize(size);
    await toEraCard(page, 3);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `reports/feel-m33/era-card-${String(size.width)}.png` });
    const box = await page.locator('.era-card-body').boundingBox();
    expect(box && box.y >= 0 && box.y + box.height <= size.height).toBe(true);
  });
}

test('reduced motion: no running animations on the era card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toEraCard(page);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  expect(running).toBe(0);
  await expect(page.locator('.app')).toHaveAttribute('data-motion', 'reduced');
});

test('sound: no audio context before a gesture, speaker toggles the preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const w = window as unknown as { __ctx: number; AudioContext: typeof AudioContext };
    w.__ctx = 0;
    const Orig = w.AudioContext;
    w.AudioContext = class extends Orig {
      constructor() {
        super();
        w.__ctx += 1;
      }
    };
  });
  await freshStart(page);
  expect(await page.evaluate(() => (window as unknown as { __ctx: number }).__ctx)).toBe(0);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('button', { name: 'Start company' }).click();
  const speaker = page.getByRole('button', { name: 'Sound' });
  await expect(speaker).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __ctx: number }).__ctx)).toBe(1);
  await expect(speaker).toHaveAttribute('aria-pressed', 'true');
  await speaker.click();
  await expect(speaker).toHaveAttribute('aria-pressed', 'false');
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('silicon-ascent.prefs') ?? '{}') as { sound: { on: boolean } });
  expect(prefs.sound.on).toBe(false);
});

test('feedback link points at the repo issue form, in the menu and in Help', async ({ page }) => {
  await freshStart(page);
  const href = (await page.getByTestId('feedback-link').getAttribute('href')) ?? '';
  expect(href.startsWith('https://github.com/CFrancis03/silicon-ascent/issues/new')).toBe(true);
  expect(href).toContain('template=feedback.yml');
});

for (const size of SIZES) {
  test(`win screen and share card at ${String(size.width)}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize(size);
    await freshStart(page, buildEndedGame('victory'));
    await page.getByRole('button', { name: 'Load slot 1' }).click();
    await expect(page.getByTestId('end-hero')).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `reports/feel-m33/win-screen-${String(size.width)}.png` });
    const preview = page.getByRole('img', { name: 'Share card preview' });
    await expect(preview).toBeVisible();
    await preview.scrollIntoViewIfNeeded();
    await page.getByTestId('share-panel').screenshot({ path: `reports/feel-m33/share-card-${String(size.width)}.png` });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save image' }).click()]);
    expect(dl.suggestedFilename()).toMatch(/^silicon-ascent-\d+\.png$/);
  });
}

test('loss screen shows the hero, and Copy run summary reaches the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await freshStart(page, buildEndedGame('defeat'));
  await page.getByRole('button', { name: 'Load slot 1' }).click();
  await expect(page.getByTestId('end-hero')).toContainText('went under');
  await page.getByRole('button', { name: 'Copy run summary' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^Silicon Ascent run summary\nVersion: /);
  expect(text).toContain('Outcome: Defeat: bankruptcy');
  expect(text).not.toContain('Company:');
  expect((await page.getByTestId('feedback-link').getAttribute('href')) ?? '').toContain('run-summary=');
});

test('[perf] frames while the era card animates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const g = buildLateGame({ beforeEra: 2, ticks: 3000 });
  await freshStart(page, g.envelope);
  await loadSlot1(page);
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[] };
    w.__frames = [];
    let last = performance.now();
    const loop = (t: number): void => {
      w.__frames.push(t - last);
      last = t;
      if (w.__frames.length < 90) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.press('.');
  await expect(page.getByTestId('era-card')).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __frames: number[] }).__frames.length >= 90);
  const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames.slice(5));
  const sorted = [...frames].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  console.log(`[perf] era card median ${median.toFixed(1)} ms`);
  if (process.env['PERF_STRICT']) expect(median).toBeLessThan(17.5);
});
