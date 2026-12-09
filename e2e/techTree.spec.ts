import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { gameData } from '../src/data';
import { freshStart, gotoScreen, startSeededGame } from './helpers';

test.use({ viewport: { width: 1600, height: 1000 } });

async function openTree(page: Page): Promise<void> {
  await freshStart(page);
  await startSeededGame(page, 1);
  await gotoScreen(page, 'Tech Tree');
  await expect(page.locator('.tt-graph-tree')).toBeVisible();
}
const zoomOf = async (page: Page): Promise<number> => Number.parseInt((await page.getByLabel('Zoom level').textContent()) ?? '0', 10);

test('opens at a readable zoom with tech names showing', async ({ page }) => {
  await openTree(page);
  await expect(page.locator('.tt-graph-tree')).toHaveAttribute('data-lod', 'full');
  expect(await zoomOf(page)).toBeGreaterThanOrEqual(50);
  const shown = await page.locator('.tt-node .tt-label').evaluateAll((els) =>
    els.filter((el) => {
      const r = el.getBoundingClientRect();
      const v = document.querySelector('.tt-viewport-tree')?.getBoundingClientRect();
      return !!v && r.width > 0 && r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom;
    }).length,
  );
  expect(shown).toBeGreaterThan(8);
  // Edges into techs that are not startable yet are dimmed.
  expect(await page.locator('.tt-svg-edges .tt-edge-dim').count()).toBeGreaterThan(10);
  // Fit still shows the whole tree (labels drop out at that zoom).
  await page.getByRole('button', { name: 'Fit' }).click();
  // The zoom label updates on the next animation frame.
  await expect.poll(() => zoomOf(page)).toBeLessThan(50);
});

test('Tree/List toggle works from the button and the L key, and persists', async ({ page }) => {
  await openTree(page);
  const tree = page.getByRole('button', { name: 'Tree', exact: true });
  const list = page.getByRole('button', { name: /^List/ });
  await list.click();
  await expect(page.locator('.tt-graph-tree')).toHaveCount(0);
  await expect(list).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('l');
  await expect(tree).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tt-graph-tree')).toBeVisible();
  await page.keyboard.press('l');
  await expect(list).toHaveAttribute('aria-pressed', 'true');
  // Leaving the screen and coming back keeps the choice.
  await gotoScreen(page, 'Dashboard');
  await gotoScreen(page, 'Tech Tree');
  await expect(list).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('sa.tech.view'))).toBe('list');
});

test('focus branch zooms to a column and Escape clears it', async ({ page }) => {
  await openTree(page);
  const canvas = page.locator('.tt-canvas');
  const before = await page.locator('.tt-canvas').evaluate((el) => (el as HTMLElement).style.transform);
  await page.getByRole('button', { name: 'Software', exact: true }).first().click();
  await expect(canvas).toHaveAttribute('data-focus', 'software');
  await expect.poll(async () => canvas.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(before);
  await page.keyboard.press('Escape');
  await expect(canvas).not.toHaveAttribute('data-focus', /.+/);
});

test('selecting a node draws its cross-discipline prerequisite curve', async ({ page }) => {
  await openTree(page);
  const byId = new Map(gameData.techTree.map((n) => [n.id, n]));
  const node = gameData.techTree.find((n) => [...n.prereqs.all, ...n.prereqs.any].some((p) => byId.get(p)?.discipline !== n.discipline && byId.get(p)?.type !== 'moonshot'));
  if (!node) throw new Error('no cross-discipline node in content');
  const prereqs = [...node.prereqs.all, ...node.prereqs.any].filter((p) => byId.has(p));
  await expect(page.locator('.tt-svg-hl .tt-edge-hl')).toHaveCount(0);
  await page.locator(`[data-node="${node.id}"]`).dispatchEvent('click');
  await expect(page.locator('.tt-svg-hl .tt-edge-hl')).toHaveCount(prereqs.length + dependentCount(node.id));
});

function dependentCount(id: string): number {
  return gameData.techTree.filter((n) => [...n.prereqs.all, ...n.prereqs.any].includes(id)).length;
}

for (const mode of ['dark', 'light'] as const) {
  test(`no green on the tree tokens (${mode})`, async ({ page }) => {
    await openTree(page);
    const dark = (await page.locator('.mode-dark').count()) > 0;
    if ((mode === 'dark') !== dark) await page.getByRole('switch', { name: 'Dark mode' }).click();
    await expect(page.locator(`.app.mode-${mode}, .mode-${mode}`).first()).toBeAttached();
    const toks = await page.locator('.tech-tree').evaluate((el) => {
      const cs = getComputedStyle(el);
      return ['hardware', 'software', 'networking', 'data', 'design'].map((d) => cs.getPropertyValue(`--tt-${d}`).trim());
    });
    const hue = (hex: string): number => {
      const v = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
      const [r, g, b] = v;
      const mx = Math.max(r, g, b);
      const d = mx - Math.min(r, g, b);
      if (d === 0) return 0;
      const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    expect(toks.every((t) => /^#[0-9a-f]{6}$/i.test(t)), toks.join()).toBe(true);
    for (const t of toks) {
      const h = hue(t);
      expect(h < 75 || h > 165, `${t} hue ${String(h)}`).toBe(true);
    }
  });
}
