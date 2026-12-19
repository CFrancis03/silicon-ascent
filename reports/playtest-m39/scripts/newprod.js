// ctx.design({cat, name, segment, price, mkt, quality, team: regex of names, start})
ctx.design = async (o) => {
  await ctx.go('Products');
  if (o.versionOf) { await page.locator('#main').getByText(o.versionOf).first().click(); await page.waitForTimeout(300); await page.getByRole('button', { name: /New version/ }).click(); }
  else await page.getByRole('button', { name: 'New product' }).first().click();
  await page.waitForTimeout(500);
  if (o.cat !== undefined) {
    const labels = await page.locator('input[name=category]').evaluateAll((es) => es.map((e) => e.closest('label')?.innerText ?? ''));
    const i = labels.findIndex((l) => l.startsWith(o.cat)); if (i >= 0) await page.locator('input[name=category]').nth(i).check();
    await page.waitForTimeout(300);
  }
  if (o.name) await page.getByRole('textbox', { name: 'Product name' }).fill(o.name);
  if (o.slots) for (const [slot, idx] of Object.entries(o.slots)) await page.locator(`input[name=slot-${slot}]`).nth(idx).check();
  const selects = page.locator('#main select');
  if (o.segment) await selects.nth(0).selectOption(o.segment).catch(() => {});
  if (o.model) await selects.nth(1).selectOption(o.model).catch(() => {});
  if (o.quality) await page.getByRole('slider', { name: 'Quality target' }).fill(String(o.quality));
  const nums = page.locator('#main input[type=number]');
  if (o.price) { await nums.nth(0).fill(String(o.price)); await nums.nth(0).blur(); }
  if (o.mkt !== undefined) { await nums.nth(1).fill(String(o.mkt)); await nums.nth(1).blur(); }
  if (o.team) {
    const cbs = page.locator('#main input[type=checkbox]'); const n = await cbs.count();
    for (let i = 0; i < n; i++) { const l = await cbs.nth(i).locator('xpath=..').innerText(); if (o.team.test(l)) await cbs.nth(i).check(); else await cbs.nth(i).uncheck(); }
  }
  await page.waitForTimeout(400);
  const t = await ctx.main();
  const opts = await page.locator('#main input[type=radio]').evaluateAll((es) => es.filter((e) => /^slot-/.test(e.name)).map((e) => e.name + ':' + (e.closest('label')?.innerText ?? '').split('\n')[0]));
  const quote = (t.split('LIVE QUOTE')[1] ?? '').split('FEATURE PROFILE')[0];
  const attr = (t.split('ATTRACTIVENESS VS THE CURRENT POOL')[1] ?? '').split('Start development')[0];
  if (o.start) { await page.getByRole('button', { name: /Start development/ }).click(); await page.waitForTimeout(400); }
  return 'SLOTS ' + opts.join(' / ') + '\nQUOTE ' + quote.replace(/\n+/g, ' | ') + '\nATTR ' + attr.replace(/\n+/g, ' | ') + (o.start ? '\nSTARTED' : '');
};
return 'design ready';
