import { expect, test } from '@playwright/test';
import { dismissEvent, freshStart, gotoScreen, startSeededGame } from './helpers';

// M24 F1/F2: the clock stops with a reason when money gets tight, and the header runway matches the Finance panel.
test('a garage run at 4x pauses with a reason before the money runs out', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 2);
  const toast = page.locator('.toast', { hasText: /^Paused: /i });
  for (let i = 0; i < 60 && (await toast.count()) === 0; i++) {
    await dismissEvent(page);
    await page.getByRole('button', { name: '4x' }).click();
    await page.waitForTimeout(1500);
  }
  await expect(toast.first()).toBeVisible();
  await expect(toast.first()).toContainText(/runway|cash is at zero/i);
  // Paused: the 4x button is not the active speed any more.
  await expect(page.getByRole('button', { name: '4x' })).not.toHaveAttribute('aria-pressed', 'true');
  const header = (await page.getByLabel('Cash and runway').textContent()) ?? '';
  const runway = /Runway\s*([\d.]+ (?:wk|yr))/.exec(header)?.[1];
  expect(runway).toBeDefined();
  await gotoScreen(page, 'Finance');
  await expect(page.getByLabel('Where your money goes')).toContainText(`${runway ?? ''} of cash`);
});
