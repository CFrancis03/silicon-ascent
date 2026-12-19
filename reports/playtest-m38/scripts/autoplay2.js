ctx.autoRun = async (secs, pick = 1) => {
  const log = [];
  const end = Date.now() + secs * 1000;
  let lastState = '';
  while (Date.now() < end) {
    const m = await ctx.modal();
    if (m) {
      log.push(m.split('\n').slice(0, 1).join(' ') + ' @ ' + (await ctx.state()));
      if (m.startsWith('ERA CARD')) { await page.getByRole('button', { name: 'Continue' }).click(); continue; }
      const d = page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
      const btns = d.locator('.offer-choice button:not([disabled])');
      const n = await btns.count();
      if (n === 0) { log.push('MODAL W/O CHOICES: ' + m.slice(0, 1500)); break; }
      await btns.nth(Math.min(pick, n) - 1).click();
      await page.waitForTimeout(300);
      continue;
    }
    if (await page.getByRole('heading', { name: 'Silicon Ascent' }).count()) { log.push('BACK AT MENU'); break; }
    const p = page.getByRole('button', { name: '4x' });
    if (!(await p.count())) { log.push('NO CLOCK: ' + (await page.locator('body').innerText()).slice(0, 1500)); break; }
    if ((await p.getAttribute('aria-pressed')) !== 'true') {
      const s = await ctx.state();
      if (s !== lastState) log.push('auto-paused @ ' + s + ' | ' + (await page.locator('#main').innerText()).split('\n').slice(0, 4).join(' / '));
      lastState = s;
      await p.click();
    }
    await page.waitForTimeout(500);
  }
  const p = page.getByRole('button', { name: 'Pause' });
  if ((await p.count()) && (await p.getAttribute('aria-pressed')) !== 'true') await p.click();
  log.push('END @ ' + (await ctx.state().catch(() => '?')));
  return log.join('\n');
};
return 'ok';
