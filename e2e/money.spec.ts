import { expect, test } from '@playwright/test';
import { freshStart, gotoScreen, loadSlot1, startSeededGame } from './helpers';
import { buildLateGame } from './lateGame';

// M22: the "Where your money goes" panel on Finance.
test('pre-revenue game: panel shows costs, runway and a tooltip', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page);
  await gotoScreen(page, 'Finance');
  const panel = page.getByLabel('Where your money goes');
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Net per week')).toBeVisible();
  await expect(panel.getByText(/of cash/)).toBeVisible();
  const table = panel.getByRole('table', { name: 'Weekly cash flow by category' });
  await expect(table.getByRole('row').nth(2)).toBeVisible();
  await table.locator('.tooltip-host').nth(1).hover();
  await expect(page.getByRole('tooltip')).toBeVisible();
});

test('late game: revenue and several spending categories', async ({ page }) => {
  const late = buildLateGame({ ticks: 1700 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Finance');
  const panel = page.getByLabel('Where your money goes');
  await expect(panel).toBeVisible();
  const rows = panel.locator('.money-row[data-cat]');
  expect(await rows.count()).toBeGreaterThan(3);
  await expect(panel.locator('.money-income')).toContainText('Revenue');
  // M27: the fulfilment contracts control sets a target with its limit and cost preview.
  const contracts = page.getByRole('region', { name: 'Fulfilment contracts' });
  await contracts.scrollIntoViewIfNeeded();
  await expect(contracts.getByTestId('contract-limit-ops')).toContainText('your in-house capacity');
  await contracts.getByLabel('Ops contract target').fill('123000');
  await expect(contracts.getByTestId('contract-cost-ops')).toContainText('Retainer');
  const set = contracts.getByRole('button', { name: 'Set ops contract' });
  await set.click();
  await expect(set).toBeDisabled();
});
