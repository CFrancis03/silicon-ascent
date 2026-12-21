import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dismissEvent, freshStart } from './helpers';
import { buildEndedSprint } from './lateGame';

// Mon 2026-12-14 00:00 UTC is week 0 (BALANCE.weekly.epochMs). Challenges below are fixed by the rotation (M39 §G
// sprints, a sprint-only closer drawn first, then an M36 twist): week 0 = Crash 2001 + Dear outsourcing (no ops or
// sales contracts); week 8 = Pocket 2007 on Hard + Cash only (no loans) + Short shelf life; week 62 = Crash 2001 +
// Bootstrapped (no venture rounds) + Short shelf life.
const DAY = 86_400_000;
const EPOCH = Date.UTC(2026, 11, 14);

async function playWeek(page: Page, week: number): Promise<void> {
  await page.clock.setFixedTime(new Date(EPOCH + week * 7 * DAY + 2 * DAY + 3_600_000));
  await freshStart(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await expect(page.getByRole('region', { name: 'This week' })).toBeVisible();
  await page.getByRole('button', { name: 'Play this week' }).click();
  await expect(page.getByRole('navigation', { name: 'Screens' })).toBeVisible();
  await dismissEvent(page);
}

test('the card starts this week and the run shows the sprint tag and twists', async ({ page }) => {
  await page.clock.setFixedTime(new Date(EPOCH + 8 * 7 * DAY + 4 * DAY + 20 * 3_600_000));
  await freshStart(page);
  const card = page.getByRole('region', { name: 'This week' });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Cash only');
  await expect(card).toContainText('Short shelf life');
  await expect(card).toContainText('Ironman');
  await expect(card.getByTestId('weekly-sprint')).toContainText('Sprint · 10 years · Beat $');
  await expect(card.getByTestId('weekly-countdown')).toHaveText('2d 4h 0m');
  await card.getByRole('button', { name: 'Play this week' }).click();
  await expect(page.getByTestId('weekly-tag')).toHaveText('Sprint · yr 1/10');
  await dismissEvent(page);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Events' }).click();
  await expect(page.getByRole('region', { name: 'Active effects' })).toContainText('Weekly twist: Cash only');
});

test('a banned loan is disabled with the twist as the reason', async ({ page }) => {
  await playWeek(page, 8);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Finance' }).click();
  const loans = page.getByRole('region', { name: 'Loans' });
  const take = loans.getByRole('button', { name: 'Take loan' });
  await expect(take).toBeDisabled();
  await expect(loans).toContainText('Cash only: no loans this week');
});

test('banned venture rounds are disabled', async ({ page }) => {
  await playWeek(page, 62);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Finance' }).click();
  const funding = page.getByRole('region', { name: 'Funding' });
  await expect(funding.getByRole('button', { name: /^Request .* term sheet$/ }).first()).toBeDisabled();
  await expect(funding).toContainText('no venture rounds');
});

test('banned ops and sales contracts are disabled, support is outsourced automatically', async ({ page }) => {
  await playWeek(page, 0);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Finance' }).click();
  const contracts = page.getByRole('region', { name: 'Fulfilment contracts' });
  await expect(contracts.getByTestId('contract-banned-ops')).toHaveText('Weekly twist: no ops contracts.');
  await expect(contracts.getByTestId('contract-banned-sales')).toHaveText('Weekly twist: no sales contracts.');
  await expect(contracts.getByTestId('contract-banned-support')).toHaveCount(0);
  await expect(contracts.getByRole('spinbutton', { name: 'Ops contract target' })).toBeDisabled();
  // M39 C: support contracts are retired; the channel states what outsourcing costs instead.
  await expect(contracts.getByTestId('contract-strip-support')).toContainText('Outsourced automatically');
  await expect(contracts.getByRole('spinbutton', { name: 'Support contract target' })).toHaveCount(0);
});

test('a finished sprint shows the target, founder value and result', async ({ page }) => {
  await page.clock.setFixedTime(new Date(EPOCH + 6 * 7 * DAY + DAY));
  await freshStart(page, buildEndedSprint(6));
  await page.getByRole('button', { name: 'Load slot 1' }).click();
  const result = page.getByTestId('sprint-result');
  await expect(result).toBeVisible();
  await expect(result.getByTestId('sprint-target')).toContainText('$');
  await expect(result.getByTestId('sprint-wealth')).toContainText('$');
  await expect(result.getByTestId('sprint-progress')).toContainText('of the target');
  await expect(result.getByLabel('Total score')).toBeVisible();
});
