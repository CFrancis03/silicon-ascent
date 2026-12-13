import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SEED, freshStart, gotoScreen, loadSlot1 } from './helpers';
import { buildLateGame } from './lateGame';

// M25 play-test polish: F19 (tutorial card vs the live quote). SHOT=<prefix> also saves screenshots to reports/m25-polish/.
const sizes = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
];

async function toDesignStep(page: Page): Promise<void> {
  await freshStart(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'New game with tutorial' }).click();
  await page.getByRole('button', { name: 'Start with tutorial' }).click();
  const card = page.getByRole('region', { name: 'Tutorial' });
  for (let i = 0; i < 12; i++) {
    if (await page.getByText('Design a product', { exact: true }).isVisible()) break;
    const next = card.getByRole('button', { name: 'Next' });
    if ((await next.count()) > 0) await next.click();
    else await card.getByRole('button', { name: 'Skip step' }).click();
    await page.waitForTimeout(100);
  }
  await gotoScreen(page, 'Products');
  await page.getByRole('button', { name: 'New product' }).click();
  await page.waitForTimeout(700);
}

for (const vp of sizes) {
  test(`F19: the design-step card leaves Launch quality and Unit cost visible at ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await toDesignStep(page);
    const shot = process.env['SHOT'];
    if (shot) {
      await page.screenshot({ path: `reports/m25-polish/${shot}-f19-${String(vp.width)}-dark.jpg`, type: 'jpeg', quality: 35 });
      await page.getByRole('switch', { name: 'Dark mode' }).click();
      await page.screenshot({ path: `reports/m25-polish/${shot}-f19-${String(vp.width)}-light.jpg`, type: 'jpeg', quality: 35 });
    }
    const card = page.getByRole('region', { name: 'Tutorial' });
    await expect(card).toContainText('Design a product');
    const a = await card.boundingBox();
    for (const label of ['Launch quality', 'Unit cost']) {
      const b = await page.getByTestId('quote').getByText(label, { exact: true }).locator('..').boundingBox();
      expect(a && b).toBeTruthy();
      if (a && b) {
        const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
        expect(ox > 0 && oy > 0, `card ${JSON.stringify(a)} covers ${label} ${JSON.stringify(b)}`).toBe(false);
      }
    }
  });
}

// Screenshots for F22 (Products) and F24 (Market), late-game save. Only with SHOT=<prefix>.
test('F22/F24 screenshots', async ({ page }) => {
  test.skip(!process.env['SHOT'], 'screenshots only');
  const shot = process.env['SHOT'] ?? '';
  await page.setViewportSize({ width: 1440, height: 900 });
  const late = buildLateGame({ ticks: 1700 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Products');
  await page.locator('.row-link').first().click();
  await page.getByText('Unit margin', { exact: true }).first().hover();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `reports/m25-polish/${shot}-f22-dark.jpg`, type: 'jpeg', quality: 35 });
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `reports/m25-polish/${shot}-f22-light.jpg`, type: 'jpeg', quality: 35 });
  await gotoScreen(page, 'Market');
  await page.waitForTimeout(500);
  await page.locator('[data-tour="market-why"]').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.screenshot({ path: `reports/m25-polish/${shot}-f24-light.jpg`, type: 'jpeg', quality: 35 });
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `reports/m25-polish/${shot}-f24-dark.jpg`, type: 'jpeg', quality: 35 });
});
