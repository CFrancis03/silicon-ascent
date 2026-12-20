// M37 hooks (docs/specs/hooks-m37.md §9 case 11): the next goal bar, the year-end card, personal bests. Also writes
// the screenshots for the layout check to reports/hooks-m37/shots/ (1280 and 1920 wide, deviceScaleFactor 1).
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { gameData } from '../src/data';
import { BALANCE, DIFFICULTY } from '../src/data/balance';
import { applyAction, applyRunToProfile, beginRun, createGame, endRun, makeContext, newProfile, serialize, step } from '../src/sim';
import type { GameState } from '../src/sim';
import { dismissEvent, freshStart, gotoScreen, loadSlot1, startSeededGame } from './helpers';
import { buildLateGame } from './lateGame';

const SHOTS = new URL('../reports/hooks-m37/shots/', import.meta.url).pathname;
const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }] as const;

function envelope(s: GameState, slot = 1): string {
  const meta = { slot, savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  return JSON.stringify({ meta, data: serialize(s) });
}

/** A garage game played (no actions) to the week before the first year end. */
function weekBeforeYearEnd(): string {
  let s = createGame({ seed: 20261205, difficulty: 'normal' });
  const ctx = makeContext(s);
  while (s.tick < 51) s = step(s, [], ctx);
  return envelope(s);
}

/** A bound, finished run and its profile after the credit, with an older record to compare against. */
function endedWithBests(): { save: string; profile: string; score: number } {
  const p0 = newProfile('e2e-bests');
  const begun = beginRun(p0, 'normal', false, BALANCE);
  const created = createGame({ seed: 3, difficulty: 'normal', runId: begun.runId, profileId: p0.id });
  const tick = created.tick + 300;
  const ended = endRun(
    { ...created, tick, victory: { ...created.victory, stats: { ...created.victory.stats, peakValuation: 4.2e6 } } },
    { kind: 'defeat', reason: 'bankruptcy', tick },
    { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal },
  );
  const score = ended.victory.score?.total ?? 0;
  const withRecord = { ...begun.profile, lp: 11, bests: { 'normal:garage-1978': { score: { value: score + 1234, runId: 0 }, fastestWin: null, peakValue: { value: 1.5e6, runId: 0 } } } };
  const credited = applyRunToProfile(withRecord, ended, gameData);
  return { save: envelope(ended), profile: JSON.stringify(credited), score };
}

/** M39 A: a bound run sold in week 0 (the playtest exploit), credited to a profile with an older record. */
function soldAtWeekZero(): { save: string; profile: string } {
  const p0 = newProfile('e2e-sale');
  const begun = beginRun(p0, 'normal', false, BALANCE);
  const created = createGame({ seed: 7, difficulty: 'normal', runId: begun.runId, profileId: p0.id });
  const asked = applyAction(created, { type: 'solicitBuyout' }, makeContext(created)).state;
  const sold = applyAction(asked, { type: 'acceptBuyout' }, makeContext(asked)).state;
  const withRecord = { ...begun.profile, bests: { 'normal:garage-1978': { score: { value: 900, runId: 0 }, fastestWin: null, peakValue: { value: 1.5e6, runId: 0 } } } };
  return { save: envelope(sold), profile: JSON.stringify(applyRunToProfile(withRecord, sold, gameData)) };
}

async function shot(page: Page, name: string, size: { width: number; height: number }): Promise<void> {
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}${name}-${String(size.width)}.png` });
}

test.describe('next goal bar', () => {
  test('is visible under the top bar on one line and updates when a goal is done', async ({ page }) => {
    await freshStart(page);
    await startSeededGame(page, 1);
    const bar = page.getByTestId('goal-bar');
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute('data-goal', 'garage:hire');
    await expect(page.getByTestId('goal-bar-label')).toHaveText('Hire your first engineer');
    await expect(page.getByTestId('goal-bar-eta')).toHaveText('—');
    // Below the top bar, not inside it, and one line high.
    const top = await page.locator('.top-bar').boundingBox();
    const box = await bar.boundingBox();
    expect(box && top ? box.y : 0).toBeGreaterThanOrEqual((top?.y ?? 0) + (top?.height ?? 0) - 1);
    expect(box?.height ?? 99).toBeLessThanOrEqual(32);
    // Go opens the People screen; hiring an engineer moves the bar to the next garage goal.
    await bar.getByRole('button', { name: /^Go/ }).click();
    await expect(page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Company / People', exact: true })).toHaveAttribute('aria-current', 'page');
    const row = page.locator('.candidates-panel tbody tr', { hasText: /engineer/i }).first();
    await row.getByRole('button', { name: /Hire/ }).first().click();
    const confirm = page.getByRole('button', { name: /^(Confirm|Yes)/ });
    if (await confirm.count()) await confirm.first().click();
    await expect(bar).toHaveAttribute('data-goal', 'garage:research');
    await expect(page.getByTestId('goal-bar-label')).toHaveText('Finish one technology');
  });

  test('a late game shows a path goal whose pace is judged after a few weeks', async ({ page }) => {
    const late = buildLateGame({ ticks: 1500 });
    await freshStart(page, late.envelope);
    await loadSlot1(page);
    const bar = page.getByTestId('goal-bar');
    await expect(bar).toBeVisible();
    await expect(bar).not.toHaveAttribute('data-goal', /^garage:/);
    for (let i = 0; i < 5; i++) {
      await dismissEvent(page);
      await page.keyboard.press('.');
    }
    await dismissEvent(page);
    // A claimable milestone takes the bar (with its Claim button); otherwise the goal's pace is judged.
    if ((await bar.getAttribute('data-goal'))?.startsWith('claim:')) {
      await expect(bar.getByRole('button', { name: /^Claim era/ })).toBeVisible();
      return;
    }
    await expect(page.getByTestId('goal-bar-eta')).not.toHaveText('—');
    const words = (await page.getByTestId('goal-bar-label').innerText()).trim().split(/\s+/).length;
    expect(words).toBeLessThanOrEqual(10);
  });

  for (const size of SIZES) {
    test(`goal bar screenshot at ${String(size.width)}`, async ({ page }) => {
      await page.setViewportSize(size);
      const late = buildLateGame({ ticks: 1500 });
      await freshStart(page, late.envelope);
      await loadSlot1(page);
      for (let i = 0; i < 5; i++) {
        await dismissEvent(page);
        await page.keyboard.press('.');
      }
      await dismissEvent(page);
      await expect(page.getByTestId('goal-bar')).toBeVisible();
      // The bar stays one line and inside the viewport.
      const box = await page.getByTestId('goal-bar').boundingBox();
      expect(box?.height ?? 99).toBeLessThanOrEqual(32);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(size.width);
      await shot(page, 'goal-bar', size);
    });
  }
});

test.describe('year-end card', () => {
  test('appears at a year end, pauses, and Continue resumes the speed', async ({ page }) => {
    await freshStart(page, weekBeforeYearEnd(), { yearCard: 'yearly' });
    await loadSlot1(page);
    await expect(page.getByTestId('year-card')).toHaveCount(0);
    await page.getByRole('group', { name: 'Game speed' }).getByRole('button', { name: '1x' }).click();
    const card = page.getByTestId('year-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Year 1');
    await expect(card).toContainText('Graded from your second full year');
    await expect(page.getByRole('button', { name: '1x' })).not.toHaveAttribute('aria-pressed', 'true');
    await expect(card.getByRole('button', { name: 'Continue' })).toBeFocused();
    await card.getByRole('button', { name: 'Continue' }).click();
    await expect(card).toHaveCount(0);
    await expect(page.getByRole('button', { name: '1x' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('group', { name: 'Game speed' }).getByRole('button', { name: 'Pause' }).click().catch(() => undefined);
  });

  test('a graded year 10 card from a played game, re-opened from Finance', async ({ page }) => {
    const g = buildLateGame({ ticks: 519 });
    await freshStart(page, g.envelope, { yearCard: 'yearly' });
    await loadSlot1(page);
    await page.keyboard.press('.');
    const card = page.getByTestId('year-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Year 10');
    await expect(card.getByTestId('year-card-grade')).toHaveText(/^[ABCDF]$/);
    await expect(card.getByTestId('year-row-revenue')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(card).toHaveCount(0);
    await dismissEvent(page);
    await gotoScreen(page, 'Finance');
    await page.getByTestId('finance-last-year').click();
    await expect(page.getByTestId('year-card')).toContainText('Year 10');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('year-card')).toHaveCount(0);
  });

  for (const size of SIZES) {
    test(`year card screenshot at ${String(size.width)}`, async ({ page }) => {
      await page.setViewportSize(size);
      const g = buildLateGame({ ticks: 519 });
      await freshStart(page, g.envelope, { yearCard: 'yearly' });
      await loadSlot1(page);
      await page.keyboard.press('.');
      const card = page.getByTestId('year-card');
      await expect(card).toBeVisible();
      const body = await card.locator('.year-card-body').boundingBox();
      expect((body?.y ?? 0) + (body?.height ?? 0)).toBeLessThanOrEqual(size.height + 1);
      await shot(page, 'year-card', size);
    });
  }
});

test.describe('personal bests', () => {
  test('show on the start screen and compare on the end screen', async ({ page }) => {
    const fx = endedWithBests();
    await freshStart(page, fx.save, { profile: fx.profile });
    await page.getByRole('button', { name: 'New game', exact: true }).click();
    const start = page.getByTestId('start-bests');
    await expect(start).toContainText('Normal: Best');
    await expect(start).toContainText(`Best ${(fx.score + 1234).toLocaleString('en-US')}`);
    await expect(start).toContainText('Peak $4.2M');
    await expect(page.getByTestId('next-perk')).toContainText('Next perk:');
    await page.getByRole('radio', { name: /hard/i }).check();
    await expect(start).toContainText('Hard: no finished run');

    await loadSlot1(page);
    const end = page.getByTestId('end-bests');
    await expect(end).toBeVisible();
    await expect(end).toContainText('Score: 1,234 short of your best');
    await expect(end).toContainText('Peak value: Beat your best by $2.7M');
    await expect(end).not.toContainText('Fastest win');
    await expect(page.getByTestId('end-bests-panel').getByTestId('next-perk')).toBeVisible();
  });

  test('M39 A: a week-0 sale explains its exit points and is not counted for bests', async ({ page }) => {
    const fx = soldAtWeekZero();
    await freshStart(page, fx.save, { profile: fx.profile });
    await loadSlot1(page);
    await expect(page.getByTestId('exit-points')).toContainText(/^Exit points: \d+ of 1,000\. You grew the company 1\.\dx in real terms \(1,000x for full points\)\.$/);
    await expect(page.getByTestId('bests-too-short')).toHaveText('Not counted for bests (under 2 years played).');
    await expect(page.getByTestId('end-bests')).toHaveCount(0);
    await expect(page.getByTestId('end-bests-panel')).toContainText('LP gained: +0');
  });

  for (const size of SIZES) {
    test(`bests on the start screen screenshot at ${String(size.width)}`, async ({ page }) => {
      await page.setViewportSize(size);
      const fx = endedWithBests();
      await freshStart(page, fx.save, { profile: fx.profile });
      await page.getByRole('button', { name: 'New game', exact: true }).click();
      const start = page.getByTestId('start-bests');
      await expect(start).toBeVisible();
      await start.scrollIntoViewIfNeeded();
      await shot(page, 'start-bests', size);
    });
  }
});
