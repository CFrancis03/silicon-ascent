// Display-only previews of what an event choice will do (M24 F4): computed before -> after values for the
// subject product, relative changes written as multipliers, durations of timed effects, and the list of
// timed effects currently running. Pure; mirrors `applyEventEffect` in events.ts without changing it.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { runDifficulty } from './easeIn';
import { bestLiveProduct, eventById, modifierHarmful } from './events';
import type { ReadCtx } from './events';
import { fmtNum, fmtPct } from './figures';

/** Percent with one decimal under 10%, so a small relative change (1% x1.3) doesn't read as no change. */
const pctSmall = (frac: number): string => fmtPct(frac, frac < 0.1 ? 1 : 0);
import { isLiveStage, isUserStock } from './products';
import type { EventEffect, GameState, ModifierKey, ProductState } from './types';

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

function previewEffect(state: GameState, e: EventEffect, productId: string | null, ctx: ReadCtx, prefix: string, out: string[]): void {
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
      for (const x of e.then) previewEffect(state, x, productId, ctx, `${prefix}${pct} chance: `, sub);
      for (const x of e.else) previewEffect(state, x, productId, ctx, `${prefix}otherwise: `, sub);
      out.push(...sub);
      return;
    }
    default:
      return;
  }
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
    for (const e of ch.effects) previewEffect(state, e, p.params.productId, c, '', out);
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
