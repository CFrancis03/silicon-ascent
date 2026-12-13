import { expect, test } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1 } from './helpers';
import { buildLateGame } from './lateGame';

// M23: the Rivals list order is explained and controllable, poaching shows its effect, values are broken down.
test('sort control, threat explanation, poach preview and value tooltip', async ({ page }) => {
  const mid = buildLateGame({ ticks: 600 });
  await freshStart(page, mid.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Rivals');

  await expect(page.getByTestId('rivals-sort-note')).toContainText('Sorted by threat');
  await expect(page.getByTestId('rivals-value-note')).toContainText('multiple of yearly revenue plus cash');
  await expect(page.getByLabel('Your company value')).toBeVisible();

  const names = async (): Promise<string[]> => page.getByRole('list', { name: 'Rival companies' }).locator('.rival-name strong').allTextContents();
  const sort = page.getByLabel('Sort rivals by');
  await sort.selectOption('name');
  await expect(page.getByTestId('rivals-sort-note')).toContainText('Sorted by name');
  const byName = await names();
  const head = byName.slice(0, 3);
  expect(head).toEqual([...head].sort());
  // The choice persists across a reload of the screen.
  await gotoScreen(page, 'Dashboard');
  await gotoScreen(page, 'Rivals');
  await expect(sort).toHaveValue('name');
  await sort.selectOption('threat');

  // Value tooltip: revenue x multiple + cash.
  await page.getByRole('list', { name: 'Rival companies' }).locator('.tooltip-host', { hasText: /^value / }).first().hover();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText('Multiple of yearly revenue');
  await expect(tip).toContainText('x market mood');
  await page.mouse.move(0, 0);

  // Poach preview before confirming.
  const preview = page.getByTestId('poach-preview');
  await expect(preview).toContainText(/Grudge \+\d+/);
  await expect(preview).toContainText(/Threat score \d\.\d\d to \d\.\d\d/);
  await expect(preview).toContainText(/threat rank #\d+ to #\d+ of \d+/);

  // The confirm step repeats the grudge and threat change.
  await page.getByRole('button', { name: /^Poach / }).click();
  await expect(page.getByRole('group', { name: /^Confirm Poach/ })).toContainText(/Grudge \+\d+.*Threat score/);
});
