// Regenerates the README screenshots in docs/images/ from real bot-played saves.
// Usage: npm run build && npx tsx tools/screenshots/capture.ts   (serves dist/ on port 5461; needs Playwright's Chromium and python3 PIL)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { buildLateGame } from '../../e2e/lateGame';

const PORT = 5461;
const OUT = join(process.cwd(), 'docs', 'images');
const RAW = join(process.env['SHOT_TMP'] ?? '/tmp', 'sa-shots-raw');
mkdirSync(OUT, { recursive: true });
mkdirSync(RAW, { recursive: true });

interface Shot { name: string; screen: string | null; mode: 'dark' | 'light'; bot: string; seed: number; ticks: number; prep?: (p: Page) => Promise<void> }
const SHOTS: Shot[] = [
  { name: 'dashboard-dark', screen: 'Dashboard', mode: 'dark', bot: 'platform', seed: 7, ticks: 3100 },
  { name: 'tech-tree-light', screen: 'Tech Tree', mode: 'light', bot: 'platform', seed: 7, ticks: 1700 },
  { name: 'market-dark', screen: 'Market', mode: 'dark', bot: 'platform', seed: 7, ticks: 1700 },
  { name: 'products-light', screen: 'Products', mode: 'light', bot: 'platform', seed: 7, ticks: 3100 },
  { name: 'rivals-dark', screen: 'Rivals', mode: 'dark', bot: 'platform', seed: 7, ticks: 1700 },
  { name: 'start-light', screen: null, mode: 'light', bot: 'platform', seed: 7, ticks: 1 },
];

async function main(): Promise<void> {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
  await new Promise((r) => setTimeout(r, 4000));
  const browser = await chromium.launch(process.env['CHROMIUM_PATH'] ? { executablePath: process.env['CHROMIUM_PATH'] } : {});
  try {
    for (const s of SHOTS) {
      const game = s.screen ? buildLateGame({ bot: s.bot, seed: s.seed, ticks: s.ticks }) : null;
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      await ctx.addInitScript(([mode, save]) => {
        localStorage.clear();
        localStorage.setItem('silicon-ascent.mode', JSON.stringify({ mode }));
        if (save) localStorage.setItem('silicon-ascent.save.1', save);
      }, [s.mode, game?.envelope ?? null] as const);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`http://127.0.0.1:${String(PORT)}/`);
      if (s.screen) {
        await page.getByRole('button', { name: 'Load slot 1' }).click();
        await page.getByRole('navigation', { name: 'Screens' }).waitFor();
        for (let i = 0; i < 4; i++) {
          const choice = page.getByRole('alertdialog').locator('.offer-choice button:not([disabled])').first();
          if ((await choice.count()) === 0) break;
          await choice.click();
        }
        await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: s.screen, exact: true }).click();
      } else {
        await page.getByRole('button', { name: 'New game', exact: true }).click();
      }
      await page.waitForTimeout(1200);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.mouse.move(1000, 5);
      await page.waitForTimeout(400);
      const raw = join(RAW, `${s.name}.png`);
      await page.screenshot({ path: raw });
      await ctx.close();
      if (errors.length) console.warn(`${s.name}: console errors`, errors);
      const out = join(OUT, `${s.name}.png`);
      // Downscale to 1600 px wide and quantize to keep each PNG small.
      execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\nim=im.resize((1600,int(im.height*1600/im.width)),Image.LANCZOS)\nim.quantize(256,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).save(sys.argv[2],optimize=True)', raw, out]);
      console.log(s.name, Math.round(statSync(out).size / 1024), 'KB');
    }
  } finally {
    await browser.close();
    // npx starts vite as a child: stop the whole process group so the port is freed.
    if (server.pid !== undefined) process.kill(-server.pid, 'SIGTERM');
    rmSync(RAW, { recursive: true, force: true });
  }
}
void main();
