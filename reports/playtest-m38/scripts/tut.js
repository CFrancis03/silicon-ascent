const out = [];
for (let i = 0; i < 12; i++) {
  const pop = page.locator('text=/CHAPTER \\d/i').first();
  if (!(await pop.count())) { out.push('no popover'); break; }
  const box = page.locator('[class*=tutorial], [class*=coach]').filter({ hasText: /CHAPTER/i }).last();
  const t = (await box.count()) ? await box.innerText() : (await pop.innerText());
  out.push(t.replace(/\n+/g,' | '));
  const next = page.getByRole('button', { name: 'Next', exact: true });
  if (!(await next.count()) || !(await next.isEnabled())) { out.push('no next'); break; }
  await next.click(); await page.waitForTimeout(400);
  await ctx.shot('tut-' + i);
}
return out.join('\n');
