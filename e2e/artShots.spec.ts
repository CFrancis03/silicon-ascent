import { test } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1, startSeededGame, MENU_TABS } from './helpers';
import { buildLateGame } from './lateGame';

// Screenshot generator for the art pass; runs only with ART_SHOTS=1 (npm run test:e2e skips it).
test.skip(process.env['ART_SHOTS'] === undefined, 'screenshots only on request');
const OUT = 'reports/art-pass/shots';

test('art pass screenshots', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const mid = buildLateGame({ ticks: 600 });
  await freshStart(page, mid.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Rivals');
  await page.mouse.move(700, 400);
  await page.screenshot({ path: `${OUT}/rivals.png` });
  await gotoScreen(page, 'Company / People');
  await page.mouse.move(700, 400);
  await page.getByRole('heading', { name: /Candidates/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/people.png` });
  await page.getByRole('heading', { name: /^Staff/ }).first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.screenshot({ path: `${OUT}/people-staff.png` });
  await gotoScreen(page, 'Products');
  await page.screenshot({ path: `${OUT}/products.png` });
  await gotoScreen(page, 'Market');
  await page.screenshot({ path: `${OUT}/market.png` });
});

test('art pass empty states and founder tree', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await freshStart(page);
  await page.getByRole('button', { name: MENU_TABS[1] }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/founder-tree.png` });
  await page.getByRole('button', { name: MENU_TABS[0] }).click();
  await startSeededGame(page, 1);
  await gotoScreen(page, 'Products');
  await page.screenshot({ path: `${OUT}/empty-products.png` });
  await gotoScreen(page, 'Events');
  await page.screenshot({ path: `${OUT}/empty-events.png` });
  await gotoScreen(page, 'Tech Tree');
  await page.screenshot({ path: `${OUT}/empty-research.png` });
});
