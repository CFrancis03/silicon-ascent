// Weekly challenge content validation (docs/specs/weekly-m36.md §3 "Validator"): mutator shapes and ranges, harm,
// banned pairs, the scenario pool and that every drawable set builds a consistent start.
import { BALANCE } from '../../src/data/balance';
import { scenarioErrors } from '../../src/sim/meta/scenario';
import { applyMutators, eligibleMutators, legalMutatorSets, sprintsOn, withSprintStart } from '../../src/sim/meta/weekly';
import { CHANNELS } from '../../src/sim/types';
import type { Balance, DeepReadonly, GameData, WeeklyDifficulty, WeeklyMutatorDef } from '../../src/sim/types';
import { GOOD_DIRECTION, isModifierKey, kindOf } from './modifierMeta';

type Err = (code: string, message: string) => void;

export interface WeeklyRules {
  maxNameLength: number;
  maxDescriptionLength: number;
  /** Lead decision 2026-12-19: the deck keeps at least this many scenarios. */
  minScenarioPool: number;
  /** Eligible mutators per pool scenario × difficulty. */
  minEligible: number;
  severities: readonly number[];
  /** M39 G: a scenario's weekly sprint company name. */
  maxCompanyNameLength: number;
}

export const DEFAULT_WEEKLY_RULES: WeeklyRules = {
  maxNameLength: 24,
  maxDescriptionLength: 80,
  minScenarioPool: 5,
  minEligible: 2,
  severities: [1, 2, 3],
  maxCompanyNameLength: 24,
};

const REP_TRACKS = ['consumer', 'enterprise', 'investor'] as const;
const DIFFICULTIES: readonly WeeklyDifficulty[] = ['normal', 'hard'];

function inRange(v: number | undefined, range: readonly number[]): boolean {
  const lo = range[0] ?? Number.NaN;
  const hi = range[1] ?? Number.NaN;
  return v === undefined || (Number.isFinite(v) && v >= lo && v <= hi);
}

/** True when the mutator has at least one harmful part: a rule against its key's good direction, a harmful start tweak or a ban. */
export function hasHarmfulPart(m: WeeklyMutatorDef): boolean {
  for (const r of m.rules) {
    if (!isModifierKey(r.key)) continue;
    const delta = r.op === 'mul' ? r.value - 1 : r.value;
    if (GOOD_DIRECTION[r.key] * delta < 0) return true;
  }
  const s = m.start;
  if ((s.cashMult ?? 1) < 1 || (s.staffMult ?? 1) < 1 || (s.loanFrac ?? 0) > 0 || (s.techDebtAdd ?? 0) > 0) return true;
  if ((s.rivalCashMult ?? 1) > 1 || (s.equityAdd ?? 0) < 0 || (s.followers ?? 0) > 0) return true;
  if (REP_TRACKS.some((t) => (s.rep?.[t] ?? 0) < 0)) return true;
  const b = m.bans;
  return b.loans === true || b.rounds === true || (b.ipoEraOffset ?? 0) > 0 || (b.contracts ?? []).length > 0;
}

function validateMutator(m: WeeklyMutatorDef, balance: DeepReadonly<Balance>, rules: WeeklyRules, err: Err): void {
  const W = balance.weekly;
  const at = `weekly mutator ${m.id}`;
  if (m.name.length === 0 || m.name.length > rules.maxNameLength) err('WEEKLY_TEXT', `${at}: name must be 1–${rules.maxNameLength} characters`);
  if (m.description.length === 0 || m.description.length > rules.maxDescriptionLength) {
    err('WEEKLY_TEXT', `${at}: description must be 1–${rules.maxDescriptionLength} characters`);
  }
  if (!rules.severities.includes(m.severity)) err('WEEKLY_SEVERITY', `${at}: severity ${String(m.severity)} is not one of ${rules.severities.join(', ')}`);
  for (const r of m.rules) {
    if (!isModifierKey(r.key)) {
      err('WEEKLY_RULE_KEY', `${at}: unknown modifier key "${String(r.key)}"`);
      continue;
    }
    if (kindOf(r.key) !== r.op) err('WEEKLY_RULE_OP', `${at}: ${r.key} is a '${kindOf(r.key)}' key, not '${r.op}'`);
    else if (r.op === 'mul' && !inRange(r.value, W.mulRange)) err('WEEKLY_RULE_RANGE', `${at}: ${r.key} ×${r.value} is outside [${W.mulRange.join(', ')}]`);
    else if (r.op === 'add') {
      const max = (W.addMax as Readonly<Partial<Record<string, number>>>)[r.key];
      if (max === undefined) err('WEEKLY_RULE_RANGE', `${at}: ${r.key} may not be an 'add' rule (not in weekly.addMax)`);
      else if (!(Number.isFinite(r.value) && Math.abs(r.value) <= max)) err('WEEKLY_RULE_RANGE', `${at}: ${r.key} ${r.value} exceeds ±${max}`);
    }
    if (r.weeks !== 'run' && !(Number.isInteger(r.weeks) && r.weeks >= 1 && r.weeks <= balance.time.endTick)) {
      err('WEEKLY_RULE_WEEKS', `${at}: ${r.key} weeks ${String(r.weeks)} must be 'run' or a whole number in [1, ${balance.time.endTick}]`);
    }
    if (r.eras !== undefined) {
      const [lo, hi] = r.eras;
      const maxEra = balance.world.eraCount;
      if (!(Number.isInteger(lo) && Number.isInteger(hi) && lo >= 1 && lo <= hi && hi <= maxEra)) {
        err('WEEKLY_RULE_ERAS', `${at}: ${r.key} eras [${String(lo)}, ${String(hi)}] must be whole eras with 1 ≤ lo ≤ hi ≤ ${maxEra}`);
      }
    }
  }
  const R = W.startRanges;
  const s = m.start;
  const checks: [string, number | undefined, readonly number[]][] = [
    ['cashMult', s.cashMult, R.cashMult],
    ['staffMult', s.staffMult, R.staffMult],
    ['loanFrac', s.loanFrac, R.loanFrac],
    ['techDebtAdd', s.techDebtAdd, R.techDebtAdd],
    ['equityAdd', s.equityAdd, R.equityAdd],
    ['rivalCashMult', s.rivalCashMult, R.rivalCashMult],
    ['ipoEraOffset', m.bans.ipoEraOffset, R.ipoEraOffset],
    ['followers', s.followers, R.followers],
    ...REP_TRACKS.map((t): [string, number | undefined, readonly number[]] => [`rep.${t}`, s.rep?.[t], R.rep]),
  ];
  for (const [name, v, range] of checks) if (!inRange(v, range)) err('WEEKLY_START_RANGE', `${at}: ${name} ${String(v)} is outside [${range.join(', ')}]`);
  if (m.bans.ipoEraOffset !== undefined && !Number.isInteger(m.bans.ipoEraOffset)) err('WEEKLY_START_RANGE', `${at}: ipoEraOffset must be a whole number`);
  if (s.followers !== undefined && !Number.isInteger(s.followers)) err('WEEKLY_START_RANGE', `${at}: followers must be a whole number`);
  const ch = m.bans.contracts ?? [];
  for (const c of ch) if (!(CHANNELS as readonly string[]).includes(c)) err('WEEKLY_BAN', `${at}: unknown contract channel "${String(c)}"`);
  if (new Set(ch).size !== ch.length) err('WEEKLY_BAN', `${at}: a contract channel is banned twice`);
  if (!hasHarmfulPart(m)) err('WEEKLY_NO_HARM', `${at}: every mutator needs a harmful part (a rule, a start tweak or a ban)`);
}

/** Validates `data.weeklyMutators`, `data.weeklyBannedPairs` and `balance.weekly` (weekly-m36.md §3). */
export function validateWeekly(data: GameData, err: Err, balance: DeepReadonly<Balance> = BALANCE, rules: WeeklyRules = DEFAULT_WEEKLY_RULES): void {
  const W = balance.weekly;
  const ids = new Set<string>();
  const scenarioIds = new Set(data.scenarios.map((s) => s.id));
  for (const m of data.weeklyMutators) {
    if (ids.has(m.id)) err('WEEKLY_DUPLICATE_ID', `duplicate weekly mutator id "${m.id}"`);
    ids.add(m.id);
    validateMutator(m, balance, rules, err);
    for (const sc of m.excludeScenarios) if (!scenarioIds.has(sc)) err('WEEKLY_SCENARIO', `weekly mutator ${m.id}: unknown excluded scenario "${sc}"`);
    for (const sc of m.excludeSprintScenarios ?? []) {
      if (!scenarioIds.has(sc)) err('WEEKLY_SCENARIO', `weekly mutator ${m.id}: unknown sprint-excluded scenario "${sc}"`);
      if (m.sprintOnly === true) err('WEEKLY_SCENARIO', `weekly mutator ${m.id}: sprint-only, so use excludeScenarios`);
    }
    for (const sc of m.excludeSprintHard ?? []) {
      if (!scenarioIds.has(sc)) err('WEEKLY_SCENARIO', `weekly mutator ${m.id}: unknown Hard-sprint-excluded scenario "${sc}"`);
    }
  }

  const seenPairs = new Set<string>();
  for (const [a, b] of data.weeklyBannedPairs) {
    if (!ids.has(a) || !ids.has(b)) err('WEEKLY_PAIR', `banned pair ${a} + ${b}: unknown mutator id`);
    if (a === b) err('WEEKLY_PAIR', `banned pair ${a} + ${b}: a mutator can't be paired with itself`);
    const key = [a, b].sort().join('|');
    if (seenPairs.has(key)) err('WEEKLY_PAIR', `banned pair ${a} + ${b} is listed twice`);
    seenPairs.add(key);
  }

  const pool = W.scenarioPool;
  if (pool.length < rules.minScenarioPool) err('WEEKLY_POOL', `the weekly scenario pool has ${pool.length} scenarios, need at least ${rules.minScenarioPool}`);
  if (new Set(pool).size !== pool.length) err('WEEKLY_POOL', 'the weekly scenario pool lists a scenario twice');
  for (const id of pool) if (!scenarioIds.has(id)) err('WEEKLY_POOL', `the weekly scenario pool names unknown scenario "${id}"`);
  for (const d of W.difficulties) if (!DIFFICULTIES.includes(d.id) || !(d.weight > 0)) err('WEEKLY_DIFFICULTY', `weekly difficulty ${String(d.id)} must be normal or hard with a weight > 0`);
  for (const id of Object.keys(W.scenarioBudget)) if (!scenarioIds.has(id)) err('WEEKLY_POOL', `weekly.scenarioBudget names unknown scenario "${id}"`);

  // M39 G: with sprints on, every pool scenario has a sprint target; company names fit; a mutator that copies the
  // start products excludes every pool scenario without any (it would be inert there).
  for (const sc of data.scenarios) {
    if (sc.sprintTarget !== undefined && !(Number.isFinite(sc.sprintTarget) && sc.sprintTarget > 0)) err('WEEKLY_SPRINT', `scenario ${sc.id}: sprintTarget must be > 0`);
    if (sc.companyName !== undefined && (sc.companyName.trim().length === 0 || sc.companyName.length > rules.maxCompanyNameLength)) {
      err('WEEKLY_SPRINT', `scenario ${sc.id}: companyName must be 1–${rules.maxCompanyNameLength} characters`);
    }
    const extra = sc.sprintStart?.ownedTechs ?? [];
    if (sc.sprintStart !== undefined && extra.length === 0 && (sc.sprintStart.rules ?? []).length === 0) {
      err('WEEKLY_SPRINT', `scenario ${sc.id}: sprintStart has no techs and no rules`);
    }
    for (const r of sc.sprintStart?.rules ?? []) {
      const ok = isModifierKey(r.key) && kindOf(r.key) === r.op && Number.isFinite(r.value) && (r.op === 'add' || r.value > 0) && Number.isInteger(r.weeks) && r.weeks > 0;
      if (!ok) err('WEEKLY_SPRINT', `scenario ${sc.id}: sprintStart rule ${r.key} needs a known key, its own op, a finite value (mul > 0) and whole weeks > 0`);
    }
    if (new Set(extra).size !== extra.length) err('WEEKLY_SPRINT', `scenario ${sc.id}: sprintStart.ownedTechs repeats a tech`);
    for (const t of extra) if (sc.ownedTechs.includes(t)) err('WEEKLY_SPRINT', `scenario ${sc.id}: sprintStart tech ${t} is already owned`);
    // Unknown ids and era limits are checked on the applied start (scenarioErrors in the pool loop below).
    for (const m of scenarioErrors(withSprintStart(sc, balance), data, balance)) err('WEEKLY_SPRINT', `scenario ${sc.id} sprint start: ${m}`);
  }
  for (const id of pool) {
    const scenario = data.scenarios.find((s) => s.id === id);
    if (!scenario) continue;
    if (sprintsOn(balance) && scenario.sprintTarget === undefined) err('WEEKLY_SPRINT', `weekly pool scenario ${id} has no sprintTarget`);
    if (scenario.products.length > 0) continue;
    for (const m of data.weeklyMutators) {
      if ((m.start.followers ?? 0) > 0 && !m.excludeScenarios.includes(id)) err('WEEKLY_SCENARIO', `weekly mutator ${m.id}: copies start products, so it must exclude ${id} (none)`);
    }
  }

  // Every pool scenario × difficulty: enough eligible mutators, and every drawable set builds a consistent start.
  for (const id of pool) {
    const scenario = data.scenarios.find((s) => s.id === id);
    if (!scenario) continue;
    for (const d of DIFFICULTIES) {
      const eligible = eligibleMutators(id, d, data, balance);
      if (eligible.length < rules.minEligible) err('WEEKLY_ELIGIBLE', `weekly ${id} on ${d}: ${eligible.length} eligible mutators, need at least ${rules.minEligible}`);
      for (const set of legalMutatorSets(id, d, data, balance)) {
        for (const m of scenarioErrors(applyMutators(withSprintStart(scenario, balance), set, balance), data, balance)) {
          err('WEEKLY_START', `weekly ${id} with ${set.map((x) => x.id).join(' + ')}: ${m}`);
        }
      }
    }
  }
}

export interface WeeklySummary {
  mutators: number;
  bannedPairs: number;
  pool: number;
  /** Fewest eligible mutators over pool scenarios × difficulties. */
  minEligible: number;
}

export function summarizeWeekly(data: GameData, balance: DeepReadonly<Balance> = BALANCE): WeeklySummary {
  let minEligible = Number.POSITIVE_INFINITY;
  for (const id of balance.weekly.scenarioPool) for (const d of DIFFICULTIES) minEligible = Math.min(minEligible, eligibleMutators(id, d, data, balance).length);
  return { mutators: data.weeklyMutators.length, bannedPairs: data.weeklyBannedPairs.length, pool: balance.weekly.scenarioPool.length, minEligible };
}
