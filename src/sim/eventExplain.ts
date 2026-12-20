// Display-only previews of what an event choice will do (M24 F4): computed before -> after values for the
// subject product, relative changes written as multipliers, durations of timed effects, and the list of
// timed effects currently running. Pure; mirrors `applyEventEffect` in events.ts without changing it.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { dateOfTick } from './calendar';
import { runDifficulty } from './easeIn';
import { cashEffectAmount, eventBurn, eventById, eventRevenueBase, eventProductsHit, modifierHarmful, rivalTargets, rollOdds, transferableTech, unitUsersCash } from './events';
import type { ReadCtx, RollOdds } from './events';
import { boardDeltaApplied, fillTokens } from './eventText';
import { fmtMoney, fmtNum, fmtPct } from './figures';

/** Percent with one decimal under 10%, so a small relative change (1% x1.3) doesn't read as no change. */
const pctSmall = (frac: number): string => fmtPct(frac, frac < 0.1 ? 1 : 0);
import { isLiveStage, isUserStock } from './products';
import { DISCIPLINES, ROLES } from './types';
import type { EventEffect, EventParams, GameState, ModifierKey, ProductState, Role, StatKey, TechNode } from './types';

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
  softwareRevenueShare: 'Software revenue kept',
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

/** "1 week", "1.5 weeks", "3 weeks". */
const weeksText = (n: number): string => `${fmtNum(n, 1).replace(/\.0$/, '')} ${n === 1 ? 'week' : 'weeks'}`;

const rel = (frac: number): string => `×${fmtNum(1 + frac, 2).replace(/\.?0+$/, '')} of current`;

const productsHit = eventProductsHit;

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

/** What a roll's stat bonus reads, in words ("your consumer reputation"). */
const STAT_WORDS: Partial<Record<StatKey, string>> = {
  repConsumer: 'your consumer reputation',
  repEnterprise: 'your enterprise reputation',
  repInvestor: 'your investor reputation',
  subjectLoyalty: 'their loyalty',
  subjectSkill: 'their skill',
  moraleAvg: 'team morale',
  stars: 'your star staff',
};

export function statWords(stat: StatKey): string {
  return STAT_WORDS[stat] ?? `your ${stat.replace(/([A-Z])/g, ' $1').toLowerCase().trim()}`;
}

const wholePct = (frac: number): number => Math.round(frac * 100);

/**
 * "66% chance (55% base, +11 points for your consumer reputation)" for a roll whose stat bonus moves the shown percent,
 * else "55% chance". The percent is the one the roll uses and the log reports (`the 66% roll`).
 */
export function chanceText(o: RollOdds): string {
  const p = wholePct(o.p);
  const base = wholePct(o.base);
  if (o.stat === null || p === base) return `${String(p)}% chance`;
  const d = p - base;
  return `${String(p)}% chance (${String(base)}% base, ${d > 0 ? '+' : '-'}${String(Math.abs(d))} points for ${statWords(o.stat)})`;
}

function* rollsIn(effects: readonly EventEffect[]): Generator<Extract<EventEffect, { kind: 'chance' }>> {
  for (const e of effects) {
    if (e.kind !== 'chance') continue;
    yield e;
    yield* rollsIn([...e.then, ...e.else]);
  }
}

/** The odds of every roll in `effects` (nested rolls included, in order), as the rolls will use them now. */
export function choiceOdds(state: GameState, effects: readonly EventEffect[], params: Readonly<EventParams>, ctx?: ReadCtx): RollOdds[] {
  const c = ctxOf(state, ctx);
  return [...rollsIn(effects)].map((e) => rollOdds(state, e, c, params));
}

/** The odds of every roll per choice of the pending event (empty lists for choices without one). */
export function pendingEventOdds(state: GameState, ctx?: ReadCtx): RollOdds[][] {
  const p = state.events.pending;
  if (!p) return [];
  const c = ctxOf(state, ctx);
  const def = eventById(c.data, p.eventId);
  if (!def) return [];
  return def.choices.map((ch) => choiceOdds(state, ch.effects, p.params, c));
}

/**
 * Choice text says a roll's base chance ("55% chance of a rave"); when a stat bonus moves it, the first "55% chance"
 * becomes the chance the roll uses: "66% chance (55% base, +11 points for your consumer reputation)" (playtest M38 #4).
 */
function withTrueOdds(text: string, effects: readonly EventEffect[], state: GameState, params: Readonly<EventParams>, ctx: ReadCtx): string {
  let out = text;
  for (const o of choiceOdds(state, effects, params, ctx)) {
    if (o.stat === null || wholePct(o.p) === wholePct(o.base)) continue;
    const said = `${String(wholePct(o.base))}% chance`;
    const at = out.indexOf(said);
    if (at >= 0) out = `${out.slice(0, at)}${chanceText(o)}${out.slice(at + said.length)}`;
  }
  return out;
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
            // M28 B6: a unit-sale product turns the users change into cash worth `unitUsersWeeks` of gross profit.
            const one = unitUsersCash(state, { ...e, who: 'subject' }, { ...params, productId: p.id }, ctx);
            const gp = Math.max(0, p.last.revenue - p.last.cogs);
            out.push(
              `${prefix}${tag}Users: this product sells units, so the change is cash: ${one >= 0 ? '+' : ''}${fmtMoney(one)} (${weeksText(ctx.balance.events.unitUsersWeeks)} of its ${fmtMoney(gp)}/wk gross profit)`,
            );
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
      out.push(`${prefix}${modifierLabel(e.key)} ${modifierValueText(e.op, value)} for ${weeksText(e.weeks)}`);
      if (e.key === 'networkEffect') {
        // M29 E13: which of your products this touches (platform categories only).
        const hit = state.products.filter((p) => isLiveStage(p.stage) && ctx.data.categories.find((c) => c.id === p.categoryId)?.isPlatform === true);
        out.push(
          hit.length === 0
            ? `${prefix}Affects platform products only, and you have none live, so nothing changes now`
            : `${prefix}Affects your platform products: ${hit.slice(0, 4).map((p) => p.name).join(', ')}${hit.length > 4 ? `, and ${String(hit.length - 4)} more` : ''}`,
        );
      }
      if (e.key === 'unitCost' && e.op === 'mul') {
        // M29 E8: what the multiplier is worth in money at today's volume (cost of goods of your live products).
        const cogs = state.products.filter((p) => isLiveStage(p.stage)).reduce((a, p) => a + p.last.cogs, 0);
        const d = cogs * (value - 1);
        if (cogs > 0 && d !== 0) out.push(`${prefix}About ${d > 0 ? '+' : '-'}${fmtMoney(Math.abs(d))}/wk on your ${fmtMoney(cogs)}/wk cost of goods at today's volume`);
      }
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
      // Playtest M38 #4: the chance the roll really uses (base + stat bonus), as the log reports it.
      const odds = chanceText(rollOdds(state, e, ctx, params));
      const sub: string[] = [];
      for (const x of e.then) previewEffect(state, x, params, ctx, `${prefix}${odds}: `, sub);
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
      const applied = boardDeltaApplied(state, e.delta, ctx);
      if (applied === null) {
        out.push(`${prefix}Board pressure: none, you have no board yet (it comes with your first funding round or an IPO)`);
        return;
      }
      const after = applied > 0 ? Math.min(F.maxPressure, bp + applied) : Math.max(0, bp + applied);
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
    case 'cash': {
      // Every cash effect gets its own dollar line (M29 E8), including the losing branch of a roll, and a flat amount at
      // the top level too (playtest M38 #8): the lines then add up to the [bracket] total.
      const v = cashEffectAmount(state, e, params, ctx);
      const applied = v < 0 ? v * sev : v;
      const n = Math.abs(e.value);
      const basis =
        e.base === 'weeklyRevenue'
          ? `${weeksText(n)} of revenue, ${fmtMoney(eventRevenueBase(state, params))}/wk`
          : e.base === 'weeklyBurn'
            ? `${weeksText(n)} of burn, ${fmtMoney(eventBurn(state.company))}/wk`
            : e.base === 'cash'
              ? `${fmtPct(n, 0)} of your cash`
              : e.base === 'param'
                ? `${fmtNum(n, 1).replace(/\.0$/, '')}x the amount at stake`
                : e.base === 'valuation'
                  ? `${fmtPct(n, 1)} of your ${fmtMoney(state.finance.valuation)} company value`
                  : 'a fixed amount, scaled to the era';
      out.push(`${prefix}Cash ${applied < 0 ? '-' : '+'}${fmtMoney(Math.abs(applied))} (${basis}${v < 0 && sev !== 1 ? `, difficulty x${fmtNum(sev, 2).replace(/\.?0+$/, '')}` : ''})`);
      return;
    }
    case 'reputation': {
      const d = harm(e.delta, e.delta < 0);
      const before = state.company.reputation[e.track];
      const after = Math.min(ctx.balance.economy.scaleMax, Math.max(0, before + d));
      out.push(`${prefix}${e.track.charAt(0).toUpperCase()}${e.track.slice(1)} reputation ${fmtNum(before, 0)} -> ${fmtNum(after, 0)}`);
      return;
    }
    case 'rp': {
      const weeks = harm(e.weeks, e.weeks < 0);
      let rpTotal = 0;
      for (const d of DISCIPLINES) if (e.discipline === 'all' || e.discipline === d) rpTotal += weeks * state.company.rpRate[d];
      const where = e.discipline === 'all' ? 'across all disciplines' : e.discipline;
      out.push(`${prefix}Research banks ${rpTotal >= 0 ? '+' : '-'}${fmtNum(Math.abs(rpTotal), 0)} RP (${weeksText(Math.abs(weeks))} of your ${where} output)`);
      return;
    }
    case 'researchProgress': {
      const id = state.research.active[0];
      const node = id === undefined ? undefined : ctx.data.techTree.find((n) => n.id === id);
      out.push(`${prefix}${node ? `"${node.name}" progress ${e.frac >= 0 ? '+' : ''}${fmtPct(harm(e.frac, e.frac < 0), 0)} of its cost` : 'No research under way to move'}`);
      return;
    }
    case 'loseStaff': {
      const R = ctx.balance.rivals;
      const pool = state.company.staff.filter((x) => !x.isFounder && (e.role === null || x.role === e.role));
      const to = e.toRival && params.rivalId !== null ? state.rivals.find((r) => r.id === params.rivalId && r.status === 'active') : undefined;
      const desc = (x: { name: string; role: string; skill: number; salary: number }): string => `${x.name} (${x.role}, skill ${fmtNum(x.skill, 0)}, ${fmtMoney(x.salary)}/wk)`;
      const boost = (x: { skill: number }): string => (to ? `; ${to.name} gets about +${fmtNum(R.poachRpGain * x.skill, 1)} RP/wk` : '');
      if (e.who === 'subject') {
        const x = pool.find((y) => y.id === params.employeeId);
        out.push(x ? `${prefix}${desc(x)} leaves${to ? ` for ${to.name}` : ''}${boost(x)}; their salary comes off the payroll` : `${prefix}Nobody to lose`);
      } else if (e.who === 'best') {
        const x = pool.slice().sort((a, b) => b.skill - a.skill)[0];
        out.push(x ? `${prefix}Your most skilled ${e.role ?? 'employee'} leaves: ${desc(x)}` : `${prefix}Nobody to lose`);
      } else {
        const n = Math.max(1, Math.round(e.count * sev));
        out.push(`${prefix}${plural(n, e.role ? `random ${e.role}` : 'random employee')} leave${n === 1 ? 's' : ''} (${plural(pool.length, 'candidate')} in the pool; chosen at resolve time)`);
      }
      return;
    }
    case 'salary': {
      const mult = e.base === 'current' && e.mult > 1 ? 1 + (e.mult - 1) * sev : e.mult;
      const pool = state.company.staff.filter((x) => !x.isFounder && (e.who === 'all' || x.id === params.employeeId));
      let before = 0;
      let after = 0;
      for (const x of pool) {
        before += x.salary;
        after += Math.max(0, (e.base === 'param' ? (params.amount ?? x.salary) : x.salary) * mult);
      }
      const who = e.who === 'all' ? `all ${plural(pool.length, 'employee')}` : (pool[0]?.name ?? 'the employee');
      out.push(`${prefix}Pay for ${who}: ${fmtMoney(before)}/wk -> ${fmtMoney(after)}/wk (${after >= before ? '+' : '-'}${fmtMoney(Math.abs(after - before))}/wk, ${fmtMoney(Math.abs(after - before) * ctx.balance.time.weeksPerYear)} a year)`);
      return;
    }
    default:
      return;
  }
}

/**
 * Fills the amount tokens of a choice text ("{cash:-40000}", "{users:-0.1}", "{mul:1.15}") with what the effects really
 * apply: era scale, the late-era floor and difficulty severity (M28 B7; see eventText.ts). Selectors call this on every
 * tooltip so the dialog and the [bracket] cash hint agree. A roll's base chance in the text becomes the chance the roll
 * uses when a stat bonus moves it (playtest M38 #4).
 */
export function scaleTextFigures(text: string, effects: readonly EventEffect[], state: GameState, params: Readonly<EventParams>, ctx?: ReadCtx): string {
  const c = ctxOf(state, ctx);
  return withTrueOdds(fillTokens(text, effects, state, params, c), effects, state, params, c);
}

/** Computed effect lines per choice of the pending event (empty list = nothing computed beyond the text). */
export function pendingEventPreviews(state: GameState, ctx?: ReadCtx): string[][] {
  const p = state.events.pending;
  if (!p) return [];
  const c = ctxOf(state, ctx);
  const def = eventById(c.data, p.eventId);
  if (!def) return [];
  return def.choices.map((ch) => choicePreview(state, ch.effects, p.params, c));
}

/** Computed effect lines of one choice's effects (events and rival offers use the same lines, M29 E5). */
export function choicePreview(state: GameState, effects: readonly EventEffect[], params: Readonly<EventParams>, ctx?: ReadCtx): string[] {
  const c = ctxOf(state, ctx);
  const out: string[] = [];
  for (const e of effects) previewEffect(state, e, params, c, '', out);
  return out;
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
