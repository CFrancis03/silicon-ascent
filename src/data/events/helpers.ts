// Tiny constructors that keep the event catalog readable. They only fill in schema defaults; no game logic.
import type {
  CashBase, EventCategory, EventChoice, EventCondition, EventDef, EventEffect, EventMode, ModifierKey, StatKey,
} from '../../sim/types/content';
import type { Discipline, RivalArchetype, Role } from '../../sim/types/state';

// --- effects ---------------------------------------------------------------------------------------------
const cashOf = (base: CashBase) => (value: number): EventEffect => ({ kind: 'cash', base, value });
/** 1978-dollar amount, scaled by era at resolve time. */
export const flat = cashOf('flat');
/** value x weekly revenue (negative = cost). */
export const rev = cashOf('weeklyRevenue');
/** value x weekly net burn (negative = cost). */
export const burn = cashOf('weeklyBurn');
/** value x current cash (|value| <= 0.5). */
export const cashFrac = cashOf('cash');
/** value x the event's `amount` parameter. */
export const param = cashOf('param');
/** M30 D8: value x the company value (equity-for-cash choices: stake sold x price fraction). */
export const worth = cashOf('valuation');

export const rep = (track: 'consumer' | 'enterprise' | 'investor', delta: number): EventEffect => ({ kind: 'reputation', track, delta });
export const morale = (delta: number): EventEffect => ({ kind: 'morale', delta });
export const staff = (who: 'subject' | 'all', field: 'morale' | 'burnout' | 'loyalty', delta: number): EventEffect => ({ kind: 'staff', who, field, delta });
export const salary = (who: 'subject' | 'all', mult: number, base: 'current' | 'param' = 'current'): EventEffect => ({ kind: 'salary', who, base, mult });
export const lose = (who: 'subject' | 'best' | 'random', opts: { role?: Role; count?: number; toRival?: boolean } = {}): EventEffect => ({
  kind: 'loseStaff', who, role: opts.role ?? null, count: opts.count ?? 1, toRival: opts.toRival ?? false,
});
export const layoff = (frac: number): EventEffect => ({ kind: 'layoff', frac });
export const debt = (capacityFrac: number): EventEffect => ({ kind: 'techDebt', capacityFrac });
export const rp = (discipline: Discipline | 'all', weeks: number): EventEffect => ({ kind: 'rp', discipline, weeks });
export const progress = (frac: number): EventEffect => ({ kind: 'researchProgress', frac });
export const prod = (
  who: 'subject' | 'best' | 'all',
  f: { quality?: number; users?: number; awareness?: number; fresh?: number },
): EventEffect => ({
  kind: 'product', who, quality: f.quality ?? 0, usersFrac: f.users ?? 0, awarenessFrac: f.awareness ?? 0, freshness: f.fresh ?? 0,
});
export const data = (amountFrac: number, liability: number): EventEffect => ({ kind: 'data', amountFrac, liability });
export const board = (delta: number): EventEffect => ({ kind: 'boardPressure', delta });
export const equity = (delta: number): EventEffect => ({ kind: 'equity', delta });
export const mod = (key: ModifierKey, op: 'add' | 'mul', value: number, weeks: number): EventEffect => ({ kind: 'modifier', key, op, value, weeks });
export const mmul = (key: ModifierKey, value: number, weeks: number): EventEffect => mod(key, 'mul', value, weeks);
export const madd = (key: ModifierKey, value: number, weeks: number): EventEffect => mod(key, 'add', value, weeks);
export const sentiment = (mult: number): EventEffect => ({ kind: 'sentiment', mult });
export const guidance = (revenueMult: number, marginDelta = 0): EventEffect => ({ kind: 'guidance', revenueMult, marginDelta });
export const target = (revenueMult: number, weeks: number): EventEffect => ({ kind: 'investorTarget', revenueMult, weeks });
export const rivalFx = (who: 'subject' | 'strongest' | 'all', f: { cash?: number; grudge?: number; tech?: number }): EventEffect => ({
  kind: 'rival', who, cashFrac: f.cash ?? 0, grudge: f.grudge ?? 0, giveTech: f.tech ?? 0,
});
export const absorbed = (): EventEffect => ({ kind: 'rivalAbsorbed' });
/** M39 D2: answer a fast-follow announcement (lock in the channel / pay the entrant to stay out). */
export const followAllow = (): EventEffect => ({ kind: 'rivalFollow', mode: 'allow' });
export const followLock = (): EventEffect => ({ kind: 'rivalFollow', mode: 'lock' });
export const followPayoff = (): EventEffect => ({ kind: 'rivalFollow', mode: 'payoff' });
export const acquire = (priceMult: number): EventEffect => ({ kind: 'acquireRival', priceMult });
export const sell = (priceMult: number): EventEffect => ({ kind: 'sellCompany', priceMult });
export const follow = (eventId: string, delayWeeks: number): EventEffect => ({ kind: 'schedule', eventId, delayWeeks });
export const roll = (
  p: number,
  then: EventEffect[],
  otherwise: EventEffect[],
  bonus: { stat: StatKey; per: number } | null = null,
): EventEffect => ({ kind: 'chance', p, bonus, then, else: otherwise });

// --- conditions ------------------------------------------------------------------------------------------
export const era = (min: number, max = 6): EventCondition => ({ kind: 'era', min, max });
export const year = (min: number, max: number): EventCondition => ({ kind: 'year', min, max });
export const atLeast = (stat: StatKey, value: number): EventCondition => ({ kind: 'stat', stat, op: '>=', value });
export const atMost = (stat: StatKey, value: number): EventCondition => ({ kind: 'stat', stat, op: '<=', value });
export const owns = (nodeId: string, owned = true): EventCondition => ({ kind: 'node', nodeId, owned });
export const live = (categoryId: string): EventCondition => ({ kind: 'liveCategory', categoryId });
export const macroStarted = (phase: 'bubble' | 'recession', episodeId: string | null, weeks = 4): EventCondition => ({
  kind: 'macro', phase, episodeId, startedWithinWeeks: weeks,
});
export const eraStarted = (e: number, withinWeeks = 4): EventCondition => ({ kind: 'eraStarted', era: e, withinWeeks });
export const rivalExists = (archetype: RivalArchetype | null = null): EventCondition => ({ kind: 'rival', archetype });
export const affords = (base: CashBase, value: number): EventCondition => ({ kind: 'cashAtLeast', base, value });
/**
 * M35b: requires on an equity-for-cash choice (a funding round by another name), so a weekly twist that bans venture
 * rounds (meta.weekly.bans.rounds) bans it too. Normal runs: always met.
 */
export const NO_ROUND_BAN: EventCondition[] = [{ kind: 'stat', stat: 'roundsBanned', op: '<=', value: 0 }];
export const anyOf = (...of: EventCondition[]): EventCondition => ({ kind: 'any', of });

// --- choices and events ------------------------------------------------------------------------------------
export const ch = (label: string, tooltip: string, effects: EventEffect[], requires: EventCondition[] = []): EventChoice => ({
  label, tooltip, requires, effects,
});

export interface EvSpec {
  id: string;
  title: string;
  text: string;
  category: EventCategory;
  tone: EventDef['tone'];
  major?: boolean;
  priority?: 0 | 1 | 2;
  mode: EventMode;
  when?: EventCondition[];
  chance?: number;
  scale?: { stat: StatKey; k: number; max: number };
  mods?: ModifierKey[];
  forceYear?: number;
  cooldown?: number;
  once?: boolean;
  employee?: EventDef['subject']['employee'];
  product?: EventDef['subject']['product'];
  rival?: EventDef['subject']['rival'];
  params?: EventDef['reactiveParams'];
  choices: EventChoice[];
}

export function ev(s: EvSpec): EventDef {
  return {
    id: s.id,
    title: s.title,
    text: s.text,
    category: s.category,
    tone: s.tone,
    major: s.major ?? false,
    priority: s.priority ?? (s.major ? 1 : 0),
    trigger: {
      mode: s.mode,
      conditions: s.when ?? [],
      chance: s.mode === 'reactive' ? 0 : (s.chance ?? 0.003),
      scale: s.scale ?? null,
      chanceMods: s.mods ?? [],
      forceYear: s.forceYear ?? null,
      cooldownWeeks: s.once ? 0 : (s.cooldown ?? 26),
      once: s.once ?? false,
    },
    subject: { employee: s.employee ?? null, product: s.product ?? null, rival: s.rival ?? null },
    reactiveParams: s.params ?? [],
    choices: s.choices,
  };
}
