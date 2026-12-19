// ctx.queue(name): Tech Tree search -> Enter opens the match -> prefer "Queue..." over "Research now"; confirms doctrines.
ctx.queue = async (name) => {
  await ctx.go('Tech Tree');
  const s = page.getByRole('searchbox');
  await s.fill(name); await s.press('Enter'); await page.waitForTimeout(350);
  const names = await page.locator('#main').getByRole('button').allInnerTexts();
  const head = (await ctx.main()).split('EFFECTS')[0].split('\n').slice(-4).join(' | ').slice(0, 120);
  const pick = names.find((n) => /^Queue/.test(n)) ?? names.find((n) => /^Research now/.test(n));
  if (!pick) return 'NOT QUEUED ' + head;
  await page.locator('#main').getByRole('button', { name: pick, exact: true }).first().click(); await page.waitForTimeout(250);
  const conf = page.locator('#main').getByRole('button', { name: /^Confirm/ });
  if (await conf.count()) { await conf.first().click(); await page.waitForTimeout(250); }
  return `QUEUED(${pick.slice(0, 30)}) ${head}`;
};
ctx.queueMany = async (list) => { const out = []; for (const n of list) out.push((await ctx.queue(n)).slice(0, 70)); out.push(await ctx.queueText()); return out.join('\n'); };
ctx.queueText = async () => { const t = await ctx.main(); return (t.split('RESEARCH QUEUE')[1] ?? '').replace(/\n+/g, ' | ').slice(0, 1500); };
return 'queue helper';
