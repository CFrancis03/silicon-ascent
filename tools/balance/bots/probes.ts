// Probe bots (docs/specs/bots.md §5): StrategyBot variants with modules disabled or replaced, each testing one
// degenerate strategy. Excluded from the strategy requirements; any probe winning ≥ 5% on Hard fails
// "No single dominant strategy".
import { designOptions, poachQuote } from '../../../src/sim';
import type { ComponentOption, ProductDesign, Role } from '../../../src/sim';
import { canAfford } from './common';
import { tryHire } from './people';
import { FRAMEWORK } from './policy';
import type { ProductIntent } from './policy';
import { isLive } from './products';
import { money } from './runtime';
import type { Runtime, StrategyConfig } from './runtime';

/**
 * probe-spam: every 4 weeks, the cheapest valid design in every (category, segment) pool, in rush mode, until the
 * product cap; then retire the worst earner to make room.
 */
export function spamModule(rt: Runtime): void {
  const ctx = rt.turn.ctx;
  const cap = rt.cfg.maxProducts ?? ctx.balance.products.maxProducts;
  const active = (): number => rt.turn.state.products.filter((p) => p.stage !== 'retired').length;
  if (active() >= cap) {
    const worst = rt.turn.state.products
      .filter((p) => isLive(p) && p.launchedTick !== null && rt.turn.state.tick - p.launchedTick >= 13)
      .sort((a, b) => (rt.mem.products[a.id]?.revEma ?? 0) - (rt.mem.products[b.id]?.revEma ?? 0) || (a.id < b.id ? -1 : 1))[0];
    if (worst) rt.turn.push({ type: 'retireProduct', productId: worst.id });
    return;
  }
  const cheapest = (list: readonly ComponentOption[]): ComponentOption | null =>
    [...list].sort((a, b) => a.unitCost - b.unitCost || a.difficulty - b.difficulty || (a.id < b.id ? -1 : 1))[0] ?? null;
  for (const opts of designOptions(rt.turn.state, ctx)) {
    if (!opts.available) continue;
    const model = opts.businessModels.find((m) => m.unlocked)?.model;
    if (!model) continue;
    const comps: string[] = [];
    let ok = true;
    for (const slot of opts.slots) {
      if (!slot.required) continue;
      const c = cheapest(slot.components);
      if (!c) ok = false;
      else comps.push(c.id);
    }
    if (!ok) continue;
    const platformId = opts.platforms === null ? null : (opts.platforms[0]?.id ?? undefined);
    if (platformId === undefined) continue;
    for (const seg of opts.segments) {
      if (active() >= cap) return;
      if (!seg.targetable || !seg.buysCategory) continue;
      const s = rt.turn.state;
      if (s.products.some((p) => p.stage !== 'retired' && p.categoryId === opts.id && p.targetSegmentId === seg.id)) continue;
      const engineer = s.company.staff.find((e) => e.role === 'engineer' && (e.assignment.kind !== 'product' || !s.products.some((p) => p.id === (e.assignment as { productId: string }).productId && p.stage === 'development')));
      const design: ProductDesign = {
        name: `${opts.id} ${seg.id}`.slice(0, 40),
        categoryId: opts.id,
        componentIds: comps,
        qualityTarget: ctx.balance.products.qualityTargetMin,
        price: model === 'ads' ? 0 : opts.refPrice,
        businessModel: model,
        targetSegmentId: seg.id,
        marketingBudget: 0,
        platformId,
        devMode: 'rush',
      };
      rt.turn.push({ type: 'designProduct', design, team: engineer ? [engineer.id] : null });
    }
  }
}

/** probe-poach: headhunt a researcher (or engineer) from every rival whenever allowed and affordable, then hire them. */
export function poachModule(rt: Runtime): void {
  const ctx = rt.turn.ctx;
  for (const r of rt.turn.state.rivals) {
    if (r.status !== 'active') continue;
    for (const role of ['researcher', 'engineer'] as const satisfies readonly Role[]) {
      const q = poachQuote(rt.turn.state, r.id, role, ctx);
      if (q.blocked !== null) continue;
      if (!canAfford(money(rt), q.askSalary, q.fee * 2, rt.P.minRunway / 2, rt.P.bufferWeeks / 2)) continue;
      const before = new Set(rt.turn.state.company.candidates.map((c) => c.id));
      if (!rt.turn.push({ type: 'poachFromRival', rivalId: r.id, role })) continue;
      rt.mem.lastPoachTick = rt.turn.state.tick;
      const cand = rt.turn.state.company.candidates.find((c) => !before.has(c.id));
      if (cand) tryHire(rt, cand, rt.P.minRunway / 2);
      break;
    }
  }
}

const GARAGE_PLAN: readonly ProductIntent[] = [
  { category: 'kit_computer', segments: ['hobbyist'], minPhase: 0, models: ['oneTime'], strategic: false, host: null, variants: null },
];

const base = (id: string, name: string, description: string): StrategyConfig => ({
  id,
  name,
  description,
  kind: 'probe',
  strategy: 'hardware',
  modules: { research: true, hiring: true, products: true, capacity: true, finance: true, events: true, poach: false },
  maxStaff: null,
  maxProducts: null,
  productPlan: null,
});

/** The probe configs (§5), plus probe-poach (M4 review: poachFromRival pipeline as an exploit risk). */
export const PROBE_CONFIGS: readonly StrategyConfig[] = [
  {
    ...base('probe-garage', 'Probe: garage forever', 'One kit computer, founder only, never raises.'),
    modules: { research: true, hiring: false, products: true, capacity: false, finance: false, events: true, poach: false },
    maxStaff: 1,
    maxProducts: 1,
    productPlan: GARAGE_PLAN,
  },
  {
    ...base('probe-notree', 'Probe: ignore the tree', 'The hardware bot with research disabled (starting nodes only).'),
    modules: { research: false, hiring: true, products: true, capacity: true, finance: true, events: true, poach: false },
  },
  {
    ...base('probe-spam', 'Probe: product spam', 'Ships the cheapest valid design into every pool every 4 weeks in rush mode; retires the worst at the cap.'),
    modules: { research: true, hiring: true, products: 'spam', capacity: true, finance: true, events: true, poach: false },
  },
  {
    ...base('probe-money', 'Probe: money loops', 'Raises every round at max, borrows to the limit, IPOs at once, buys back stock; one product.'),
    modules: { research: true, hiring: true, products: true, capacity: true, finance: 'money', events: true, poach: false },
    maxProducts: 1,
    productPlan: GARAGE_PLAN,
  },
  {
    ...base('probe-poach', 'Probe: poach pipeline', 'The hardware bot plus a headhunt from every rival whenever the cooldown and cash allow.'),
    modules: { research: true, hiring: true, products: true, capacity: true, finance: true, events: true, poach: true },
    // The whole hardware bot plus headhunting: it passes the probe gate when it wins well below the hardware bot.
    parent: 'hardware',
  },
];

export { FRAMEWORK };
