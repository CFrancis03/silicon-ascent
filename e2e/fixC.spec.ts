import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BALANCE, DIFFICULTY } from '../src/data/balance';
import { gameData } from '../src/data';
import { deserialize, endRun, makeContext, moonshotChance, nodeCost, runDifficulty, seedRngState, serialize, step } from '../src/sim';
import type { GameState } from '../src/sim';
import { fmtNum } from '../src/ui/format';
import { freshStart, gotoScreen, loadSlot1 } from './helpers';
import { buildLateGame } from './lateGame';

// M26 fix part C: victory, endgame and Tech Tree clarity. SHOT=1 also saves screenshots to reports/playtest-m26/fix-c-*.png.
const SHOT = process.env['SHOT'] !== undefined;
const shot = async (page: Page, name: string): Promise<void> => {
  if (SHOT) await page.screenshot({ path: `reports/playtest-m26/fix-c-${name}.png` });
};

const late = buildLateGame({ bot: 'platform', seed: 7, ticks: 1700 });
const lateState = (): GameState => deserialize((JSON.parse(late.envelope) as { data: string }).data);
const envelopeOf = (g: GameState): string => JSON.stringify({ meta: { slot: 1, savedAt: 0, companyName: g.company.name, tick: g.tick, difficulty: g.difficulty }, data: serialize(g) });

const agi = gameData.techTree.find((n) => n.moonshot?.victory === 'agi');


/** Era 6, everything but AGI (and two of its chance techs) researched, AGI funded and queued: it rolls next tick. */
function readyToRoll(): GameState {
  if (!agi) throw new Error('no agi');
  const g0 = lateState();
  const owned: Record<string, number> = {};
  for (const n of gameData.techTree) if (n.moonshot === null) owned[n.id] = 1;
  const keep = agi.moonshot?.related.filter((r) => !agi.prereqs.all.includes(r.nodeId)).slice(-2).map((r) => r.nodeId) ?? [];
  for (const k of keep) delete owned[k];
  const big = 1e13;
  return {
    ...g0,
    world: { ...g0.world, era: 6 },
    research: { ...g0.research, owned, queue: [agi.id], progress: { [agi.id]: big }, banks: { hardware: big, software: big, networking: big, data: big, design: big } },
  };
}

test('L2: the Tech Tree shows the same moonshot cost and chance as the sim', async ({ page }) => {
  if (!agi) throw new Error('no agi');
  // The save round-trips through the game's loader (it rebuilds cached modifiers from what is owned), so compare against that.
  const g = deserialize(serialize(readyToRoll()));
  const chance = moonshotChance(agi, g.research, BALANCE.victory.moonshot);
  const cost = nodeCost(agi, g.research, g.world.era, BALANCE.research, runDifficulty(g, DIFFICULTY[g.difficulty]), BALANCE.victory.moonshot);
  await freshStart(page, envelopeOf({ ...g, research: { ...g.research, queue: [], progress: {} } }));
  await loadSlot1(page);
  await gotoScreen(page, 'Tech Tree');
  await page.locator(`[data-node="${agi.id}"]`).dispatchEvent('click');
  const panel = page.getByRole('region', { name: new RegExp(`Details: ${agi.name}`) });
  await expect(panel).toContainText(`${String(Math.round(chance * 100))}%`);
  await expect(panel.locator('.tt-big').first()).toHaveText(`${fmtNum(cost, 1)} RP`);
  await expect(panel.locator('.tt-big').nth(1)).toHaveText(`${String(Math.round(chance * 100))}%`);
  await shot(page, 'tree-agi');
});

test('L3/L6/L7/L19: market cap tooltip, path reach, Legacy lever and Dominance segments on the Dashboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // The Legacy and Dominance breakdowns show once the paths open (era 5). Since M27's bot rules the seed-7 platform game
  // is still in era 4 at tick 1700, so the test opens era 5 on the same company.
  const g0 = lateState();
  await freshStart(page, envelopeOf({ ...g0, world: { ...g0.world, era: Math.max(5, g0.world.era) } }));
  await loadSlot1(page);
  await gotoScreen(page, 'Dashboard');
  const panel = page.getByRole('region', { name: 'Victory progress' });
  for (const p of ['moonshot', 'marketCap', 'dominance', 'legacy']) await expect(panel.getByTestId(`victory-reach-${p}`)).toBeVisible();
  // Market cap: the card tooltip lists sentiment.
  const card = page.getByText('Market cap', { exact: true }).first().locator('..');
  await card.locator('.tooltip-host').first().focus();
  await expect(page.getByRole('tooltip')).toContainText('Market sentiment');
  await expect(page.getByRole('tooltip')).toContainText('Operating value x sentiment');
  await expect(page.getByRole('tooltip')).toContainText('Cash, up to 1 yr of revenue');
  await shot(page, 'mcap-tooltip');
  // M27 §2: the Market Cap bar is the operating value x sentiment needed at today's cash.
  await panel.locator('[data-path="marketCap"] .tooltip-host').focus();
  await expect(page.getByRole('tooltip')).toContainText('Operating x sentiment for');
  // Legacy: third-party share and own apps (the lever row itself is unit-tested in legacyLever.test.tsx; whether this
  // bot-built company hosts its own apps depends on the bot rules, so either row may show).
  await panel.locator('[data-path="legacy"] .tooltip-host').focus();
  await expect(page.getByRole('tooltip')).toContainText('Third-party share');
  await expect(page.getByRole('tooltip')).toContainText(/Own apps?/);
  await shot(page, 'legacy-lever');
  // Dominance: segments named.
  await panel.locator('[data-path="dominance"] .tooltip-host').focus();
  // The bar is share × the run's dominanceBarMult (M35 tuned it above 1).
  await expect(page.getByRole('tooltip')).toContainText(`% of ${String(Math.round(Math.min(1, BALANCE.victory.dominance.share * DIFFICULTY[g0.difficulty].dominanceBarMult) * 100))}%`);
  await shot(page, 'dominance-segments');
});

test('L6: a hold that cannot finish before the run ends is marked out of reach', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const g = lateState();
  const near: GameState = { ...g, tick: BALANCE.time.endTick - 20, world: { ...g.world, era: 6 } };
  await freshStart(page, envelopeOf(near));
  await loadSlot1(page);
  await gotoScreen(page, 'Dashboard');
  const panel = page.getByRole('region', { name: 'Victory progress' });
  for (const p of ['dominance', 'legacy']) await expect(panel.getByTestId(`victory-reach-${p}`)).toContainText("Can't finish in time: out of reach");
  await expect(panel.locator('[data-path="legacy"]')).toHaveClass(/is-late/);
  await panel.scrollIntoViewIfNeeded();
  await shot(page, 'victory-out-of-reach');
});

test('L7: the Retire confirm says what retiring does to third-party share', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Products');
  await page.getByRole('region', { name: 'Product list' }).getByText('game 1', { exact: true }).click();
  await page.getByRole('button', { name: 'Retire', exact: true }).click();
  await expect(page.getByTestId('retire-legacy')).toContainText(/third-party share \d+(\.\d)?% -> \d+(\.\d)?%/);
  await shot(page, 'retire-legacy');
});

test('L21: the cap table itemises dilution beyond funding rounds', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const g = lateState();
  // A save from before the equity log (M28 C13) that has diluted to 47.5%: one explained row, ending at today's equity.
  await freshStart(page, envelopeOf({ ...g, finance: { ...g.finance, founderEquity: 0.475, equityLog: [] } }));
  await loadSlot1(page);
  await gotoScreen(page, 'Finance');
  await page.getByRole('button', { name: 'Show table' }).click();
  const table = page.getByRole('table', { name: 'Equity history' });
  await expect(table).toBeVisible();
  await expect(table).toContainText('Before this was recorded');
  await expect(table).toContainText('47.5%');
  await shot(page, 'cap-table');
});

test('L5: a failed moonshot stops the clock, says why, and queues the chance techs', async ({ page }) => {
  if (!agi) throw new Error('no agi');
  await page.setViewportSize({ width: 1440, height: 900 });
  const ready = readyToRoll();
  // Find a game that fails the first roll (the sim is deterministic, so this fails the same way in the browser).
  let fail: GameState | null = null;
  for (let salt = 0; salt < 60 && !fail; salt++) {
    // Search on the loaded form: the browser's loader rebuilds cached state (as in L2), so the roll must be found on it.
    // No random event for minRandomGap weeks: at 4x a random event's dialog can otherwise cover the nav before the
    // Tech Tree check (rules rev 29 drew 'A Key Manager Resigns' right after the roll).
    const cand: GameState = deserialize(serialize({ ...ready, rng: seedRngState(salt + 1), events: { ...ready.events, lastRandomTick: ready.tick } }));
    const ctx = makeContext(cand);
    const next = step(cand, [], ctx);
    if (Object.values(next.research.moonshots).some((m) => !m.completed && m.attempts > 0)) fail = cand;
  }
  test.skip(fail === null, 'no failing roll found in 60 salts');
  if (!fail) return;
  await freshStart(page, envelopeOf(fail));
  await loadSlot1(page);
  await page.getByRole('button', { name: '4x' }).click();
  const dlg = page.getByRole('alertdialog', { name: `${agi.name} failed` });
  await expect(dlg).toBeVisible({ timeout: 15_000 });
  await expect(dlg).toContainText('chance');
  await expect(dlg).toContainText('More chance next time');
  await shot(page, 'moonshot-failed');
  await dlg.getByRole('button', { name: /Queue chance techs/ }).click();
  await expect(dlg).toHaveCount(0);
  await gotoScreen(page, 'Tech Tree');
  await expect(page.getByRole('region', { name: 'Research queue' })).toContainText(agi.name);
});

test('L14: the Score screen explains how the score was built', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const g = lateState();
  const ended = endRun(g, { kind: 'victory', path: 'moonshot', tick: g.tick }, makeContext(g));
  await freshStart(page, envelopeOf({ ...ended, research: { ...ended.research, victoryMoonshot: 'agi' } }));
  await loadSlot1(page);
  await expect(page.getByRole('heading', { name: /Victory: Moonshot \(.*General.*\)/ })).toBeVisible();
  const panel = page.getByRole('region', { name: 'How the score was built' });
  await expect(panel).toContainText(`A flat ${BALANCE.victory.score.outcomeBase.victory.toLocaleString('en-US')} for winning`);
  await shot(page, 'score-build');
});

test('L25: the coach tip never sits on a button', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await freshStart(page, late.envelope);
  await loadSlot1(page);
  await gotoScreen(page, 'Products');
  await page.getByRole('region', { name: 'Product list' }).getByText('game 1', { exact: true }).click();
  const tip = page.getByRole('status', { name: 'Tip' });
  if ((await tip.count()) === 0) return; // no tip fired in this state
  await page.waitForTimeout(1200);
  const t = await tip.boundingBox();
  expect(t).not.toBeNull();
  for (const b of await page.locator('main button').all()) {
    const r = await b.boundingBox();
    if (!r || !t) continue;
    const overlap = Math.min(t.x + t.width, r.x + r.width) > Math.max(t.x, r.x) && Math.min(t.y + t.height, r.y + r.height) > Math.max(t.y, r.y);
    expect(overlap, `tip covers button at ${JSON.stringify(r)}`).toBe(false);
  }
});
