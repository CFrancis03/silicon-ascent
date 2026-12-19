import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dismissEvent, freshStart, gotoScreen, loadSlot1, measureOverflow, startSeededGame } from './helpers';
import { buildBankruptGame } from './lateGame';

// M31: the advisor ("Fix next"), the garage goals, and the bankruptcy post-mortem.
const SHOTS = 'reports/first-hour-m31';

const panel = (page: Page) => page.getByRole('region', { name: 'Needs you now' });

/** Steps weeks until the advisor shows (a first product is due after 26 weeks). */
async function untilAdvice(page: Page): Promise<void> {
  for (let i = 0; i < 60 && (await page.getByTestId('advice-no-product').count()) === 0; i++) {
    await dismissEvent(page);
    await page.keyboard.press('.');
  }
  await dismissEvent(page);
}

test('a fresh Normal garage run shows the advisor once nothing is on sale, with no duplicate alert', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 2);
  await untilAdvice(page);
  await expect(panel(page)).toBeVisible();
  const item = panel(page).getByTestId('advice-no-product');
  await expect(item).toContainText(/No product/);
  expect(await panel(page).locator('.adv-item').count()).toBeLessThanOrEqual(3);
  await expect(page.getByRole('button', { name: '1 to fix' })).toBeVisible();
});

test('Go opens the right screen with the fix prefilled and applies nothing', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 2);
  await untilAdvice(page);
  const cash = await page.getByLabel('Cash and runway').textContent();
  await panel(page).getByTestId('advice-no-product').getByRole('button', { name: /^Go/ }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Products', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('region', { name: 'New product designer' })).toBeVisible();
  // Nothing was started: the product list is still empty and cash did not move.
  await expect(page.getByRole('region', { name: 'Product list' })).not.toContainText('In development');
  expect(await page.getByLabel('Cash and runway').textContent()).toBe(cash);
});

test('Show advisor off hides the panel and the chip', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 2);
  await untilAdvice(page);
  await page.getByRole('button', { name: 'Help and shortcuts' }).click();
  await page.getByRole('tab', { name: /Tutorial/ }).click();
  await page.getByRole('checkbox', { name: 'Show advisor' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('advice-no-product')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /to fix/ })).toHaveCount(0);
});

test('the garage checklist ticks when you hire an engineer', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 1);
  const goals = page.getByRole('region', { name: 'Garage goals' });
  await expect(goals).toBeVisible();
  await expect(goals.getByTestId('goal-hire')).toHaveAttribute('data-done', 'false');
  await goals.getByTestId('goal-hire').getByRole('button', { name: /^Go/ }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Company / People', exact: true })).toHaveAttribute('aria-current', 'page');
  const row = page.locator('.candidates-panel tbody tr', { hasText: /engineer/i }).first();
  await row.getByRole('button', { name: /Hire/ }).first().click();
  // A confirm step may follow.
  const confirm = page.getByRole('button', { name: /^(Confirm|Yes)/ });
  if (await confirm.count()) await confirm.first().click();
  await gotoScreen(page, 'Dashboard');
  await expect(page.getByRole('region', { name: 'Garage goals' }).getByTestId('goal-hire')).toHaveAttribute('data-done', 'true');
});

test('a bankrupt save shows the post-mortem with its causes', async ({ page }) => {
  const lost = buildBankruptGame();
  await freshStart(page, lost.envelope);
  await loadSlot1(page);
  const pm = page.getByTestId('post-mortem');
  await expect(pm).toBeVisible();
  await expect(pm).toContainText(/Cash ran out/);
  const rows = pm.locator('.pm-item');
  expect(await rows.count()).toBeGreaterThanOrEqual(1);
  expect(await rows.count()).toBeLessThanOrEqual(3);
  await expect(rows.first()).toContainText(/from |before /);
  await expect(rows.first()).toContainText('Next run');
});

test('the post-mortem opens at the top and Finance and Products can be browsed read-only (M38 #9)', async ({ page }) => {
  const lost = buildBankruptGame();
  await freshStart(page, lost.envelope);
  await loadSlot1(page);
  const pm = page.getByTestId('post-mortem');
  await expect(pm).toBeVisible();
  expect(await page.locator('#main').evaluate((m) => m.scrollTop)).toBe(0);
  await gotoScreen(page, 'Finance');
  await expect(page.getByTestId('end-review-bar')).toBeVisible();
  await expect(pm).toHaveCount(0);
  await gotoScreen(page, 'Products');
  await expect(page.getByTestId('end-review-bar')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the post-mortem' }).click();
  await expect(pm).toBeVisible();
  expect(await page.locator('#main').evaluate((m) => m.scrollTop)).toBe(0);
  // Screens that cannot be browsed show the end screen again.
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Tech Tree', exact: true }).click();
  await expect(pm).toBeVisible();
});

test.describe('screenshots', () => {
  test.skip(process.env['M31_SHOTS'] === undefined, 'set M31_SHOTS=1 to write reports/first-hour-m31');
  for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    test(`advisor, goals and post-mortem at ${String(size.width)}`, async ({ page }) => {
      mkdirSync(SHOTS, { recursive: true });
      await page.setViewportSize(size);
      await freshStart(page);
      await startSeededGame(page, 2);
      await untilAdvice(page);
      await page.screenshot({ path: `${SHOTS}/dashboard-${String(size.width)}.png` });
      await panel(page).screenshot({ path: `${SHOTS}/advisor-${String(size.width)}.png` });
      await page.getByRole('region', { name: 'Garage goals' }).screenshot({ path: `${SHOTS}/goals-${String(size.width)}.png` });
      const o = await measureOverflow(page);
      expect(o.mainScrollWidth, o.culprits.join('\n')).toBeLessThanOrEqual(o.mainClientWidth);
    });
    test(`post-mortem at ${String(size.width)}`, async ({ page }) => {
      mkdirSync(SHOTS, { recursive: true });
      await page.setViewportSize(size);
      await freshStart(page, buildBankruptGame().envelope);
      await loadSlot1(page);
      await expect(page.getByTestId('post-mortem')).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/postmortem-${String(size.width)}.png` });
      await page.getByTestId('post-mortem').screenshot({ path: `${SHOTS}/postmortem-panel-${String(size.width)}.png` });
    });
  }
});
