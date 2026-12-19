import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SEED, dismissEvent, freshStart, gotoScreen } from './helpers';

const card = (page: Page) => page.getByRole('region', { name: 'Tutorial' });

/** The card and the highlight must be fully on screen. */
async function expectCardInViewport(page: Page): Promise<void> {
  const box = await card(page).boundingBox();
  const vp = page.viewportSize();
  if (!box || !vp) throw new Error('no card');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 0.5);
}

async function startTutorial(page: Page, difficulty: 'Story' | 'Normal' = 'Story'): Promise<void> {
  await freshStart(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await expect(page.getByText('New here? Try New game with tutorial.')).toBeVisible();
  await page.getByRole('button', { name: 'New game with tutorial' }).click();
  await expect(page.getByRole('group', { name: 'Tutorial difficulty' })).toBeVisible();
  // E11: the chooser opens on the difficulty already picked (Normal), not Story.
  await expect(page.getByRole('radio', { name: /Normal/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Hard|Brutal/ })).toHaveCount(0);
  await page.getByRole('radio', { name: new RegExp(difficulty) }).check();
  await page.getByRole('button', { name: 'Start with tutorial' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
}

test('chapter 1 walks from the first step to Finish in a real browser', async ({ page }) => {
  await startTutorial(page);
  await expect(card(page)).toContainText('Chapter 1 · Step 1 of 8');
  const view0 = await page.locator('.app').getAttribute('data-view');
  await expect(card(page)).toContainText('One week per tick');
  await expectCardInViewport(page);
  // The first step pauses the game and highlights the speed controls.
  await expect(page.locator('.tutorial-highlight')).toBeVisible();
  await card(page).getByRole('button', { name: 'Next' }).click();

  // Step 2: the card first sends you to the People screen, then waits for a hire.
  await expect(card(page)).toContainText('Step 2 of 8');
  await expect(card(page)).toContainText('Open the Company / People screen (C)');
  await page.keyboard.press('c');
  await expect(card(page)).not.toContainText('Open the');
  await expect(card(page)).toContainText('This step completes when you do it.');
  await expectCardInViewport(page);
  await page.locator('[data-tour="candidates"]').getByRole('button', { name: 'Hire' }).first().click();
  await dismissEvent(page);
  await expect(card(page)).toContainText('Step 3 of 8');

  // Step 3: queue research on the Tech Tree.
  await page.keyboard.press('t');
  await expect(card(page)).toContainText('Queue research');
  await page.locator('.tt-node.tt-st-available').first().dispatchEvent('click');
  // M38 #12: the card does not cover the detail panel it asks you to use.
  const side = await page.locator('[data-tour="tech-side-panel"]').boundingBox();
  const cardBox = await card(page).boundingBox();
  if (!side || !cardBox) throw new Error('no boxes');
  const overlapX = Math.min(side.x + side.width, cardBox.x + cardBox.width) - Math.max(side.x, cardBox.x);
  const overlapY = Math.min(side.y + side.height, cardBox.y + cardBox.height) - Math.max(side.y, cardBox.y);
  expect(overlapX > 0 && overlapY > 0).toBe(false);
  await page.locator('[data-tour="tech-side-panel"]').getByRole('button', { name: 'Queue' }).click();
  await expect(card(page)).toContainText('Step 4 of 8');

  // Steps 4 to 6 need a whole product cycle: skip the steps (the unit tests cover their actions).
  for (const n of [4, 5, 6]) {
    await expect(card(page)).toContainText(`Step ${String(n)} of 8`);
    await card(page).getByRole('button', { name: 'Skip step' }).click();
  }

  // Step 7 is information: Next. (M31 moved runway and funding to the advisor and the garage goals.)
  await expect(card(page)).toContainText('Step 7 of 8');
  await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(card(page)).toContainText('Step 8 of 8');
  await expect(card(page)).toContainText('Four ways to win');
  await card(page).getByRole('button', { name: 'Finish' }).click();
  await expect(card(page)).toHaveCount(0);
  // M38 #20: the view is the player's choice all the way through (whatever it was at the start), also once the chapter ends.
  await expect(page.locator('.app')).toHaveAttribute('data-view', view0 ?? 'simple');

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('silicon-ascent.tutorial') ?? '{}') as { completed?: number[]; mode?: string });
  expect(stored).toMatchObject({ completed: [1], mode: 'off' });
});

test('the tutorial resumes after a reload when the run is loaded, and Skip chapter ends it', async ({ page }) => {
  await startTutorial(page, 'Normal');
  await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(card(page)).toContainText('Step 2 of 8');
  // Progress lives in the browser, the game in a save: save, reload, load the save.
  await page.getByText('Save / Load').click();
  await page.locator('.slot-row', { hasText: 'Slot 1' }).getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Load slot 1' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
  await dismissEvent(page);
  await expect(card(page)).toContainText('Chapter 1 · Step 2 of 8');
  await card(page).getByRole('button', { name: 'Skip chapter' }).click();
  await expect(card(page)).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('silicon-ascent.tutorial') ?? '{}') as { completed?: number[]; chapter?: number | null });
  expect(stored).toMatchObject({ completed: [], chapter: null });
});

test('below 1024 px the card is docked inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await startTutorial(page);
  await expect(card(page)).toBeVisible();
  await expectCardInViewport(page);
  const box = await card(page).boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(900);
  expect((box?.height ?? 0)).toBeLessThanOrEqual(700 * 0.4 + 1);
  await gotoScreen(page, 'Products');
  await expectCardInViewport(page);
});

test('Help opens on Learn with the current screen card, and Esc closes it', async ({ page }) => {
  await startTutorial(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  const help = page.getByRole('dialog', { name: 'Help' });
  await expect(help).toBeVisible();
  await expect(help.getByRole('tab', { name: 'Learn' })).toHaveAttribute('aria-selected', 'true');
  await expect(help.getByRole('region', { name: 'How to read Dashboard' })).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await expect(card(page)).toBeVisible();
});
