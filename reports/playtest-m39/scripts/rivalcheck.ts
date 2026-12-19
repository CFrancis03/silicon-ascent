// Prints each rival's last-week revenue, product count and RP for a save envelope (checks the "clone rivals" finding).
import { readFileSync } from 'node:fs';
import { deserialize } from '../../../src/sim';
const env = JSON.parse(readFileSync(process.argv[2] ?? '', 'utf8')) as { data: string };
const g = deserialize(env.data);
for (const r of g.rivals as unknown as Array<Record<string, unknown>>) {
  const prods = g.products.filter((p) => JSON.stringify(p).includes(`"${String(r.id)}"`));
  const rev = prods.reduce((a, p) => a + ((p as unknown as { last: { revenue: number } }).last?.revenue ?? 0), 0);
  console.log(String(r.name).padEnd(28), String(r.archetype ?? '').padEnd(14), 'products', prods.length, 'rev/wk', Math.round(rev), 'revenueEma', Math.round(Number(r.revenueEma ?? 0)), 'cash', Math.round(Number(r.cash ?? 0)), 'status', r.status ?? r.alive);
}
