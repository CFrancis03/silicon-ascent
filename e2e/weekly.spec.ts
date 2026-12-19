import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dismissEvent, freshStart } from './helpers';

// Mon 2026-12-14 00:00 UTC is week 0 (BALANCE.weekly.epochMs). Challenges below are fixed by the rotation:
// week 1 = Pocket 2007 + Bootstrapped (no venture rounds); week 5 = Beige box 1986 + Cash only (no loans).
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

test('the card starts this week and the run shows the tag and twists', async ({ page }) => {
  await page.clock.setFixedTime(new Date(EPOCH + 5 * 7 * DAY + 4 * DAY + 20 * 3_600_000));
  await freshStart(page);
  const card = page.getByRole('region', { name: 'This week' });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Cash only');
  await expect(card).toContainText('Ironman');
  await expect(card.getByTestId('weekly-countdown')).toHaveText('2d 4h 0m');
  await card.getByRole('button', { name: 'Play this week' }).click();
  await expect(page.getByTestId('weekly-tag')).toHaveText('Weekly · week 5');
  await dismissEvent(page);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Events' }).click();
  await expect(page.getByRole('region', { name: 'Active effects' })).toContainText('Weekly twist: Cash only');
});

test('a banned loan is disabled with the twist as the reason', async ({ page }) => {
  await playWeek(page, 5);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Finance' }).click();
  const loans = page.getByRole('region', { name: 'Loans' });
  const take = loans.getByRole('button', { name: 'Take loan' });
  await expect(take).toBeDisabled();
  await expect(loans).toContainText('Cash only: no loans this week');
});

test('banned venture rounds are disabled', async ({ page }) => {
  await playWeek(page, 1);
  await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Finance' }).click();
  const funding = page.getByRole('region', { name: 'Funding' });
  await expect(funding.getByRole('button', { name: /^Request .* term sheet$/ }).first()).toBeDisabled();
  await expect(funding).toContainText('no venture rounds');
});
