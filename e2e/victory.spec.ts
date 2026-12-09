import { expect, test } from '@playwright/test';
import { dismissEvent, freshStart, gotoScreen, loadSlot1, measureOverflow, startSeededGame } from './helpers';
import { buildLateGame } from './lateGame';

const PATHS = ['moonshot', 'marketCap', 'dominance', 'legacy'] as const;

test('victory panel shows each blocker as visible text with current and target figures', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page);
  await gotoScreen(page, 'Dashboard');
  const panel = page.getByRole('region', { name: 'Victory progress' });
  await expect(panel).toBeVisible();
  for (const p of PATHS) {
    const blocker = panel.getByTestId(`victory-blocker-${p}`);
    await expect(blocker).toBeVisible();
    await expect(blocker).toHaveText(/\d|No victory moonshot started/);
  }
  await expect(panel.getByTestId('victory-blocker-marketCap')).toHaveText(/^(Opens in era \d+ \(now \d+\)|Not public yet|Company value \$[\d.]+[kMBT]? of \$)/);
});

test('the progress tooltip is reachable by keyboard and announced', async ({ page }) => {
  await freshStart(page);
  await startSeededGame(page);
  await gotoScreen(page, 'Dashboard');
  const panel = page.getByRole('region', { name: 'Victory progress' });
  const host = panel.locator('.tooltip-host').first();
  await expect(host).toHaveAttribute('tabindex', '0');
  await host.focus();
  const bubble = page.getByRole('tooltip');
  await expect(bubble).toBeVisible();
  await expect(bubble).toContainText('Blocker');
  await expect(host).toHaveAttribute('aria-describedby', /.+/);
  await expect(host.locator('.sr-only')).toHaveText(/detail:/);
});

for (const size of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
  test(`victory panel fits without overflow in a late game at ${String(size.width)}x${String(size.height)}`, async ({ page }) => {
    await page.setViewportSize(size);
    const late = buildLateGame({ ticks: 2200 });
    await freshStart(page, late.envelope);
    await loadSlot1(page);
    await gotoScreen(page, 'Dashboard');
    await dismissEvent(page);
    const panel = page.getByRole('region', { name: 'Victory progress' });
    for (const p of PATHS) await expect(panel.getByTestId(`victory-blocker-${p}`)).toBeVisible();
    const o = await measureOverflow(page);
    expect(o.mainScrollWidth, o.culprits.join('\n')).toBeLessThanOrEqual(o.mainClientWidth);
    expect(o.scrollWidth).toBeLessThanOrEqual(o.innerWidth);
    const box = await panel.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= size.width).toBe(true);
  });
}
