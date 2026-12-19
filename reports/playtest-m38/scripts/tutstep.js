// Reads current tutorial step text; clicks Next if present.
ctx.tut = async (click = true) => {
  const h = page.locator('text=/CHAPTER \\d+ · STEP/i').first();
  if (!(await h.count())) return 'no tutorial popover';
  const box = h.locator('xpath=..');
  const t = (await box.innerText()).replace(/\n+/g, ' | ');
  if (click) { const n = box.getByRole('button', { name: /^(Next|Finish)$/ }); if (await n.count()) { await n.click(); await page.waitForTimeout(500); return t + ' [clicked next]'; } }
  return t;
};
return 'ok';
