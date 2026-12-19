// ctx.auto(maxSec, opts): runs at 4x; logs and resolves events (best bracketed cash value, avoiding big rep/morale hits),
// continues year and era cards (logging them). Stops at maxSec or when opts.stopOn matches a modal.
const fs = await import('node:fs');
ctx.LOGF = ctx.LOGF || '/home/user/wt-playtest2/reports/playtest-m39/events-log.txt';
ctx.money = (s) => { const m = /([+-])\$([\d.]+)([kMBT]?)/.exec(s); if (!m) return 0; const mul = { '': 1, k: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[3]]; return (m[1] === '-' ? -1 : 1) * parseFloat(m[2]) * mul; };
ctx.pickEvent = async () => {
  const d = page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
  const btns = d.locator('.offer-choice button:not([disabled])');
  const n = await btns.count();
  if (!n) return null;
  let best = 0, bestScore = -Infinity; const texts = [];
  for (let i = 0; i < n; i++) {
    const t = (await btns.nth(i).innerText()).replace(/\n+/g, ' ');
    texts.push(t);
    const br = /\[([+-]\$[\d.]+[kMBT]?)\]/.exec(t);
    let sc = br ? ctx.money(br[1]) : 0;
    if (/reputation -\d{2}|reputation [\d.]+ -> [\d.]+.*-1\d|Morale -1\d|game over|fired/i.test(t)) sc -= 5e5;
    if (/Burnout \+1\d/.test(t)) sc -= 2e4;
    if (sc > bestScore) { bestScore = sc; best = i; }
  }
  await btns.nth(best).click(); await page.waitForTimeout(250);
  return { texts, best };
};
ctx.auto = async (maxSec = 60, opts = {}) => {
  const t0 = Date.now(); const out = [];
  await ctx.tip();
  while (Date.now() - t0 < maxSec * 1000) {
    let m = await ctx.modal();
    if (!m) {
      await ctx.speed('4x');
      while (!m && Date.now() - t0 < maxSec * 1000) {
        await page.waitForTimeout(400); m = await ctx.modal();
        const paused = await page.getByRole('group', { name: 'Game speed' }).getByRole('button', { name: 'Pause' }).getAttribute('aria-pressed');
        if (!m && paused === 'true') { const st = await ctx.state(); out.push('SELF-PAUSED ' + st + ' :: ' + (await page.locator('header').innerText()).slice(0, 200).replace(/\n+/g, ' ')); const ended = /Run over/.test(st); if (opts.respectPause !== false || ended) return out.join('\n'); }
      }
    }
    if (!m) break;
    const st = (await ctx.state()).split(' | ').slice(0, 6).join(' ');
    if (opts.stopOn && opts.stopOn.test(m)) { out.push(`STOP ${st}: ${m.slice(0, 300)}`); return out.join('\n'); }
    if (/^(ERA-CARD|YEAR-CARD)/.test(m)) { fs.appendFileSync(ctx.LOGF, `${st}\n${m}\n\n`); out.push(`${st} ${m.slice(0, 160)}`); await ctx.cont(); continue; }
    const r = await ctx.pickEvent();
    if (!r) { out.push(`STUCK modal ${st}: ${m.slice(0, 400)}`); return out.join('\n'); }
    fs.appendFileSync(ctx.LOGF, `${st}\n${m}\n=> picked ${r.best + 1}\n\n`);
    out.push(`${st} EVENT ${m.split(' | ')[0].slice(0, 80)} => ${r.best + 1}`);
    await ctx.tip();
  }
  await ctx.speed('Pause').catch(() => {});
  out.push(`END ${await ctx.state()} goal: ${await ctx.goal()}`);
  return out.join('\n');
};
return 'auto ready';
