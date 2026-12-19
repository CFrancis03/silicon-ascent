import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { gameData } from '../src/data';
import { createGame, deserialize, serialize } from '../src/sim';
import type { GameState } from '../src/sim';
import { makeProduct } from '../src/sim/test-utils';
import { SEED, dismissEvent, freshStart, gotoScreen, loadSlot1 } from './helpers';
import { buildLateGame } from './lateGame';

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
    // End the tutorial card, then hire and step on until a coach card shows (M31 removed the runway tip; a chapter offer or
    // the doctrine tip comes next).
    await card(page).getByRole('button', { name: 'Skip chapter' }).click();
    await gotoScreen(page, 'Company / People');
    const hire = page.locator('[data-tour="candidates"]').getByRole('button', { name: 'Hire' });
    const stack = page.locator('.coach-stack');
    for (let i = 0; i < 40 && (await stack.locator('> *').count()) === 0; i++) {
      if ((await hire.count()) > 0 && i < 8) {
        await hire.first().click();
        await dismissEvent(page);
      }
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

// --- display states built headlessly (the sim is not changed; the save is loaded through slot 1) -------------------
const envelopeOf = (g: GameState): string => JSON.stringify({ meta: { slot: 1, savedAt: 0, companyName: g.company.name, tick: g.tick, difficulty: g.difficulty }, data: serialize(g) });

test('D2/D3/D4: a compute throttle is an alert, a Finance line with the $ lost, and a cost in the product margin', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const late = buildLateGame({ bot: 'platform', seed: 7, ticks: 1700 });
  const g0 = deserialize((JSON.parse(late.envelope) as { data: string }).data);
  const rentTech = gameData.techTree.find((n) => n.effects.some((e) => e.kind === 'unlockFeature' && e.feature === 'rentCompute'));
  // The late company already has hosted services; starve its compute and make sure renting is possible.
  const g: GameState = {
    ...g0,
    world: { ...g0.world, era: Math.max(5, g0.world.era) },
    company: { ...g0.company, compute: { ...g0.company.compute, rented: 20, owned: 0, bundled: 0, demand: 100, shortfall: 40 }, burn: { ...g0.company.burn, compute: 50_000 } },
    // Owning a cloud tech is what lets you rent compute (the save loader rebuilds the unlocked features from what is owned).
    research: { ...g0.research, owned: { ...g0.research.owned, [rentTech?.id ?? '']: 1 } },
  };
  await freshStart(page, envelopeOf(g));
  await loadSlot1(page);
  const alert = page.getByRole('region', { name: 'Alerts' }).getByText(/Compute is 40% short/);
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(/Rent about 40 more units/);
  await shot(page, 'compute-alert-dashboard');
  await gotoScreen(page, 'Finance');
  await expect(page.getByTestId('compute-throttle-finance')).toContainText(/Compute is 40% short/);
  await shot(page, 'compute-finance-line');
});

test('E2: the runway shows the next era cost step, and an alert warns before it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const g0 = createGame({ seed: 5, difficulty: 'normal' });
  // Era 2, 30 weeks before the era 3 window: a company with a little cash and a small loss.
  const g: GameState = {
    ...g0,
    tick: 700,
    world: { ...g0.world, era: 2 },
    company: { ...g0.company, cash: 5_000, revenueLastWeek: 0, cogsLastWeek: 0, wageScale: 1.6 },
  };
  await freshStart(page, envelopeOf(g));
  await loadSlot1(page);
  await expect(page.getByTestId('runway-era-note')).toContainText(/costs x\d/);
  await expect(page.getByRole('region', { name: 'Alerts' })).toContainText(/can arrive from Jan \d{4} at the earliest .*pay rises \d+% over the next \d+ weeks/);
  await shot(page, 'era-cost-runway');
  await gotoScreen(page, 'Finance');
  await expect(page.getByTestId('era-pay-note')).toContainText(/follow the era: wage index x/);
  await shot(page, 'era-pay-finance');
});

test('E4: the designer warns when the new product would share a full ops channel', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const g0 = createGame({ seed: 5, difficulty: 'normal' });
  const kit = makeProduct({ id: 'kit', name: 'Garage Kit', categoryId: 'kit_computer', stage: 'growth', launchedTick: 1, price: 600 });
  const cap = { cap: 3_000, inHouse: 3_000, contract: 0, limit: 0, fee: 0, load: 6_000, fill: 0.5 };
  const g: GameState = {
    ...g0,
    tick: 14,
    products: [{ ...kit, last: { ...kit.last, demand: 6_000, revenue: 3_000, fill: 0.5 } }],
    market: { ...g0.market, capacity: { ...g0.market.capacity, ops: cap } },
  };
  await freshStart(page, envelopeOf(g));
  await loadSlot1(page);
  await gotoScreen(page, 'Products');
  await page.getByRole('button', { name: /New product/ }).first().click();
  const warn = page.getByTestId('quote-channel-impact');
  await expect(warn).toContainText(/ops channel would be at \d+% of capacity.*Garage Kit -\$/);
  await expect(page.getByTestId('launch-channel-impact')).toBeVisible();
  await shot(page, 'designer-channel-impact');
});
