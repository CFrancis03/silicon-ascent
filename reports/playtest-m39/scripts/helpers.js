// Playtest helpers: header state, goal bar, modals, speed-run until something needs the player.
ctx.state = async () => (await page.locator('header').first().innerText()).replace(/\n+/g, ' | ').slice(0, 400);
ctx.goal = async () => { const g = page.getByTestId('goal-bar'); return (await g.count()) ? (await g.innerText()).replace(/\n+/g, ' | ') : '(no goal bar)'; };
ctx.modal = async () => {
  for (const id of ['era-card', 'year-card']) {
    const c = page.getByTestId(id);
    if (await c.count()) return id.toUpperCase() + ': ' + (await c.innerText()).replace(/\n+/g, ' | ');
  }
  for (const role of ['alertdialog', 'dialog']) {
    const d = page.getByRole(role);
    if (await d.count()) return role.toUpperCase() + ': ' + (await d.first().innerText()).replace(/\n+/g, ' | ');
  }
  return null;
};
ctx.speed = async (s) => { await page.getByRole('group', { name: 'Game speed' }).getByRole('button', { name: s }).click(); };
ctx.go = async (name) => { await ctx.tip?.(); for (let k = 0; k < 3; k++) { const mm = await ctx.modal(); if (!mm) break; if (/^(ERA|YEAR)/.test(mm)) await ctx.cont(); else if (ctx.pickEvent) await ctx.pickEvent(); } await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name, exact: true }).click(); await page.waitForTimeout(300); };
// Runs at 4x until a modal/card appears or maxSec passes. Returns what stopped it.
ctx.run = async (maxSec = 60, speed = '4x') => {
  if (await ctx.modal()) return 'modal already open: ' + (await ctx.modal());
  await ctx.speed(speed);
  const t0 = Date.now();
  while (Date.now() - t0 < maxSec * 1000) {
    await page.waitForTimeout(500);
    const m = await ctx.modal();
    if (m) return `[${await ctx.state()}]\n${m}`;
  }
  await ctx.speed('Pause').catch(() => {});
  return `timeout [${await ctx.state()}] goal: ${await ctx.goal()}`;
};
ctx.choose = async (label) => {
  const d = page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
  await d.getByRole('button', { name: label }).first().click();
  await page.waitForTimeout(300);
  return await ctx.modal();
};
ctx.cont = async () => {
  for (const id of ['era-card', 'year-card']) { const c = page.getByTestId(id); if (await c.count()) { await c.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(300); } }
  return await ctx.modal();
};
ctx.main = async () => (await page.locator('#main').innerText()).replace(/\n{2,}/g, '\n');
ctx.tip = async () => { const g = page.getByRole('button', { name: 'Got it' }); if (await g.count()) { const t = await g.first().locator('xpath=../..').innerText(); await g.first().click(); return 'TIP: ' + t.replace(/\n+/g, ' '); } return null; };
return 'helpers installed';
