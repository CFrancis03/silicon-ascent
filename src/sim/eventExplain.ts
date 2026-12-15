// Display-only previews of what an event choice will do (M24 F4): computed before -> after values for the
// subject product, relative changes written as multipliers, durations of timed effects, and the list of
// timed effects currently running. Pure; mirrors `applyEventEffect` in events.ts without changing it.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { dateOfTick } from './calendar';
import { runDifficulty } from './easeIn';
import { bestLiveProduct, cashBaseAmount, eventById, modifierHarmful, rivalTargets, transferableTech } from './events';
import type { ReadCtx } from './events';
import { fmtMoney, fmtNum, fmtPct } from './figures';
import { hasBoard, pressureMult } from './finance';

/** Percent with one decimal under 10%, so a small relative change (1% x1.3) doesn't read as no change. */
const pctSmall = (frac: number): string => fmtPct(frac, frac < 0.1 ? 1 : 0);
import { isLiveStage, isUserStock } from './products';
import { ROLES } from './types';
import type { EventEffect, EventParams, GameState, ModifierKey, ProductState, Role, TechNode } from './types';

/** Weeks a morale shock takes to mostly fade (BALANCE.economy.moraleLerp 0.15 per week: 0.85^12 = 14% left). Display text only. */
export const MORALE_FADE_WEEKS = 12;

function ctxOf(state: GameState, ctx?: ReadCtx): ReadCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

const LABELS: Partial<Record<ModifierKey, string>> = {
  unitCost: 'Unit costs',
  outageChance: 'Outage chance',
  priceSensitivity: 'Buyer price sensitivity',
  moraleTarget: 'Morale target',
  salaryCost: 'Salary costs',
  marketingEff: 'Marketing effect',
  salesEff: 'Sales effect',
  churn: 'User churn',
  breachChance: 'Breach chance',
  devSpeed: 'Development speed',
  researchCost: 'Research cost',
  quitChance: 'Quit chance',
  interestRate: 'Interest rates',
  fundingValuation: 'Funding valuations',
  hiringCost: 'Hiring costs',
  rentCost: 'Rent',
  obsolescence: 'Obsolescence',
};

export function modifierLabel(key: ModifierKey): string {
  const known = LABELS[key];
  if (known) return known;
  const words = key.replace(/([A-Z])/g, ' $1').replace(/\./g, ' ').toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "x1.3" for a multiplier, "+5" / "-5" for an addition. */
export function modifierValueText(op: 'add' | 'mul', value: number): string {
  if (op === 'mul') return `x${fmtNum(value, 2).replace(/\.?0+$/, '')}`;
  return `${value >= 0 ? '+' : ''}${fmtNum(value, 2).replace(/\.?0+$/, '')}`;
}

const rel = (frac: number): string => `x${fmtNum(1 + frac, 2).replace(/\.?0+$/, '')} of current`;

function productsHit(state: GameState, who: 'subject' | 'best' | 'all', productId: string | null): ProductState[] {
  const best = who === 'best' ? bestLiveProduct(state) : null;
  return state.products.filter((p) => isLiveStage(p.stage) && (who === 'all' || (who === 'best' ? p === best : p.id === productId)));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function monthYear(tick: number, ctx: ReadCtx): string {
  const d = dateOfTick(tick, ctx.balance.time.epoch);
  return `${MONTHS[d.month - 1] ?? ''} ${String(d.year)}`;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${String(n)} ${n === 1 ? one : many}`;

/** Your live products that sell a category or use a component the node unlocks. */
function productsOnTech(state: GameState, node: TechNode): ProductState[] {
  const cats = new Set<string>();
  const comps = new Set<string>();
  for (const x of node.effects) {
    if (x.kind === 'unlockCategory') cats.add(x.categoryId);
    else if (x.kind === 'unlockComponent') comps.add(x.componentId);
  }
  return state.products.filter((p) => isLiveStage(p.stage) && (cats.has(p.categoryId) || p.componentIds.some((c) => comps.has(c))));
}

/** "7 ops, 3 engineers" (most first). */
function roleMix(roles: readonly Role[]): string {
  const n = new Map<Role, number>();
  for (const r of roles) n.set(r, (n.get(r) ?? 0) + 1);
  return ROLES.filter((r) => n.has(r))
    .sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0))
    .map((r) => `${String(n.get(r))} ${r === 'ops' || r === 'sales' || r === 'support' || r === 'marketing' ? r : `${r}${(n.get(r) ?? 0) === 1 ? '' : 's'}`}`)
    .join(', ');
}

function previewEffect(state: GameState, e: EventEffect, params: Readonly<EventParams>, ctx: ReadCtx, prefix: string, out: string[]): void {
  const productId = params.productId;
  const sev = ctx.diff.eventSeverityMult;
  const harm = (v: number, harmful: boolean): number => (harmful ? v * sev : v);
  const K = ctx.balance.market;
  const P = ctx.balance.products;
  switch (e.kind) {
    case 'product': {
      const hit = productsHit(state, e.who, productId);
      if (hit.length === 0) {
        out.push(`${prefix}No live product to change.`);
        return;
      }
      for (const p of hit.slice(0, 3)) {
        const tag = hit.length > 1 ? `${p.name}: ` : '';
        if (e.awarenessFrac !== 0) {
          const f = harm(e.awarenessFrac, e.awarenessFrac < 0);
          const after = Math.min(1, Math.max(K.awarenessMin, p.awareness * (1 + f)));
          out.push(`${prefix}${tag}Awareness ${pctSmall(p.awareness)} -> ${pctSmall(after)} (${rel(f)})`);
        }
        if (e.usersFrac !== 0) {
          if (!isUserStock(p.businessModel)) {
            out.push(`${prefix}${tag}Users: none, this product sells units, so the users part does nothing`);
          } else {
            const f = harm(e.usersFrac, e.usersFrac < 0);
            out.push(`${prefix}${tag}Users ${fmtNum(p.users, 1)} -> ${fmtNum(Math.max(0, p.users * (1 + Math.max(-1, f))), 1)} (${rel(f)})`);
          }
        }
        if (e.quality !== 0) {
          const after = Math.min(P.qualityMax, Math.max(P.qualityMin, p.quality + harm(e.quality, e.quality < 0)));
          out.push(`${prefix}${tag}Quality ${fmtNum(p.quality, 0)} -> ${fmtNum(after, 0)}`);
        }
        if (e.freshness !== 0) {
          const after = Math.min(1, Math.max(0, p.freshness + harm(e.freshness, e.freshness < 0)));
          out.push(`${prefix}${tag}Freshness ${fmtPct(p.freshness)} -> ${fmtPct(after)} (points, not a multiplier)`);
        }
      }
      if (hit.length > 3) out.push(`${prefix}...and ${String(hit.length - 3)} more products`);
      return;
    }
    case 'modifier': {
      let value = e.value;
      if (modifierHarmful(e.key, e.op, e.value)) value = e.op === 'mul' ? 1 + (e.value - 1) * sev : e.value * sev;
      out.push(`${prefix}${modifierLabel(e.key)} ${modifierValueText(e.op, value)} for ${String(e.weeks)} weeks`);
      return;
    }
    case 'staff': {
      const d = harm(e.delta, e.field === 'burnout' ? e.delta > 0 : e.delta < 0);
      const who = e.who === 'all' ? 'all staff' : 'the person involved';
      const sign = d >= 0 ? '+' : '';
      if (e.field === 'morale') out.push(`${prefix}Morale ${sign}${fmtNum(d, 1)} for ${who} now; fades back to its target over ~${String(MORALE_FADE_WEEKS)} weeks`);
      else out.push(`${prefix}${e.field.charAt(0).toUpperCase()}${e.field.slice(1)} ${sign}${fmtNum(d, 1)} for ${who}`);
      return;
    }
    case 'morale': {
      const d = harm(e.delta, e.delta < 0);
      out.push(`${prefix}Team morale target ${d >= 0 ? '+' : ''}${fmtNum(d, 1)}, fading over ~${String(Math.round(Math.log(0.5) / Math.log(ctx.balance.economy.winsLossesDecay)))} weeks (half-life)`);
      return;
    }
    case 'chance': {
      const pct = fmtPct(Math.min(1, Math.max(0, e.p)));
      const sub: string[] = [];
      for (const x of e.then) previewEffect(state, x, params, ctx, `${prefix}${pct} chance: `, sub);
      for (const x of e.else) previewEffect(state, x, params, ctx, `${prefix}otherwise: `, sub);
      out.push(...sub);
      return;
    }
    case 'equity': {
      // severityScaled (financeLink.ts): selling equity (delta < 0) is harmful and scaled.
      const F = ctx.balance.finance;
      const d = e.delta < 0 ? e.delta * sev : e.delta;
      const before = state.finance.founderEquity;
      const after = Math.min(1, Math.max(0, before + d));
      const value = Math.abs(after - before) * state.finance.valuation;
      const what = after < before ? 'sold' : 'bought back';
      let line = `${prefix}Founder equity ${fmtPct(before, 1)} -> ${fmtPct(after, 1)} (${fmtPct(Math.abs(after - before), 1)} ${what}, worth about ${fmtMoney(value)} at today's ${fmtMoney(state.finance.valuation)} valuation)`;
      if (before >= F.controlEquity && after < F.controlEquity) line += `; below ${fmtPct(F.controlEquity)} the board can fire you at full pressure`;
      out.push(line);
      return;
    }
    case 'boardPressure': {
      const F = ctx.balance.finance;
      const bp = state.finance.boardPressure;
      if (e.delta > 0 && !hasBoard(state.finance)) {
        out.push(`${prefix}Board pressure: none, you have no board yet (it comes with your first funding round or an IPO)`);
        return;
      }
      const after = e.delta > 0 ? Math.min(F.maxPressure, bp + e.delta * sev * pressureMult(state, ctx.diff)) : Math.max(0, bp + e.delta);
      if (fmtNum(after, 0) === fmtNum(bp, 0)) {
        const why = e.delta < 0 ? 'already at the floor' : 'already at the maximum';
        out.push(`${prefix}Board pressure stays at ${fmtNum(bp, 0)} of ${String(F.maxPressure)} (${why})`);
        return;
      }
      out.push(`${prefix}Board pressure ${fmtNum(bp, 0)} -> ${fmtNum(after, 0)} of ${String(F.maxPressure)} (at ${String(F.maxPressure)} the board fires you if you hold under ${fmtPct(F.controlEquity)})`);
      return;
    }
    case 'investorTarget': {
      const W = ctx.balance.time.weeksPerYear;
      const now = state.finance.revenueEma * W;
      const target = now * e.revenueMult;
      const due = state.tick + e.weeks;
      const miss = ctx.balance.finance.targetMissPressure;
      out.push(
        `${prefix}New investor target: ${fmtMoney(target)}/yr revenue by ${monthYear(due, ctx)} (${plural(e.weeks, 'week')}; now ${fmtMoney(now)}/yr, x${fmtNum(e.revenueMult, 2).replace(/\.?0+$/, '')}). Missing it adds up to ${String(miss)} board pressure and costs investor reputation`,
      );
      return;
    }
    case 'rival': {
      const targets = rivalTargets(state, e.who, params);
      const names = targets.map((id) => state.rivals.find((r) => r.id === id)?.name ?? id);
      if (targets.length === 0) {
        out.push(`${prefix}No rival to affect.`);
        return;
      }
      const who = names.length > 2 ? `${plural(names.length, 'rival')}` : names.join(' and ');
      if (e.cashFrac !== 0) {
        const f = e.cashFrac > 0 ? e.cashFrac * sev : e.cashFrac;
        out.push(`${prefix}${who}: cash ${rel(f)}`);
      }
      if (e.grudge !== 0) {
        const g = e.grudge > 0 ? e.grudge * sev : e.grudge;
        out.push(`${prefix}${who}: grudge against you ${g > 0 ? '+' : ''}${fmtNum(g, 1)}${g > 0 ? ' (more likely to target you)' : ''}`);
      }
      if (e.giveTech > 0) {
        for (let i = 0; i < targets.length; i++) {
          const nodes = transferableTech(state, targets[i] as string, ctx.data).slice(0, e.giveTech);
          if (nodes.length === 0) {
            out.push(`${prefix}${names[i] ?? ''} gains no technology (you have none they lack)`);
            continue;
          }
          for (const n of nodes) {
            const uses = productsOnTech(state, n);
            const tail = uses.length > 0 ? ` (${plural(uses.length, 'live product')} of yours ${uses.length === 1 ? 'is' : 'are'} built on it: ${uses.slice(0, 3).map((p) => p.name).join(', ')})` : '';
            out.push(`${prefix}${names[i] ?? ''} gains your technology "${n.name}"${tail}`);
          }
        }
      }
      return;
    }
    case 'layoff': {
      const E = ctx.balance.economy;
      const frac = Math.min(1, Math.max(0, e.frac * sev));
      const pool = state.company.staff.filter((x) => !x.isFounder);
      const n = frac > 0 ? Math.min(pool.length, Math.ceil(frac * pool.length)) : 0;
      if (n === 0) {
        out.push(`${prefix}Layoff: nobody to lay off`);
        return;
      }
      // Same pick as events.ts `layoff`: the lowest-skill non-founders.
      const gone = pool.slice().sort((a, b) => a.skill - b.skill || (a.id < b.id ? -1 : 1)).slice(0, n);
      let severance = 0;
      let salaries = 0;
      for (const x of gone) {
        severance += E.severanceWeeks * x.salary;
        salaries += x.salary;
      }
      const who = n <= 3 ? `${gone.map((x) => `${x.name} (${x.role})`).join(', ')}` : roleMix(gone.map((x) => x.role));
      out.push(
        `${prefix}Lays off ${String(n)} of ${String(pool.length)} staff, lowest skill first: ${who}. Severance ${fmtMoney(severance)} now; saves ${fmtMoney(salaries)}/wk in salaries; everyone left: morale -${fmtNum(E.fireMoraleHit, 0)}, loyalty -${fmtNum(E.fireLoyaltyHit, 0)}`,
      );
      return;
    }
    default:
      return;
  }
}

function flatCash(effects: readonly EventEffect[], out: Extract<EventEffect, { kind: 'cash' }>[]): void {
  for (const e of effects) {
    if (e.kind === 'cash' && e.base === 'flat') out.push(e);
    else if (e.kind === 'chance') {
      flatCash(e.then, out);
      flatCash(e.else, out);
    }
  }
}

function equitySales(effects: readonly EventEffect[], out: Extract<EventEffect, { kind: 'equity' }>[]): void {
  for (const e of effects) {
    if (e.kind === 'equity' && e.delta < 0) out.push(e);
    else if (e.kind === 'chance') {
      equitySales(e.then, out);
      equitySales(e.else, out);
    }
  }
}

/** "equity -2%" in event text (the figure is the content's delta, before event severity). */
const EQUITY_FIGURE = /(equity\s+)([-\u2212])(\d+(?:\.\d+)?)%/gi;

const FIGURE = /([+\-\u2212]?)\$?(\d+(?:\.\d+)?)([kM])\b/g;

/**
 * M23 / L17: the content writes flat cash amounts in garage-era money ("Cash -40k"), but the effect applies them
 * x eraScale and harmful ones x event severity. Rewrites each such figure in `text` to the amount really applied
 * ("Cash -$600k"), so the text matches the computed [bracket]. Figures that match no flat cash effect are left.
 * Equity sold ("founder equity -2%") is rewritten the same way when event severity scales it (Hard, Brutal).
 */
export function scaleTextFigures(text: string, effects: readonly EventEffect[], state: GameState, params: Readonly<EventParams>, ctx?: ReadCtx): string {
  const flats: Extract<EventEffect, { kind: 'cash' }>[] = [];
  flatCash(effects, flats);
  const sales: Extract<EventEffect, { kind: 'equity' }>[] = [];
  equitySales(effects, sales);
  if (flats.length === 0 && sales.length === 0) return text;
  const c = ctxOf(state, ctx);
  const sev = c.diff.eventSeverityMult;
  if (sales.length > 0 && Math.abs(sev - 1) > 1e-9) {
    // Equity sold by an event is a harmful effect and scaled by event severity, like the preview line.
    const left = sales.map((e) => ({ pct: -e.delta * 100, done: false }));
    text = text.replace(EQUITY_FIGURE, (m: string, lead: string, sign: string, num: string) => {
      const hit = left.find((t) => !t.done && Math.abs(t.pct - Number(num)) < 1e-6);
      if (!hit) return m;
      hit.done = true;
      return `${lead}${sign}${fmtNum(hit.pct * sev, 1).replace(/\.0$/, '')}%`;
    });
  }
  if (flats.length === 0) return text;
  const todo = flats.map((e) => {
    const v = cashBaseAmount(state, 'flat', e.value, params, c);
    return { raw: Math.abs(e.value), neg: e.value < 0, scaled: Math.abs(v < 0 ? v * c.diff.eventSeverityMult : v), done: false };
  });
  return text.replace(FIGURE, (m: string, sign: string, num: string, unit: string) => {
    const amount = Number(num) * (unit === 'M' ? 1e6 : 1e3);
    const neg = sign === '-' || sign === '\u2212';
    const hit = todo.find((t) => !t.done && Math.abs(t.raw - amount) < 1e-6 && (sign === '' || neg === t.neg));
    if (!hit || Math.abs(hit.scaled - hit.raw) < 0.5) return m;
    hit.done = true;
    return `${sign}${fmtMoney(hit.scaled)}`;
  });
}

/** Computed effect lines per choice of the pending event (empty list = nothing computed beyond the text). */
export function pendingEventPreviews(state: GameState, ctx?: ReadCtx): string[][] {
  const p = state.events.pending;
  if (!p) return [];
  const c = ctxOf(state, ctx);
  const def = eventById(c.data, p.eventId);
  if (!def) return [];
  return def.choices.map((ch) => {
    const out: string[] = [];
    for (const e of ch.effects) previewEffect(state, e, p.params, c, '', out);
    return out;
  });
}

export interface ActiveEffectView {
  eventId: string;
  title: string;
  key: ModifierKey;
  label: string;
  /** "x1.3" or "+5". */
  valueText: string;
  weeksLeft: number;
}

/** Timed event effects still running (state.events.activeMods), soonest to end first. */
export function activeEffects(state: GameState, data = gameData): ActiveEffectView[] {
  return state.events.activeMods
    .map((m) => ({
      eventId: m.eventId,
      title: eventById(data, m.eventId)?.title ?? m.eventId,
      key: m.key,
      label: modifierLabel(m.key),
      valueText: modifierValueText(m.op, m.value),
      weeksLeft: Math.max(0, m.untilTick - state.tick),
    }))
    .sort((a, b) => a.weeksLeft - b.weeksLeft);
}
