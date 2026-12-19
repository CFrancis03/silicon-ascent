const screens = ['Dashboard', 'Company / People', 'Products', 'Tech Tree', 'Market', 'Rivals', 'Finance', 'Events'];
const out = [];
for (const view of ['Simple', 'Detailed']) {
  await page.getByRole('button', { name: view, exact: true }).click();
  for (const s of screens) {
    const t0 = Date.now();
    await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: s, exact: true }).click();
    await page.locator('#main').waitFor();
    await page.waitForTimeout(150);
    const ms = Date.now() - t0;
    await page.mouse.move(1270, 710);
    const m = await page.evaluate(() => { const e = document.getElementById('main'); return { sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight }; });
    const slug = s.replace(/[^A-Za-z]+/g, '').toLowerCase();
    await ctx.shot(`view-${view.toLowerCase()}-${slug}`);
    out.push(`${view} ${s}: ${ms}ms, hscroll=${m.sw > m.cw ? m.sw + '/' + m.cw : 'no'}, pages=${(m.sh / m.ch).toFixed(1)}`);
  }
}
return out.join('\n');
