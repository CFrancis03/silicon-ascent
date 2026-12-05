// Authoring-time script: renders tools/og/og.html to public/og-image.png (1200x630) with the local Chromium.
// Usage: PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium node tools/og/render.mjs
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const html = fileURLToPath(new URL('./og.html', import.meta.url));
const out = fileURLToPath(new URL('../../public/og-image.png', import.meta.url));
const exe = process.env.PLAYWRIGHT_CHROMIUM || undefined;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`file://${html}`);
await page.screenshot({ path: out });
await browser.close();
console.log(`wrote ${out}`);
