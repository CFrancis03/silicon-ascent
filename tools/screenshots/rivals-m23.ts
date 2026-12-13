// M23 screenshots of the Rivals screen (mid-game save, dark and light). Usage: npm run build && npx tsx tools/screenshots/rivals-m23.ts
// Serves dist/ on port 5492; set CHROMIUM_PATH to a Chromium binary.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { buildLateGame } from '../../e2e/lateGame';

const PORT = 5492;
const OUT = join(process.cwd(), 'reports', 'rivals-m23');
mkdirSync(OUT, { recursive: true });

async function main(): Promise<void> {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
  await new Promise((r) => setTimeout(r, 4000));
  const browser = await chromium.launch(process.env['CHROMIUM_PATH'] ? { executablePath: process.env['CHROMIUM_PATH'] } : {});
  try {
    const game = buildLateGame({ ticks: 900 });
    for (const [mode, sort, tip] of [['dark', 'threat', false], ['light', 'value', true]] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(([m, save]) => {
        localStorage.clear();
        localStorage.setItem('silicon-ascent.mode', JSON.stringify({ mode: m }));
        localStorage.setItem('silicon-ascent.save.1', save as string);
        localStorage.setItem('silicon-ascent.rivals.sort', 'threat');
      }, [mode, game.envelope] as const);
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:${String(PORT)}/`);
      await page.getByRole('button', { name: 'Load slot 1' }).click();
      await page.getByRole('navigation', { name: 'Screens' }).waitFor();
      for (let i = 0; i < 4; i++) {
        const choice = page.getByRole('alertdialog').locator('.offer-choice button:not([disabled])').first();
        if ((await choice.count()) === 0) break;
        await choice.click();
      }
      await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'Rivals', exact: true }).click();
      await page.getByLabel('Sort rivals by').selectOption(sort);
      await page.waitForTimeout(600);
      if (tip) {
        await page.getByRole('list', { name: 'Rival companies' }).locator('.tooltip-host', { hasText: /^value / }).first().hover();
        await page.waitForTimeout(800);
      } else {
        await page.mouse.move(1000, 5);
      }
      await page.screenshot({ path: join(OUT, `rivals-${mode}-${sort}.png`) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    process.kill(-(server.pid as number));
  }
}
void main();
