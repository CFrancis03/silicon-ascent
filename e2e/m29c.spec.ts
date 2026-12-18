import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SEED, dismissEvent, freshStart, gotoScreen } from './helpers';

// M29 fix part C. SHOT=1 also saves screenshots to reports/playtest-m29/fix-c-*.png (deviceScaleFactor 1).
const SHOT = process.env['SHOT'] !== undefined;
const shot = async (page: Page, name: string): Promise<void> => {
  if (SHOT) await page.screenshot({ path: `reports/playtest-m29/fix-c-${name}.png` });
};

const card = (page: Page) => page.getByRole('region', { name: 'Tutorial' });

async function startTutorial(page: Page): Promise<void> {
  await freshStart(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'New game with tutorial' }).click();
  const choice = page.getByRole('group', { name: 'Tutorial difficulty' });
  // E11: Normal is the selected card, so the chooser opens on Normal.
  await expect(choice.getByRole('radio', { name: /Normal/ })).toBeChecked();
  await shot(page, 'tutorial-chooser-normal');
  await page.getByRole('button', { name: 'Start with tutorial' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
}

const intersects = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }): boolean =>
  Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) && Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);

for (const vp of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
]) {
  test(`E11: the coach offer never covers the left nav at ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await startTutorial(page);
    // End the tutorial card, then hire until the runway turns amber: that fires the "runway" coach tip.
    await card(page).getByRole('button', { name: 'Skip chapter' }).click();
    await gotoScreen(page, 'Company / People');
    const hire = page.locator('[data-tour="candidates"]').getByRole('button', { name: 'Hire' });
    const stack = page.locator('.coach-stack');
    for (let i = 0; i < 8 && (await stack.locator('> *').count()) === 0; i++) {
      if ((await hire.count()) === 0) break;
      await hire.first().click();
      await dismissEvent(page);
      await page.keyboard.press('.');
      await dismissEvent(page);
    }
    await expect(stack.locator('> *').first()).toBeVisible();
    await page.waitForTimeout(1300); // the corner is re-checked once a second
    const box = await stack.boundingBox();
    const nav = await page.getByRole('navigation', { name: 'Screens' }).boundingBox();
    expect(box).not.toBeNull();
    expect(nav).not.toBeNull();
    if (box && nav) expect(intersects(box, nav), `coach stack ${JSON.stringify(box)} covers the nav ${JSON.stringify(nav)}`).toBe(false);
    // Every nav button can be clicked through (nothing sits on top of it).
    for (const name of ['Dashboard', 'Products', 'Tech Tree']) {
      await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: new RegExp(name) }).click({ timeout: 3000 });
    }
    await shot(page, `coach-offer-${String(vp.width)}`);
  });
}

test('E3: the designer at tick 0 quotes real revenue and research, not $0 and 0 RP', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await freshStart(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'Start company' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
  await gotoScreen(page, 'Products');
  await page.getByRole('button', { name: /New product/ }).first().click();
  const quote = page.getByTestId('quote-revenue');
  await expect(quote).toBeVisible();
  const text = (await quote.textContent()) ?? '';
  expect(text).not.toMatch(/week 1 about \$0, about \$0 after/);
  expect(text).toMatch(/week 1 about \$[1-9]/);
  await expect(page.getByTestId('quote-team-cost')).not.toContainText('0.0 -> 0.0 RP/wk');
  await shot(page, 'designer-tick0-quote');
});
