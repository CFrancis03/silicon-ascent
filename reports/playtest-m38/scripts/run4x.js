// Runs at 4x until a modal appears or `secs` elapse; returns state and modal text.
ctx.run4x = async (secs) => {
  const t0 = await ctx.state();
  await page.getByRole('button', { name: '4x' }).click();
  const start = Date.now(); let m = null;
  while (Date.now() - start < secs * 1000) { await page.waitForTimeout(500); m = await ctx.modal(); if (m) break; }
  if (!m) await page.getByRole('button', { name: 'Pause' }).click();
  return `${t0}\n-> ${await ctx.state()}\n${m ?? ''}`;
};
return 'ok';
