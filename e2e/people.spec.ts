import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createGame, serialize } from '../src/sim';
import type { Employee, GameState } from '../src/sim';
import { makeEmployee } from '../src/sim/test-utils';
import { planPush } from '../src/ui/screens/people/staffLogic';
import { makeContext } from '../src/sim';
import { dismissEvent, freshStart, gotoScreen, loadSlot1 } from './helpers';

/** A save slot value (the envelope persistence.ts writes) for a hand-built state. */
function envelopeOf(s: GameState): string {
  const meta = { slot: 1, savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  return JSON.stringify({ meta, data: serialize(s) });
}

/** The default company plus `n` benched engineers of varied skill and specialty. */
function withEngineers(n: number, others: Employee[] = []): GameState {
  const g = createGame({ seed: 5, difficulty: 'normal' });
  const eng = Array.from({ length: n }, (_, i) =>
    makeEmployee({
      id: `eng${String(i).padStart(3, '0')}`,
      role: 'engineer',
      specialty: i % 2 === 0 ? 'hardware' : 'software',
      skill: 30 + ((i * 11) % 60),
      assignment: { kind: 'company' },
    }),
  );
  return { ...g, company: { ...g.company, cash: 50_000_000, staff: [...g.company.staff, ...eng, ...others] } };
}

async function openPeople(page: Page, s: GameState): Promise<void> {
  await freshStart(page, envelopeOf(s));
  await loadSlot1(page);
  await gotoScreen(page, 'Company / People');
  await expect(page.getByRole('grid', { name: 'Staff' })).toBeVisible();
}

test('select 50 engineers, push them to Hardware, get the projected RP per week', async ({ page }) => {
  const state = withEngineers(50);
  const expected = planPush(state, state.company.staff.filter((e) => e.id.startsWith('eng')).map((e) => e.id), 'hardware', makeContext(state));
  expect(expected.projected).toBeGreaterThan(expected.current);

  await openPeople(page, state);
  const chips = page.getByRole('group', { name: 'Staff filters' });
  await chips.getByRole('button', { name: 'Engineer', exact: true }).click();
  await chips.getByRole('button', { name: 'Unassigned / bench' }).click();
  await expect(page.getByText('50 of 51 rows')).toBeVisible();
  await page.getByLabel('Select all visible rows').check();
  await expect(page.getByRole('toolbar', { name: 'Bulk actions' })).toContainText('50 selected');

  const panel = page.getByRole('region', { name: 'Research push' });
  await panel.getByLabel('Push discipline').selectOption('hardware');
  await expect(panel.getByTestId('push-eligible')).toHaveText('50');
  await expect(panel.getByTestId('push-current')).toHaveText(expected.current.toFixed(1));
  await expect(panel.getByTestId('push-projected')).toHaveText(expected.projected.toFixed(1));

  await panel.getByRole('button', { name: 'Push to Hardware' }).click();
  await expect(page.getByTestId('bulk-result')).toContainText('50 moved');

  // Let the ramp finish; the live Research RP/week should land on the projection.
  for (let i = 0; i < expected.rampWeeks + 2; i++) {
    await dismissEvent(page);
    await page.keyboard.press('.');
  }
  await dismissEvent(page);
  const live = Number(await page.getByRole('region', { name: 'Staff summary' }).getByTestId('rp-hardware').innerText());
  expect(live).toBeGreaterThan(expected.current);
  expect(Math.abs(live - expected.projected) / expected.projected).toBeLessThan(0.15);

  // Revert restores everyone's previous focus (the bench).
  await panel.getByRole('button', { name: 'Revert push' }).click();
  await expect(page.getByTestId('bulk-result')).toContainText('Push reverted: 50 moved back');
});

test('400 staff scroll smoothly and render a window of rows', async ({ page }) => {
  await openPeople(page, withEngineers(399));
  const grid = page.getByRole('grid', { name: 'Staff' });
  await expect(page.getByText('400 rows')).toBeVisible();
  expect(await grid.getByRole('row').count()).toBeLessThan(80);
  const frames = await grid.evaluate(async (el) => {
    const deltas: number[] = [];
    let last = performance.now();
    const max = el.scrollHeight - el.clientHeight;
    for (let i = 1; i <= 90; i++) {
      el.scrollTop = (max * i) / 90;
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const now = performance.now();
      deltas.push(now - last);
      last = now;
    }
    return deltas;
  });
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  console.log(`people scroll: median ${median.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`);
  // Dev server (default): relaxed bounds that leave room for CPU contention from parallel workers while still catching a
  // table that renders every row. Production bundle with PERF_STRICT=1 (npm run test:smoke:strict): the 60 Hz vsync floor
  // is 16.7 ms, so "under 16 ms of work per frame" shows up as a median within one vsync of that floor.
  const strict = process.env.PERF_STRICT === '1';
  // Frame-time bounds are enforced only under PERF_STRICT=1 (a quiet machine, production bundle), like the unit [perf]
  // tests: shared CI runners and software-rendered browsers are too noisy for a wall-clock budget. The windowing check
  // below always runs, so a table that renders every row still fails.
  if (strict) {
    expect(median).toBeLessThan(17.5);
    expect(p95).toBeLessThan(25);
  }
  expect(await grid.getByRole('row').count()).toBeLessThan(80);
});
