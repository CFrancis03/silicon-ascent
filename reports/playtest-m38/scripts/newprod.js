// ctx.newProduct({cat, name, team:[names], price, marketing, segment}) -> quote text
ctx.newProduct = async (o) => {
  await page.keyboard.press('p'); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'New product' }).click(); await page.waitForTimeout(500);
  await page.getByText(o.cat, { exact: false }).first().click(); await page.waitForTimeout(300);
  await page.getByRole('textbox', { name: 'Product name', exact: true }).fill(o.name);
  if (o.components) for (const c of o.components) { await page.locator('#main label').filter({ hasText: c }).first().click(); }
  if (o.segment) await page.locator('#main select').first().selectOption(o.segment);
  const nums = page.locator('#main input[type=number]');
  if (o.price) await nums.nth(0).fill(String(o.price));
  if (o.marketing !== undefined) await nums.nth(1).fill(String(o.marketing));
  const labels = page.locator('#main label').filter({ has: page.locator('input[type=checkbox]') });
  const n = await labels.count();
  for (let i = 0; i < n; i++) {
    const l = labels.nth(i); const txt = await l.innerText(); const cb = l.locator('input');
    const want = o.team.some((t) => txt.startsWith(t));
    if ((await cb.isChecked()) !== want) await cb.click();
  }
  await page.waitForTimeout(400);
  const t = await ctx.text('main, #main');
  const q = t.match(/LIVE QUOTE[\s\S]{0,700}/)?.[0];
  if (o.start !== false) { await page.getByRole('button', { name: /Start development/ }).click(); await page.waitForTimeout(400); }
  return q;
};
return 'ok';
