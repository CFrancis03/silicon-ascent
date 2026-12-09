import { expect, test } from '@playwright/test';
import { SEED, freshStart, gotoScreen, loadSlot1, startSeededGame } from './helpers';
import { buildLateGame } from './lateGame';

// M21 play-test polish (reports/playtest-m19.md O5, O7, O8, O11).
test.use({ viewport: { width: 1366, height: 768 } });

test('O11: the autosave status is hidden visually below 1500 px but still in the accessibility tree', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 1);
  const note = page.getByTestId('autosave-note');
  await expect(note).toHaveAttribute('role', 'status');
  const s = await note.evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { display: cs.display, w: r.width, h: r.height };
  });
  expect(s.display).not.toBe('none');
  expect(s.w).toBeLessThanOrEqual(1);
  expect(s.h).toBeLessThanOrEqual(1);
  expect(await page.getByRole('status').filter({ hasText: /Autosave/ }).count()).toBe(1);
});

test('O8: the tech tree opens with the Hardware lane header and the era-1 row in view', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page, 1);
  await gotoScreen(page, 'Tech Tree');
  const vp = await page.locator('.tt-viewport-tree').boundingBox();
  const head = await page.getByRole('button', { name: 'Hardware', exact: true }).first().boundingBox();
  const era1 = await page.getByText('Era 1', { exact: true }).first().boundingBox();
  expect(vp && head && era1).toBeTruthy();
  if (!vp || !head || !era1) return;
  expect(head.x).toBeGreaterThanOrEqual(vp.x);
  expect(head.x + head.width).toBeLessThanOrEqual(vp.x + vp.width);
  expect(era1.y).toBeGreaterThanOrEqual(vp.y);
  expect(era1.y + era1.height).toBeLessThanOrEqual(vp.y + vp.height);
});

test('O5: the Products table fits its column at 1366 with a product selected', async ({ page }) => {
  const late = buildLateGame({ ticks: 1700 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Products');
  await page.locator('.row-link').first().click();
  const w = await page.locator('.pr-table-wrap').evaluate((el) => [el.scrollWidth, el.clientWidth]);
  expect(w[0]).toBeLessThanOrEqual(w[1] ?? 0);
});

test('O7: the tutorial card never covers its highlight', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'New game with tutorial' }).click();
  await page.getByRole('button', { name: 'Start with tutorial' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
  const card = page.getByRole('region', { name: 'Tutorial' });
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.tutorial-highlight')).toBeVisible();
    await page.waitForTimeout(400);
    const a = await card.boundingBox();
    const b = await page.locator('.tutorial-highlight').boundingBox();
    expect(a && b).toBeTruthy();
    if (a && b) {
      const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      expect(ox > 0 && oy > 0, `card ${JSON.stringify(a)} covers highlight ${JSON.stringify(b)}`).toBe(false);
    }
    const next = card.getByRole('button', { name: 'Next' });
    if ((await next.count()) === 0) break;
    await next.click();
  }
});
