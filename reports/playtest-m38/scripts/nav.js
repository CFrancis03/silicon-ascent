ctx.go = async (name) => { await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name, exact: true }).click(); await page.waitForTimeout(800); await page.mouse.move(1270, 710); };
return 'ok';
