// ctx.cycle(sec, hireRe, n): hire matching candidates, then auto-run.
ctx.cycle = async (sec = 90, hireRe = /Researcher|Designer/, n = 3) => {
  const h = hireRe ? await ctx.hire(hireRe, n) : [];
  const a = await ctx.auto(sec);
  return 'HIRED ' + JSON.stringify(h) + '\n' + a;
};
return 'cycle ready';
