// M21: the People screen at ~240 staff must open quickly and tick cheaply (the 4x speed budget is 125 ms per week).
// Absolute wall-clock budgets are enforced only under PERF_STRICT=1 (production bundle, quiet machine); otherwise
// generous bounds (about 3x) still catch a screen that recomputes everything on every tick.
import { expect, test } from '@playwright/test';
import { buildLateGame } from './lateGame';
import { dismissEvent, freshStart, gotoScreen, loadSlot1 } from './helpers';

/** 240 staff is the mid-game company of the M21 report; 400 is the office cap reached late (L10). */
const SIZES = [
  { staff: 240, openMs: 100, tickMs: 60 },
  { staff: 400, openMs: 150, tickMs: 90 },
] as const;

/**
 * A bot late-game save trimmed (or padded with copies under fresh ids) to STAFF people. The bot save is near the 400
 * office cap; how near depends on the rules, so padding keeps the row count exact.
 */
function saveWith(staff: number): { envelope: string; had: number } {
  const late = buildLateGame({ ticks: 1700 });
  const env = JSON.parse(late.envelope) as { meta: unknown; data: string };
  const data = JSON.parse(env.data) as { company: { staff: { id: string }[] } };
  const had = data.company.staff.length;
  const roster = data.company.staff;
  for (let i = 0; roster.length < staff && had > 0; i++) {
    const src = roster[i % had];
    if (src) roster.push({ ...src, id: `${src.id}-pad${String(i)}` });
  }
  data.company.staff = roster.slice(0, staff);
  return { envelope: JSON.stringify({ meta: env.meta, data: JSON.stringify(data) }), had };
}

test.describe.configure({ mode: 'serial' }); // timing tests must not compete with each other

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

for (const { staff: STAFF, openMs, tickMs } of SIZES) {
test(`[perf] People screen with ${String(STAFF)} staff opens fast and ticks cheaply`, async ({ page }) => {
  test.setTimeout(240_000);
  const { envelope } = saveWith(STAFF);
  await freshStart(page, envelope);
  await loadSlot1(page);
  const grid = page.getByRole('grid', { name: 'Staff' });
  const slow = Number(process.env['PERF_CPU_THROTTLE'] ?? 1);
  if (slow > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow });

  // Open: click the nav button; React renders synchronously, then style and layout are forced (frame vsync is excluded). Best of 5 against a busy machine.
  const opens: number[] = [];
  for (let i = 0; i < 5; i++) {
    await gotoScreen(page, 'Dashboard');
    await dismissEvent(page);
    opens.push(
      await page.evaluate(async () => {
        const btn = Array.from(document.querySelectorAll('nav[aria-label="Screens"] button')).find((b) => b.textContent.includes('People'));
        const t0 = performance.now();
        (btn as HTMLElement).click();
        await new Promise<void>((r) => setTimeout(r, 0));
        void document.body.offsetHeight; // force style and layout, like the next frame would
        return performance.now() - t0;
      }),
    );
  }
  await expect(grid).toBeVisible();
  expect(await page.getByText(`${String(STAFF)} rows`).count()).toBeGreaterThan(0);

  // Tick: press '.' (one week) with People open; time until React has committed and layout is done. Median of 12.
  const ticks: number[] = [];
  for (let i = 0; i < 12; i++) {
    await dismissEvent(page);
    ticks.push(
      await page.evaluate(async () => {
        const t0 = performance.now();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '.' }));
        await new Promise<void>((r) => setTimeout(r, 0));
        void document.body.offsetHeight; // force style and layout, like the next frame would
        return performance.now() - t0;
      }),
    );
  }
  const open = Math.min(...opens);
  const tick = median(ticks);
  console.log(`people perf @${String(STAFF)} staff: open best ${open.toFixed(0)} ms (all ${opens.map((x) => x.toFixed(0)).join(',')}), tick median ${tick.toFixed(0)} ms (all ${ticks.map((x) => x.toFixed(0)).join(',')})`);
  const strict = process.env['PERF_STRICT'] === '1';
  expect(open).toBeLessThan(strict ? openMs : openMs * 3);
  expect(tick).toBeLessThan(strict ? tickMs : tickMs * 3);
});
}
