// Playtest driver: keeps one Chromium page open (1280x720, DPR 1) and runs snippets POSTed to it.
// Usage: node driver.cjs &   then   node run.cjs 'await page.click("text=New game")'
// Console errors and page errors are appended to ../console.log.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = 'http://localhost:5442/';
const SHOTS = path.join(__dirname, '..', 'shots');
const LOG = path.join(__dirname, '..', 'console.log');

(async () => {
  let browser;
  try {
    browser = await chromium.launch();
  } catch {
    browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  }
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const log = (line) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${line}\n`);
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') log(`[console.${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => log(`[pageerror] ${e.message}`));
  const ctx = {
    BASE,
    fs,
    shot: async (name, opts = {}) => {
      const p = path.join(SHOTS, `${name}.png`);
      await page.screenshot({ path: p, ...opts });
      return p;
    },
    text: async (sel = 'body') => (await page.locator(sel).first().innerText()).replace(/\n{2,}/g, '\n'),
  };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  http
    .createServer(async (req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', async () => {
        if (body.trim() === '__quit__') {
          res.end('bye');
          await browser.close();
          process.exit(0);
        }
        try {
          const fn = new AsyncFunction('page', 'ctx', body);
          const out = await fn(page, ctx);
          res.end(typeof out === 'string' ? out : JSON.stringify(out, null, 1) ?? 'ok');
        } catch (e) {
          res.end(`ERROR: ${e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e}`);
        }
      });
    })
    .listen(5499, () => console.log('driver ready'));
})();
