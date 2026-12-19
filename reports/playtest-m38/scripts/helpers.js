// Installs ctx.advance(n): steps n weeks with "." and stops early on any modal (event, offer, era card).
ctx.state = async () => (await page.locator('header').first().innerText()).split('\n').slice(0, 6).join(' ');
ctx.modal = async () => {
  const era = page.getByTestId('era-card');
  if (await era.count()) return 'ERA CARD: ' + (await era.innerText());
  for (const role of ['alertdialog', 'dialog']) {
    const d = page.getByRole(role);
    if (await d.count()) return role.toUpperCase() + ': ' + (await d.first().innerText());
  }
  return null;
};
ctx.advance = async (n) => {
  const start = await ctx.state();
  for (let i = 0; i < n; i++) {
    const m = await ctx.modal();
    if (m) return `stopped after ${i} wk at ${await ctx.state()}\n${m}`;
    await page.keyboard.press('.');
    await page.waitForTimeout(120);
  }
  const m = await ctx.modal();
  return `advanced ${n} wk: ${start} -> ${await ctx.state()}` + (m ? '\n' + m : '');
};
ctx.choose = async (label) => {
  const d = page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
  await d.getByRole('button', { name: label }).first().click();
  await page.waitForTimeout(300);
  return await ctx.modal();
};
return 'helpers installed';
