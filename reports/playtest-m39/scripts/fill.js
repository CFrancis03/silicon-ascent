// ctx.fill(re, max): queues available, unqueued tech/process nodes whose aria-label matches re (skips doctrines/moonshots).
ctx.fill = async (re = /./, max = 5) => {
  await ctx.go('Tech Tree');
  const ids = await page.locator('#main button.tt-node').evaluateAll((es) => es.filter((e) => e.dataset.status === 'available' && !/queued/.test(e.getAttribute('aria-label')) && /tt-type-(tech|process)/.test(e.className)).map((e) => e.getAttribute('aria-label')));
  const done = [];
  for (const label of ids) {
    if (done.length >= max) break;
    if (!re.test(label)) continue;
    await page.locator(`#main button.tt-node[aria-label="${label}"]`).first().click();
    await page.waitForTimeout(250);
    const btns = page.locator('#main').getByRole('button');
    const names = await btns.allInnerTexts();
    const q = names.find((n) => /^(Queue|Add to queue|Queue last|Add to end)/.test(n));
    if (q) { await page.locator('#main').getByRole('button', { name: q, exact: true }).first().click(); await page.waitForTimeout(200); done.push(label.split(',')[0]); }
    else done.push('?? ' + label.split(',')[0] + ' btns=' + names.filter((n) => !/^[TPDM]\n/.test(n)).join('/'));
  }
  return done.join('; ') + '\nQUEUE: ' + (await ctx.queueText()).slice(0, 600);
};
return 'fill ready';
