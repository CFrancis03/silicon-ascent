// ctx.cands(): candidate rows; ctx.hire(re, max): hire candidates whose row text matches re (role/specialty), at ask.
ctx.cands = async () => { await ctx.go('Company / People'); const t = await ctx.main(); return (t.split('CANDIDATES')[1] ?? '').split('STANDING')[0]; };
ctx.hire = async (re, max = 1) => {
  await ctx.go('Company / People');
  const rows = page.locator('.candidates-panel tbody tr');
  const n = await rows.count(); const hired = [];
  for (let i = n - 1; i >= 0 && hired.length < max; i--) {
    const r = rows.nth(i); const t = (await r.innerText()).replace(/\s+/g, ' ');
    if (!re.test(t)) continue;
    const b = r.getByRole('button', { name: /Hire/ }).first();
    if (!(await b.isEnabled())) continue;
    await b.click(); await page.waitForTimeout(300);
    const c = page.getByRole('button', { name: /^(Confirm|Yes)/ }); if (await c.count()) await c.first().click();
    await page.waitForTimeout(250); hired.push(t.slice(0, 60));
  }
  return hired;
};
return 'hire ready';
