// ctx.autoRun(secs, pick): runs 4x; on each modal records it and picks choice index `pick` (1-based); returns log.
ctx.autoRun = async (secs, pick = 1) => {
  const log = [];
  const end = Date.now() + secs * 1000;
  while (Date.now() < end) {
    const r = await ctx.run4x(Math.max(1, (end - Date.now()) / 1000));
    const m = await ctx.modal();
    if (!m) { log.push(r.split('\n').slice(0, 2).join(' ')); break; }
    log.push(m.split('\n').slice(0, 1).join(' ') + ' @ ' + (await ctx.state()));
    if (m.startsWith('ERA CARD')) { await page.getByRole('button', { name: 'Continue' }).click(); continue; }
    const d = page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
    if (/run is over|bankrupt|game over|post-mortem|fired/i.test(m)) { log.push('END: ' + m.slice(0, 1500)); break; }
    const btns = d.locator('.offer-choice button:not([disabled])');
    const n = await btns.count();
    if (n === 0) { log.push('NO CHOICES: ' + m.slice(0, 600)); break; }
    await btns.nth(Math.min(pick, n) - 1).click();
    await page.waitForTimeout(300);
  }
  return log.join('\n');
};
return 'ok';
