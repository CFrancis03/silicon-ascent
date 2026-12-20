// Event, era/macro and rival-archetype validation (docs/specs/events-eras.md §10, docs/specs/rivals.md §2).
// Pure functions over GameData that report through the shared `err` callback.
import { TOKEN_KINDS, tokenHarmful, tokenMatches, tokensIn, TOKEN_RE } from '../../src/sim/eventText';
import { BUSINESS_MODELS, STAT_KEYS } from '../../src/sim/types/content';
import type { CashBase, EventChoice, EventCondition, EventDef, EventEffect, TechNode } from '../../src/sim/types/content';
import type { GameData } from '../../src/sim/types/data';
import { DISCIPLINES, ROLES } from '../../src/sim/types/state';
import { ADD_BOUNDS, isModifierKey, judge, kindOf, MUL_RANGE } from './modifierMeta';
import { checkForbidden } from './validate';
import { BALANCE, DIFFICULTY } from '../../src/data/balance';

type Err = (code: string, message: string) => void;

export interface EventRules {
  minEvents: number;
  minAnchored: number;
  minReactive: number;
  minRandom: number;
  bounds: {
    flatCash: number; revenueWeeks: number; burnWeeks: number; cashFrac: number; paramMult: number; rep: number; morale: number;
    staffDelta: number; debtFrac: number; rpWeeks: number; progressFrac: number; productFrac: number; quality: number;
    liability: number; pressure: number; equity: number; modWeeks: readonly [number, number]; chanceMax: number;
    layoffFrac: number; staffCount: number; delayWeeks: number; targetWeeks: number;
    /** M30 D8: the largest share of company value one cash effect in the 'valuation' base may pay. */
    valuationFrac: number;
  };
  /**
   * M30 D8: an equity-for-cash choice pays in the 'valuation' base at least this × the stake it sells (cash value /
   * stake): events.stakeSaleMinFair × the highest eventSeverityMult (the equity sold scales with severity, the cash not).
   */
  stakeMinPrice: number;
}

/** Mirrors `BALANCE.events.bounds` in the spec. */
export const DEFAULT_EVENT_RULES: EventRules = {
  minEvents: 60,
  minAnchored: 15,
  minReactive: 6,
  minRandom: 30,
  bounds: {
    flatCash: 2e6, revenueWeeks: 26, burnWeeks: 26, cashFrac: 0.5, paramMult: 5, rep: 25, morale: 10, staffDelta: 50, debtFrac: 1,
    rpWeeks: 26, progressFrac: 0.5, productFrac: 0.5, quality: 20, liability: 40, pressure: 40, equity: 0.1, modWeeks: [4, 156],
    chanceMax: 0.05, layoffFrac: 0.5, staffCount: 5, delayWeeks: 156, targetWeeks: 156, valuationFrac: 0.1,
  },
  stakeMinPrice: BALANCE.events.stakeSaleMinFair * Math.max(...Object.values(DIFFICULTY).map((d) => d.eventSeverityMult)),
};

export const REQUIRED_EVENT_IDS = [
  'dotcom_crash', 'credit_crunch', 'privacy_regulation', 'antitrust_investigation', 'crypto_mania', 'outage_major', 'security_breach',
  'star_poached', 'viral_hit', 'patent_troll', 'supplier_shortage', 'earnings_call', 'board_ultimatum', 'patent_suit',
  'rival_acquisition_offer', 'distressed_rival_sale', 'rival_follow_announce', 'era2_dawn', 'era3_dawn', 'era4_dawn', 'era5_dawn', 'era6_dawn',
];

const CONDITION_KINDS = ['era', 'year', 'stat', 'node', 'liveCategory', 'macro', 'eraStarted', 'eventFired', 'rival', 'cashAtLeast', 'any'];
const EFFECT_KINDS = [
  'cash', 'reputation', 'morale', 'staff', 'salary', 'loseStaff', 'layoff', 'techDebt', 'rp', 'researchProgress', 'product', 'data',
  'boardPressure', 'equity', 'modifier', 'sentiment', 'guidance', 'investorTarget', 'rival', 'rivalAbsorbed', 'acquireRival',
  'sellCompany', 'schedule', 'chance', 'rivalFollow',
];
const CASH_BASES: CashBase[] = ['flat', 'weeklyRevenue', 'weeklyBurn', 'cash', 'param', 'valuation'];
const ARCHETYPES = ['incumbent', 'fastFollower', 'blitzscaler', 'openCollective', 'hardwareTitan'];
const STAT_SET = new Set<string>(STAT_KEYS);

/** True when the effect (or any effect nested in a `chance` branch) is a cost or downside to the player. */
export function isHarmful(e: EventEffect, eventsById: ReadonlyMap<string, EventDef>): boolean {
  switch (e.kind) {
    case 'cash': return e.value < 0;
    case 'reputation': return e.delta < 0;
    case 'morale': return e.delta < 0;
    case 'staff': return e.field === 'burnout' ? e.delta > 0 : e.field === 'morale' || e.field === 'loyalty' ? e.delta < 0 : false;
    case 'salary': return e.base === 'param' || e.mult > 1;
    case 'loseStaff': case 'layoff': case 'investorTarget': case 'rivalAbsorbed': case 'acquireRival': case 'sellCompany': case 'rivalFollow': return true;
    case 'techDebt': return e.capacityFrac > 0;
    case 'rp': return e.weeks < 0;
    case 'researchProgress': return e.frac < 0;
    case 'product': return e.quality < 0 || e.usersFrac < 0 || e.awarenessFrac < 0 || e.freshness < 0;
    case 'data': return e.liability > 0 || e.amountFrac < 0;
    case 'boardPressure': return e.delta > 0;
    case 'equity': return e.delta < 0;
    case 'modifier': return isModifierKey(e.key) && judge(e.key, e.op, e.value) === 'bad';
    case 'sentiment': return e.mult < 1;
    case 'guidance': return e.revenueMult > 1 || e.marginDelta > 0;
    case 'rival': return e.cashFrac > 0 || e.grudge > 0 || e.giveTech > 0;
    case 'schedule': return eventsById.get(e.eventId)?.tone === 'bad';
    case 'chance': return [...e.then, ...e.else].some((x) => isHarmful(x, eventsById));
    default: return false;
  }
}

function* walkEffects(effects: readonly EventEffect[]): Generator<EventEffect> {
  for (const e of effects) {
    yield e;
    if (e.kind === 'chance') yield* walkEffects([...e.then, ...e.else]);
  }
}
function* walkConditions(conds: readonly EventCondition[]): Generator<EventCondition> {
  for (const c of conds) {
    yield c;
    if (c.kind === 'any') yield* walkConditions(c.of);
  }
}

const PLACEHOLDER = /\{([a-zA-Z]+)\}/g;

export function validateEvents(data: GameData, err: Err, rules: EventRules = DEFAULT_EVENT_RULES): void {
  const events = data.events;
  const B = rules.bounds;
  const nodeById = new Map(data.techTree.map((n) => [n.id, n]));
  const catIds = new Set(data.categories.map((c) => c.id));
  const episodeById = new Map(data.macroEpisodes.map((m) => [m.id, m]));
  const byId = new Map<string, EventDef>();
  for (const e of events) {
    if (byId.has(e.id)) err('EVENT_DUPLICATE', `duplicate event id "${e.id}"`);
    byId.set(e.id, e);
  }

  // ---- 1. counts and required ids ------------------------------------------------------------------------------------
  if (events.length < rules.minEvents) err('EVENT_COUNT', `${events.length} events, need at least ${rules.minEvents}`);
  const mode = (m: string): number => events.filter((e) => e.trigger.mode === m).length;
  if (mode('anchored') < rules.minAnchored) err('EVENT_COUNT', `${mode('anchored')} anchored events, need at least ${rules.minAnchored}`);
  if (mode('reactive') < rules.minReactive) err('EVENT_COUNT', `${mode('reactive')} reactive events, need at least ${rules.minReactive}`);
  if (mode('random') < rules.minRandom) err('EVENT_COUNT', `${mode('random')} random events, need at least ${rules.minRandom}`);
  for (const id of REQUIRED_EVENT_IDS) if (!byId.has(id)) err('EVENT_REQUIRED', `required event "${id}" is missing`);

  for (const ev of events) {
    const at = `event ${ev.id}`;
    const tx = (m: string): string => `${at}: ${m}`;
    if (!ev.title.trim() || !ev.text.trim()) err('EVENT_TEXT', tx('empty title or text'));
    checkForbidden(at, `${ev.title} ${ev.text} ${ev.choices.map((c) => `${c.label} ${c.tooltip}`).join(' ')}`, err);
    if (!['era', 'macro', 'ops', 'people', 'market', 'finance', 'legal'].includes(ev.category)) err('EVENT_FIELD', tx(`bad category "${ev.category}"`));
    if (!['good', 'bad', 'mixed'].includes(ev.tone)) err('EVENT_FIELD', tx(`bad tone "${ev.tone}"`));
    if (![0, 1, 2].includes(ev.priority)) err('EVENT_FIELD', tx(`bad priority ${String(ev.priority)}`));

    // ---- 2. choices ---------------------------------------------------------------------------------------------------
    if (ev.choices.length < 2 || ev.choices.length > 3) err('EVENT_CHOICES', tx(`${ev.choices.length} choices, need 2-3`));
    const first = ev.choices[0];
    if (first) {
      if (first.requires.length > 0) err('EVENT_DEFAULT', tx('choices[0] (the auto-resolve default) must have no requirements'));
      for (const e of walkEffects(first.effects)) {
        if (e.kind === 'sellCompany' || e.kind === 'acquireRival') err('EVENT_DEFAULT', tx(`choices[0] may not contain ${e.kind}`));
      }
    }
    ev.choices.forEach((c, i) => {
      const ct = `${at} choice ${i}`;
      if (!c.label.trim() || !c.tooltip.trim()) err('EVENT_TEXT', `${ct}: empty label or tooltip`);
      if (c.effects.length === 0) err('EVENT_NO_EFFECT', `${ct}: no effects`);
      if (!c.effects.some((e) => isHarmful(e, byId))) err('EVENT_NO_COST', `${ct} ("${c.label}"): every choice needs at least one cost or downside`);
    });

    // ---- 3. trigger ---------------------------------------------------------------------------------------------------
    const t = ev.trigger;
    if (!['random', 'anchored', 'reactive'].includes(t.mode)) err('EVENT_MODE', tx(`bad mode "${t.mode}"`));
    if (t.once && t.cooldownWeeks !== 0) err('EVENT_COOLDOWN', tx('once-only events must have cooldownWeeks 0'));
    if (t.cooldownWeeks < 0 || !Number.isFinite(t.cooldownWeeks)) err('EVENT_COOLDOWN', tx(`bad cooldown ${t.cooldownWeeks}`));
    if (t.scale) {
      if (!STAT_SET.has(t.scale.stat)) err('EVENT_STAT', tx(`scale stat "${t.scale.stat}" unknown`));
      if (!(t.scale.k > 0) || !(t.scale.max >= 1)) err('EVENT_SCALE', tx('scale needs k > 0 and max >= 1'));
    }
    for (const m of t.chanceMods) if (!isModifierKey(m) || kindOf(m) !== 'mul') err('EVENT_CHANCE_MOD', tx(`chanceMods "${m}" must be a mul modifier key`));
    const timeGated = t.conditions.some((c) => c.kind === 'eraStarted' || (c.kind === 'macro' && c.startedWithinWeeks !== null));
    if (t.mode === 'reactive') {
      if (t.chance !== 0) err('EVENT_MODE', tx('reactive events need chance 0'));
      if (t.conditions.length > 0) err('EVENT_MODE', tx('reactive events take no conditions'));
      if (ev.reactiveParams.length === 0) err('EVENT_MODE', tx('reactive events need reactiveParams'));
      if (t.forceYear !== null) err('EVENT_MODE', tx('reactive events cannot have forceYear'));
    } else {
      const maxChance = t.mode === 'anchored' && timeGated ? 1 : B.chanceMax;
      if (!(t.chance > 0) || t.chance > maxChance) err('EVENT_CHANCE', tx(`chance ${t.chance} must be in (0, ${maxChance}]`));
    }
    if (t.mode === 'anchored') {
      const timeCond = t.conditions.some((c) => c.kind === 'era' || c.kind === 'year' || c.kind === 'macro' || c.kind === 'eraStarted');
      if (!timeCond) err('EVENT_ANCHOR', tx('anchored events need an era/year/macro/eraStarted condition'));
      if (t.forceYear !== null) {
        const years = t.conditions.filter((c): c is Extract<EventCondition, { kind: 'year' }> => c.kind === 'year');
        if (years.length === 0) err('EVENT_ANCHOR', tx('forceYear needs a year condition'));
        else if (t.forceYear < Math.max(...years.map((y) => y.min)) || t.forceYear > Math.min(...years.map((y) => y.max))) {
          err('EVENT_ANCHOR', tx(`forceYear ${t.forceYear} is outside its year window`));
        }
      }
    } else if (t.forceYear !== null && t.mode !== 'reactive') err('EVENT_ANCHOR', tx('only anchored events may set forceYear'));
    if (t.mode === 'random' && t.conditions.length === 0) {
      // allowed, but flag a likely mistake: an unconditioned random event fires in every era
      if (!/^(angel|trade)/.test(ev.id) && t.chance > 0.005) err('EVENT_CHANCE', tx('unconditioned random event with a high chance'));
    }

    // ---- 4. conditions --------------------------------------------------------------------------------------------------
    const checkCond = (c: EventCondition, inAny: boolean): void => {
      const k = (c as { kind: string }).kind;
      if (!CONDITION_KINDS.includes(k)) return void err('EVENT_COND_KIND', tx(`unknown condition kind "${k}"`));
      switch (c.kind) {
        case 'era':
          if (!(c.min >= 1 && c.max <= 6 && c.min <= c.max)) err('EVENT_ERA', tx(`era window ${c.min}..${c.max} invalid`));
          break;
        case 'year':
          if (!(c.min <= c.max && c.min >= 1978 && c.max <= 2100)) err('EVENT_ERA', tx(`year window ${c.min}..${c.max} invalid`));
          break;
        case 'stat':
          if (!STAT_SET.has(c.stat)) err('EVENT_STAT', tx(`condition stat "${c.stat}" unknown`));
          if (c.op !== '>=' && c.op !== '<=') err('EVENT_COND_KIND', tx(`bad stat op "${String(c.op)}"`));
          if (!Number.isFinite(c.value)) err('EVENT_STAT', tx('non-finite stat value'));
          break;
        case 'node':
          if (!nodeById.has(c.nodeId)) err('EVENT_DANGLING', tx(`condition node "${c.nodeId}" does not exist`));
          break;
        case 'liveCategory':
          if (!catIds.has(c.categoryId)) err('EVENT_DANGLING', tx(`condition category "${c.categoryId}" does not exist`));
          break;
        case 'macro': {
          if (c.episodeId !== null) {
            const ep = episodeById.get(c.episodeId);
            if (!ep) err('EVENT_DANGLING', tx(`macro episode "${c.episodeId}" does not exist`));
            else if (c.phase === 'bubble' && !ep.hasBubble) err('EVENT_DANGLING', tx(`episode "${c.episodeId}" has no bubble phase`));
          }
          if (c.phase === 'bubble' && c.episodeId === null) err('EVENT_DANGLING', tx('bubble conditions need an episode id'));
          if (!['normal', 'bubble', 'recession'].includes(c.phase)) err('EVENT_COND_KIND', tx(`bad macro phase "${c.phase}"`));
          if (c.startedWithinWeeks !== null && !(c.startedWithinWeeks > 0)) err('EVENT_COND_KIND', tx('startedWithinWeeks must be positive'));
          break;
        }
        case 'eraStarted':
          if (!(c.era >= 2 && c.era <= 6) || !(c.withinWeeks > 0)) err('EVENT_ERA', tx(`eraStarted ${c.era}/${c.withinWeeks} invalid`));
          break;
        case 'eventFired':
          if (!byId.has(c.eventId)) err('EVENT_DANGLING', tx(`condition event "${c.eventId}" does not exist`));
          break;
        case 'rival':
          if (c.archetype !== null && !ARCHETYPES.includes(c.archetype)) err('EVENT_DANGLING', tx(`rival archetype "${c.archetype}" unknown`));
          break;
        case 'cashAtLeast':
          if (!CASH_BASES.includes(c.base)) err('EVENT_COND_KIND', tx(`bad cash base "${c.base}"`));
          if (c.base === 'param' && !ev.reactiveParams.includes('amount')) err('EVENT_SUBJECT', tx("cashAtLeast base 'param' needs an amount parameter"));
          break;
        case 'any':
          if (inAny) err('EVENT_NESTING', tx('any inside any'));
          if (c.of.length === 0) err('EVENT_NESTING', tx('empty any'));
          for (const sub of c.of) checkCond(sub, true);
          break;
      }
    };
    for (const c of t.conditions) checkCond(c, false);
    ev.choices.forEach((ch: EventChoice) => { for (const c of ch.requires) checkCond(c, false); });

    // ---- 5. effects -----------------------------------------------------------------------------------------------------
    const hasEmployee = ev.subject.employee !== null || ev.reactiveParams.includes('employee');
    const hasProduct = ev.subject.product !== null || ev.reactiveParams.includes('product');
    const hasRival = ev.subject.rival !== null || ev.reactiveParams.includes('rival');
    const hasAmount = ev.reactiveParams.includes('amount');
    const range = (code: string, label: string, v: number, max: number, loose = false): void => {
      if (!Number.isFinite(v) || Math.abs(v) > max + (loose ? 0 : 1e-9)) err(code, tx(`${label} ${v} exceeds +/-${max}`));
    };
    const checkEffect = (e: EventEffect, inChance: boolean): void => {
      const k = (e as { kind: string }).kind;
      if (!EFFECT_KINDS.includes(k)) return void err('EVENT_EFFECT_KIND', tx(`unknown effect kind "${k}"`));
      switch (e.kind) {
        case 'cash': {
          if (!CASH_BASES.includes(e.base)) return void err('EVENT_EFFECT_KIND', tx(`bad cash base "${String(e.base)}"`));
          const max = { flat: B.flatCash, weeklyRevenue: B.revenueWeeks, weeklyBurn: B.burnWeeks, cash: B.cashFrac, param: B.paramMult, valuation: B.valuationFrac }[e.base];
          range('EVENT_BOUNDS', `cash(${e.base})`, e.value, max);
          if (e.base === 'param' && !hasAmount) err('EVENT_SUBJECT', tx("cash base 'param' needs an amount parameter"));
          break;
        }
        case 'reputation': range('EVENT_BOUNDS', 'reputation', e.delta, B.rep); if (!['consumer', 'enterprise', 'investor'].includes(e.track)) err('EVENT_EFFECT_KIND', tx(`bad rep track "${e.track}"`)); break;
        case 'morale': range('EVENT_BOUNDS', 'morale', e.delta, B.morale); break;
        case 'staff':
          range('EVENT_BOUNDS', 'staff delta', e.delta, B.staffDelta);
          if (e.who === 'subject' && !hasEmployee) err('EVENT_SUBJECT', tx("staff who:'subject' without an employee subject"));
          break;
        case 'salary':
          if (!(e.mult > 0 && e.mult <= 2)) err('EVENT_BOUNDS', tx(`salary mult ${e.mult} outside (0, 2]`));
          if (e.who === 'subject' && !hasEmployee) err('EVENT_SUBJECT', tx("salary who:'subject' without an employee subject"));
          if (e.base === 'param' && !hasAmount) err('EVENT_SUBJECT', tx("salary base 'param' needs an amount parameter"));
          break;
        case 'loseStaff':
          if (e.who === 'subject' && !hasEmployee) err('EVENT_SUBJECT', tx("loseStaff who:'subject' without an employee subject"));
          if (e.role !== null && !(ROLES as readonly string[]).includes(e.role)) err('EVENT_DANGLING', tx(`role "${e.role}" unknown`));
          if (!(e.count >= 1 && e.count <= B.staffCount)) err('EVENT_BOUNDS', tx(`loseStaff count ${e.count}`));
          break;
        case 'layoff': if (!(e.frac > 0 && e.frac <= B.layoffFrac)) err('EVENT_BOUNDS', tx(`layoff frac ${e.frac}`)); break;
        case 'techDebt': range('EVENT_BOUNDS', 'techDebt', e.capacityFrac, B.debtFrac); break;
        case 'rp':
          range('EVENT_BOUNDS', 'rp weeks', e.weeks, B.rpWeeks);
          if (e.discipline !== 'all' && !(DISCIPLINES as readonly string[]).includes(e.discipline)) err('EVENT_DANGLING', tx(`discipline "${e.discipline}" unknown`));
          break;
        case 'researchProgress': range('EVENT_BOUNDS', 'researchProgress', e.frac, B.progressFrac); break;
        case 'product':
          range('EVENT_BOUNDS', 'product quality', e.quality, B.quality);
          range('EVENT_BOUNDS', 'product usersFrac', e.usersFrac, B.productFrac);
          range('EVENT_BOUNDS', 'product awarenessFrac', e.awarenessFrac, B.productFrac);
          range('EVENT_BOUNDS', 'product freshness', e.freshness, 1);
          if (e.who === 'subject' && !hasProduct) err('EVENT_SUBJECT', tx("product who:'subject' without a product subject"));
          break;
        case 'data': range('EVENT_BOUNDS', 'data liability', e.liability, B.liability); range('EVENT_BOUNDS', 'data amountFrac', e.amountFrac, 1); break;
        case 'boardPressure': range('EVENT_BOUNDS', 'boardPressure', e.delta, B.pressure); break;
        case 'equity': range('EVENT_BOUNDS', 'equity', e.delta, B.equity); break;
        case 'modifier': {
          if (!isModifierKey(e.key)) return void err('EVENT_MODIFIER', tx(`unknown modifier key "${String(e.key)}"`));
          if (e.op !== kindOf(e.key)) err('EVENT_MODIFIER', tx(`modifier ${e.key} is '${kindOf(e.key)}', event uses '${e.op}'`));
          if (e.op === 'mul' && (e.value < MUL_RANGE.min || e.value > MUL_RANGE.max)) err('EVENT_MODIFIER', tx(`${e.key} mul ${e.value} outside [${MUL_RANGE.min}, ${MUL_RANGE.max}]`));
          const ab = e.op === 'add' ? ADD_BOUNDS[e.key] : undefined;
          if (ab && (e.value < ab.min || e.value > ab.max)) err('EVENT_MODIFIER', tx(`${e.key} add ${e.value} outside [${ab.min}, ${ab.max}]`));
          if (judge(e.key, e.op, e.value) === 'neutral') err('EVENT_MODIFIER', tx(`${e.key} modifier is a no-op`));
          if (!(e.weeks >= B.modWeeks[0] && e.weeks <= B.modWeeks[1])) err('EVENT_MODIFIER', tx(`modifier weeks ${e.weeks} outside [${B.modWeeks[0]}, ${B.modWeeks[1]}]`));
          break;
        }
        case 'sentiment': if (!(e.mult >= 0.5 && e.mult <= 1.5)) err('EVENT_BOUNDS', tx(`sentiment mult ${e.mult}`)); break;
        case 'guidance':
          if (!(e.revenueMult >= 0.5 && e.revenueMult <= 1.5)) err('EVENT_BOUNDS', tx(`guidance mult ${e.revenueMult}`));
          range('EVENT_BOUNDS', 'guidance marginDelta', e.marginDelta, 0.1);
          break;
        case 'investorTarget':
          if (!(e.revenueMult >= 1 && e.revenueMult <= 3) || !(e.weeks > 0 && e.weeks <= B.targetWeeks)) err('EVENT_BOUNDS', tx(`investorTarget ${e.revenueMult}x/${e.weeks}wk`));
          break;
        case 'rival':
          if (e.who === 'subject' && !hasRival) err('EVENT_SUBJECT', tx("rival who:'subject' without a rival subject"));
          range('EVENT_BOUNDS', 'rival cashFrac', e.cashFrac, 0.5);
          range('EVENT_BOUNDS', 'rival grudge', e.grudge, 50);
          range('EVENT_BOUNDS', 'rival giveTech', e.giveTech, 3);
          break;
        case 'acquireRival':
          if (!hasRival) err('EVENT_SUBJECT', tx('acquireRival without a rival subject'));
          if (!(e.priceMult >= 0.5 && e.priceMult <= 2)) err('EVENT_BOUNDS', tx(`acquireRival priceMult ${e.priceMult}`));
          break;
        case 'rivalAbsorbed':
          if (!hasRival) err('EVENT_SUBJECT', tx('rivalAbsorbed without a rival subject'));
          break;
        case 'rivalFollow':
          if (!hasRival || !ev.reactiveParams.includes('product')) err('EVENT_SUBJECT', tx('rivalFollow without a rival and a product subject'));
          break;
        case 'sellCompany':
          if (!(e.priceMult >= 0.5 && e.priceMult <= 2)) err('EVENT_BOUNDS', tx(`sellCompany priceMult ${e.priceMult}`));
          break;
        case 'schedule':
          if (!byId.has(e.eventId)) err('EVENT_DANGLING', tx(`schedule target event "${e.eventId}" does not exist`));
          if (e.eventId === ev.id) err('EVENT_DANGLING', tx('event schedules itself'));
          if (!(e.delayWeeks >= 1 && e.delayWeeks <= B.delayWeeks)) err('EVENT_BOUNDS', tx(`schedule delay ${e.delayWeeks}`));
          break;
        case 'chance':
          if (inChance) err('EVENT_NESTING', tx('chance nested inside chance'));
          if (!(e.p >= 0 && e.p <= 1)) err('EVENT_CHANCE', tx(`chance p ${e.p} outside [0, 1]`));
          if (e.bonus && (!STAT_SET.has(e.bonus.stat) || !Number.isFinite(e.bonus.per))) err('EVENT_STAT', tx('chance bonus stat invalid'));
          for (const sub of [...e.then, ...e.else]) checkEffect(sub, true);
          break;
      }
    };
    ev.choices.forEach((c) => { for (const e of c.effects) checkEffect(e, false); });

    // ---- 6. placeholders ------------------------------------------------------------------------------------------------
    const texts = [ev.title, ev.text, ...ev.choices.flatMap((c) => [c.label, c.tooltip])];
    const allowed: Record<string, boolean> = { rival: hasRival, employee: hasEmployee, product: hasProduct, amount: hasAmount };
    for (const text of texts) {
      for (const m of text.matchAll(PLACEHOLDER)) {
        const name = m[1] ?? '';
        if (!(name in allowed)) err('EVENT_PLACEHOLDER', tx(`unknown placeholder {${name}}`));
        else if (!allowed[name]) err('EVENT_PLACEHOLDER', tx(`placeholder {${name}} used but no ${name} subject/parameter is declared`));
      }
    }
    for (const c of walkConditions(t.conditions)) void c;

    // ---- 6b. amount tokens (M28 B7): {cash:-40000} {users:-0.1} {mul:1.15} ... --------------------------------------
    for (const text of [ev.title, ev.text, ...ev.choices.map((c) => c.label)]) {
      if (tokensIn(text).length > 0) err('EVENT_TOKEN', tx(`amount tokens only belong in choice tooltips: "${text}"`));
    }
    ev.choices.forEach((c, i) => {
      const ct = `${at} choice ${i}`;
      for (const tok of tokensIn(c.tooltip)) {
        if (!(TOKEN_KINDS as readonly string[]).includes(tok.kind)) {
          err('EVENT_TOKEN', `${ct}: unknown token ${tok.raw}`);
          continue;
        }
        const hits = tokenMatches(tok.kind, tok.value, c.effects);
        if (hits.length === 0) err('EVENT_TOKEN', `${ct}: token ${tok.raw} matches no effect of that kind and value`);
        else if (new Set(hits.map((h) => tokenHarmful(tok.kind, h))).size > 1) err('EVENT_TOKEN', `${ct}: token ${tok.raw} matches effects that scale differently`);
      }
      // Literal amounts in a tooltip go stale: money is era- and difficulty-scaled, percentages are severity-scaled.
      const bare = c.tooltip.replace(TOKEN_RE, '');
      for (const m of bare.matchAll(/[-+\u2212]?\$?\d+(?:\.\d+)?[kM]\b/g)) err('EVENT_LITERAL', `${ct}: literal money "${m[0]}" (write a {cash:N} token)`);
      // M29 L6: board pressure, morale, burnout and reputation are scaled by difficulty (and the board by modifiers).
      for (const m of bare.matchAll(/\b(board pressure|morale|burnout|reputation) [-+\u2212]?\d/gi)) err('EVENT_LITERAL', `${ct}: literal "${m[0]}" (write a {board:N}, {morale:N}, {burnout:N} or {rep:N} token)`);
      for (const m of bare.matchAll(/-\{amount\}/gi)) err('EVENT_LITERAL', `${ct}: literal "${m[0]}" is not severity-scaled (write a {param:-1} token)`);
      const fracs = new Map<string, number[]>();
      for (const e of walkEffects(c.effects)) {
        if (e.kind === 'product') fracs.set('users/awareness', [...(fracs.get('users/awareness') ?? []), e.usersFrac, e.awarenessFrac]);
        else if (e.kind === 'equity') fracs.set('equity', [...(fracs.get('equity') ?? []), e.delta]);
      }
      const pcts = [...(fracs.get('users/awareness') ?? []), ...(fracs.get('equity') ?? [])].filter((v) => v !== 0).map((v) => Math.abs(v) * 100);
      for (const m of bare.matchAll(/([-+]?)(\d+(?:\.\d+)?)%/g)) {
        const n = Number(m[2]);
        if (m[1] !== '' && pcts.some((p) => Math.abs(p - n) < 1e-6)) err('EVENT_LITERAL', `${ct}: literal percentage "${m[0]}" matches an effect (write a token)`);
      }
      // M30 D8: a branch that sells equity for cash pays in the company value, at least stakeMinPrice × the stake.
      const branches: (readonly EventEffect[])[] = [c.effects];
      for (const e of walkEffects(c.effects)) if (e.kind === 'chance') branches.push(e.then, e.else);
      for (const fx of branches) {
        let sold = 0;
        let value = 0;
        let otherCash = false;
        for (const e of fx) {
          if (e.kind === 'equity' && e.delta < 0) sold -= e.delta;
          else if (e.kind === 'cash' && e.value > 0) {
            if (e.base === 'valuation') value += e.value;
            else otherCash = true;
          }
        }
        if (sold <= 0) continue;
        if (otherCash) err('EVENT_STAKE_PRICE', `${ct}: a choice that sells equity must pay its cash in the 'valuation' base (worth(N))`);
        if (value > 0 && value < rules.stakeMinPrice * sold - 1e-12) {
          err('EVENT_STAKE_PRICE', `${ct}: cash worth ${String(value)} of the company for a ${String(sold)} stake is under ${String(rules.stakeMinPrice)} x the stake`);
        }
      }
      const muls = [...walkEffects(c.effects)].filter((e) => e.kind === 'modifier' && e.op === 'mul').map((e) => (e.kind === 'modifier' ? e.value : 0));
      for (const m of bare.matchAll(/(?<![\w.])[x\u00d7](\d+(?:\.\d+)?)/g)) {
        if (muls.some((v) => Math.abs(v - Number(m[1])) < 1e-9)) err('EVENT_LITERAL', `${ct}: literal multiplier "${m[0]}" matches a modifier (write a {mul:N} token)`);
      }
    });
  }

  // ---- 7. macro episodes <-> events ---------------------------------------------------------------------------------
  for (const ep of data.macroEpisodes) {
    const check = (eventId: string | null, phase: 'bubble' | 'recession'): void => {
      if (eventId === null) return;
      const e = byId.get(eventId);
      if (!e) return void err('EVENT_DANGLING', `macro episode ${ep.id}: ${phase} event "${eventId}" does not exist`);
      const has = e.trigger.conditions.some((c) => c.kind === 'macro' && c.phase === phase && c.episodeId === ep.id);
      if (!has) err('EVENT_DANGLING', `macro episode ${ep.id}: event "${eventId}" lacks a macro ${phase} condition for it`);
    };
    check(ep.hasBubble ? ep.bubbleEventId : null, 'bubble');
    check(ep.bustEventId, 'recession');
    if (ep.hasBubble && ep.bubbleEventId === null) err('EVENT_DANGLING', `macro episode ${ep.id}: has a bubble but no bubbleEventId`);
  }
}

// ------------------------------------------------------------------------------------------------------------
export function validateEras(data: GameData, err: Err): void {
  const eras = data.eras;
  if (eras.length !== 6) err('ERAS', `${eras.length} era definitions, need 6`);
  eras.forEach((e, i) => {
    if (e.era !== i + 1) err('ERAS', `era definitions out of order at index ${i} (era ${e.era})`);
    if (!e.name.trim() || !e.blurb.trim() || e.themes.length === 0) err('ERAS', `era ${e.era}: needs a name, blurb and at least one theme`);
    checkForbidden(`era ${e.era}`, `${e.name} ${e.blurb}`, err);
    const prev = eras[i - 1];
    if (prev && e.startYear <= prev.startYear) err('ERAS', `era ${e.era} starts (${e.startYear}) no later than era ${prev.era}`);
    if (i === 0) {
      if (e.window !== null) err('ERAS', 'era 1 has no start window');
    } else if (!e.window || e.window[0] > e.window[1] || e.startYear < e.window[0] || e.startYear > e.window[1]) {
      err('ERAS', `era ${e.era}: startYear ${e.startYear} outside its window`);
    } else if (prev?.window && (e.window[0] <= prev.window[0] || e.window[1] <= prev.window[1])) {
      err('ERAS', `era ${e.era}: windows must advance monotonically`);
    }
  });
  const seen = new Set<string>();
  for (const m of data.macroEpisodes) {
    if (seen.has(m.id)) err('MACRO', `duplicate macro episode id "${m.id}"`);
    seen.add(m.id);
    const era = eras[m.era - 1];
    if (!era) { err('MACRO', `episode ${m.id}: era ${m.era} does not exist`); continue; }
    if (m.window[0] > m.window[1]) err('MACRO', `episode ${m.id}: window reversed`);
    const lo = era.window?.[0] ?? era.startYear;
    const hi = eras[m.era]?.window?.[1] ?? 2100;
    if (m.window[0] < lo || m.window[0] > hi) err('MACRO', `episode ${m.id}: window starts ${m.window[0]}, outside era ${m.era}'s span ${lo}..${hi}`);
  }
}

// ------------------------------------------------------------------------------------------------------------
export function validateRivalArchetypes(data: GameData, err: Err): void {
  const defs = data.rivalArchetypes;
  const nodeById = new Map<string, TechNode>(data.techTree.map((n) => [n.id, n]));
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  const segIds = new Set(data.segments.map((s) => s.id));
  const ids = defs.map((d) => d.id as string);
  if (defs.length !== 5 || new Set(ids).size !== 5 || !ARCHETYPES.every((a) => ids.includes(a))) {
    err('RIVAL_SET', `need exactly the 5 archetypes ${ARCHETYPES.join(', ')}; got ${ids.join(', ')}`);
  }
  const allNames = new Set<string>();
  for (const d of defs) {
    const at = `rival archetype ${d.id}`;
    if (!d.label.trim() || !d.blurb.trim()) err('RIVAL_TEXT', `${at}: empty label or blurb`);
    // names
    if (d.names.length < 6) err('RIVAL_NAMES', `${at}: ${d.names.length} names, need at least 6`);
    for (const n of d.names) {
      if (!n.trim()) err('RIVAL_NAMES', `${at}: empty name`);
      if (allNames.has(n)) err('RIVAL_NAMES', `${at}: duplicate name "${n}"`);
      allNames.add(n);
      checkForbidden(at, n, err);
    }
    // preferences
    for (const [id, w] of Object.entries(d.categoryPrefs)) {
      if (!catById.has(id)) err('RIVAL_DANGLING', `${at}: category pref "${id}" does not exist`);
      if (!(w > 0)) err('RIVAL_PREF', `${at}: category pref "${id}" weight ${w} must be > 0 (omit to forbid)`);
    }
    for (const [id, w] of Object.entries(d.segmentPrefs)) {
      if (!segIds.has(id)) err('RIVAL_DANGLING', `${at}: segment pref "${id}" does not exist`);
      if (!(w > 0)) err('RIVAL_PREF', `${at}: segment pref "${id}" weight ${w} must be > 0`);
    }
    if (Object.keys(d.categoryPrefs).length === 0 || Object.keys(d.segmentPrefs).length === 0) err('RIVAL_PREF', `${at}: needs category and segment preferences`);
    if (d.modelPrefs.length === 0) err('RIVAL_PREF', `${at}: needs modelPrefs`);
    for (const m of d.modelPrefs) if (!(BUSINESS_MODELS as readonly string[]).includes(m)) err('RIVAL_DANGLING', `${at}: unknown business model "${m}"`);

    // research priority list
    const seen = new Set<string>();
    const doctrineGroups = new Map<string, string>();
    for (const id of d.nodePriority) {
      const n = nodeById.get(id);
      if (!n) { err('RIVAL_DANGLING', `${at}: nodePriority "${id}" does not exist`); continue; }
      if (seen.has(id)) err('RIVAL_PRIORITY', `${at}: nodePriority lists "${id}" twice`);
      if (n.type === 'moonshot') err('RIVAL_PRIORITY', `${at}: nodePriority includes moonshot "${id}"`);
      const ok = (p: string): boolean => nodeById.get(p)?.starting === true || seen.has(p);
      if (!n.prereqs.all.every(ok) || (n.prereqs.any.length > 0 && !n.prereqs.any.some(ok))) {
        err('RIVAL_PRIORITY', `${at}: "${id}" appears before its prerequisites`);
      }
      if (n.type === 'doctrine' && n.doctrineGroup) {
        const prior = doctrineGroups.get(n.doctrineGroup);
        if (prior && prior !== id) err('RIVAL_PRIORITY', `${at}: two doctrines from group "${n.doctrineGroup}" (${prior}, ${id})`);
        doctrineGroups.set(n.doctrineGroup, id);
      }
      seen.add(id);
    }
    if (doctrineGroups.size < 3) err('RIVAL_PRIORITY', `${at}: priority list should include its doctrine stance (>= 3 doctrines, has ${doctrineGroups.size})`);

    // each era: at least one preferred category is sellable, unlocked by a node available by then, and sells under a preferred model
    for (let era = 1; era <= 6; era++) {
      const unlocked = new Set<string>();
      for (const n of data.techTree) {
        if (!(n.starting || (seen.has(n.id) && n.era <= era))) continue;
        for (const e of n.effects) if (e.kind === 'unlockCategory') unlocked.add(e.categoryId);
      }
      const reachable = Object.keys(d.categoryPrefs).filter((cid) => {
        const c = catById.get(cid);
        if (!c || !unlocked.has(cid)) return false;
        if (c.eraFrom > era || (c.eraTo !== null && c.eraTo < era)) return false;
        return c.businessModels.some((m) => d.modelPrefs.includes(m));
      });
      if (reachable.length === 0) err('RIVAL_ERA', `${at}: cannot reach any product category in era ${era}`);
    }
  }
}
