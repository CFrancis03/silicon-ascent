// Break-the-game probe: start a run on the given difficulty index (0 Story .. 3 Brutal) and sell the company in week 0.
const diff = ctx.arg ?? 3;
await page.goto(ctx.BASE); await page.waitForTimeout(1000);
await page.locator('input[name=difficulty]').nth(diff).check({ force: true });
await page.getByRole('button', { name: 'Start company' }).click(); await page.waitForTimeout(1000);
await ctx.go('Finance');
await page.getByRole('button', { name: 'Solicit buyout' }).click(); await page.waitForTimeout(300);
let c = page.locator('#main').getByRole('button', { name: /^Confirm/ }); if (await c.count()) await c.first().click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Accept buyout' }).click(); await page.waitForTimeout(300);
c = page.locator('#main').getByRole('button', { name: /^Confirm/ }); if (await c.count()) await c.first().click();
await page.waitForTimeout(1200);
const t = await ctx.main();
return t.split('\n').slice(0, 4).join(' | ') + ' || ' + (t.match(/TOTAL SCORE\n[\d,]+/)?.[0] ?? '') + ' || ' + (t.match(/LP earned[^\n]*/)?.[0] ?? '') + ' || ' + (t.match(/PERSONAL BESTS[\s\S]{0,160}/)?.[0] ?? '').replace(/\n/g, ' ');
