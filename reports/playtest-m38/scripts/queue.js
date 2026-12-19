ctx.queueTech = async (name) => {
  if (!(await page.locator('#main input[aria-label="Search technologies"]').count())) { await page.keyboard.press('t'); await page.waitForTimeout(400); }
  const s = page.locator('#main input[aria-label="Search technologies"]');
  await s.fill(name); await s.press('Enter'); await page.waitForTimeout(400);
  const node = page.locator(`button[aria-label^="${name},"]`).first();
  if (!(await node.count())) return `${name}: node not found`;
  const label = await node.getAttribute('aria-label');
  await node.click({ force: true }); await page.waitForTimeout(300);
  const q = page.locator('#main').getByRole('button', { name: 'Queue', exact: true });
  let res;
  if (await q.count()) { await q.click(); res = 'queued'; } else res = 'no Queue button';
  await page.waitForTimeout(200);
  await s.fill('');
  return `${name}: ${res} [${label}]`;
};
return 'ok';
