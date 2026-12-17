// PASS/FAIL evaluation of the GAME_DESIGN "Strategy depth requirements (testable)". Pure function of a lean
// per-bot result set, so it can be unit-tested on synthetic data.
import { median, pct, wilson } from './stats';
import type { BotKind } from './bots/types';

/** Thresholds straight from docs/GAME_DESIGN.md. These are design requirements, not tuning knobs. */
export const REQUIREMENTS = {
  randomLossMin: 0.95,
  naiveLossMin: 0.8,
  strategyMinBots: 4,
  strategyWinMin: 0.25,
  strategyWinMax: 0.6,
  strategySpreadMax: 0.15,
  doctrineWinShareMin: 0.1,
  medianWinTickMin: 2000,
} as const;

export const RANDOM_BOT_ID = 'random';
export const NAIVE_BOT_ID = 'naive';

/** Float slack so a spread of exactly 15 pp passes despite rounding. */
const EPS = 1e-9;

export interface BotResultSet {
  id: string;
  kind: BotKind;
  /** Finished runs (won + lost). Unfinished and errored runs are excluded from every rate. */
  runs: number;
  wins: number;
  /** End tick of every winning run. */
  winTicks: number[];
  /** Doctrine node id → number of this bot's winning runs that chose it. */
  doctrineWins: Record<string, number>;
  /** Probes built on a strategy bot plus one behaviour: the parent bot's id (the parent rule below); else absent/null. */
  parent?: string | null;
}

export interface RequirementInput {
  bots: BotResultSet[];
  /** Every doctrine option in the game (gameData.doctrineGroups[*].options). */
  doctrines: string[];
  /** The run's difficulty (the probe rule applies on Hard only); omitted = Hard. */
  difficulty?: string;
}

/** A probe (degenerate-play bot) winning at least this often on Hard fails "no dominant strategy" (bots.md §7)… */
export const PROBE_WIN_MAX = 0.05;
/**
 * … unless it is built on a strategy bot (`parent`) and wins at least this much less than that bot in the same run:
 * a probe that plays worse than its parent is not an exploit (M28 chunk D round 2, bots.md §7).
 */
export const PROBE_PARENT_MARGIN = 0.15;

/**
 * Probe gate for one probe: wins < PROBE_WIN_MAX, or (parent in this run) rate ≤ parent's rate − PROBE_PARENT_MARGIN.
 * `note` names the rate and, for a probe with a parent in the run, the parent comparison.
 */
export function probeVerdict(probe: BotResultSet, bots: readonly BotResultSet[]): { pass: boolean; note: string } {
  const r = rate(probe);
  const under = r + EPS < PROBE_WIN_MAX;
  const parent = probe.parent ? bots.find((b) => b.id === probe.parent && b.runs > 0) : undefined;
  if (!parent) return { pass: under, note: `${probe.id} ${pct(r, 1)}` };
  const pr = rate(parent);
  const gap = pr - r;
  const below = gap + EPS >= PROBE_PARENT_MARGIN;
  return {
    pass: under || below,
    note: `${probe.id} ${pct(r, 1)} vs parent ${parent.id} ${pct(pr, 1)} (${(gap * 100).toFixed(1)} pp below; needs ≥ ${String(PROBE_PARENT_MARGIN * 100)})`,
  };
}

export type RequirementId =
  | 'random-loses'
  | 'naive-loses'
  | 'strategy-band'
  | 'no-dominant'
  | 'doctrine-coverage'
  | 'victory-length';

export type RequirementStatus = 'PASS' | 'FAIL' | 'NO DATA';

export interface RequirementResult {
  id: RequirementId;
  requirement: string;
  target: string;
  measured: string;
  status: RequirementStatus;
  /** The 95% CI of a measured rate straddles the threshold: more runs needed to be sure. */
  marginal: boolean;
  notes: string;
}

function rate(b: BotResultSet): number {
  return b.runs > 0 ? b.wins / b.runs : 0;
}

function lossRule(
  id: RequirementId,
  requirement: string,
  bot: BotResultSet | undefined,
  min: number,
): RequirementResult {
  const target = `loss rate ≥ ${pct(min, 0)}`;
  if (!bot || bot.runs === 0) {
    return { id, requirement, target, measured: '—', status: 'NO DATA', marginal: false, notes: 'bot not run' };
  }
  const losses = bot.runs - bot.wins;
  const ci = wilson(losses, bot.runs);
  const loss = losses / bot.runs;
  return {
    id,
    requirement,
    target,
    measured: `${pct(loss)} (95% CI ${pct(ci.lo)}–${pct(ci.hi)}, n=${bot.runs})`,
    status: loss + EPS >= min ? 'PASS' : 'FAIL',
    marginal: ci.lo < min && ci.hi >= min,
    notes: '',
  };
}

/** Largest group of rates (sorted ascending) whose max − min ≤ spread. Returns [start, size]. */
function widestTightGroup(sorted: readonly number[], spread: number): [number, number] {
  let best: [number, number] = [0, 0];
  let j = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (j < i) j = i;
    while (j + 1 < sorted.length && (sorted[j + 1] as number) - (sorted[i] as number) <= spread + EPS) j += 1;
    const size = j - i + 1;
    if (size > best[1]) best = [i, size];
  }
  return best;
}

function strategyBand(strategy: BotResultSet[]): RequirementResult {
  const R = REQUIREMENTS;
  const base = {
    id: 'strategy-band' as const,
    requirement: `≥ ${R.strategyMinBots} distinct strategy bots each win ${pct(R.strategyWinMin, 0)}–${pct(R.strategyWinMax, 0)}, within ${R.strategySpreadMax * 100} pp of each other`,
    target: `≥ ${R.strategyMinBots} bots in band, spread ≤ ${R.strategySpreadMax * 100} pp`,
  };
  if (strategy.length < R.strategyMinBots) {
    return { ...base, measured: `${strategy.length} strategy bot(s) run`, status: 'NO DATA', marginal: false, notes: `needs ≥ ${R.strategyMinBots} strategy bots in the run` };
  }
  const all = strategy.map((b) => ({ id: b.id, r: rate(b), ci: wilson(b.wins, b.runs) })).sort((a, b) => a.r - b.r || (a.id < b.id ? -1 : 1));
  const inBand = all.filter((x) => x.r + EPS >= R.strategyWinMin && x.r <= R.strategyWinMax + EPS);
  const [start, size] = widestTightGroup(
    inBand.map((x) => x.r),
    R.strategySpreadMax,
  );
  const group = inBand.slice(start, start + size);
  const pass = size >= R.strategyMinBots;
  const marginal = all.some(
    (x) => (x.ci.lo < R.strategyWinMin && x.ci.hi >= R.strategyWinMin) || (x.ci.lo <= R.strategyWinMax && x.ci.hi > R.strategyWinMax),
  );
  const first = group[0];
  const last = group[group.length - 1];
  const spread = first && last ? (last.r - first.r) * 100 : 0;
  return {
    ...base,
    measured: all.map((x) => `${x.id} ${pct(x.r, 0)}`).join(', '),
    status: pass ? 'PASS' : 'FAIL',
    marginal,
    notes: `${inBand.length} in band; tightest group: ${size} bot(s)${size > 0 ? `, spread ${spread.toFixed(1)} pp` : ''}`,
  };
}

function noDominant(bots: BotResultSet[], strategy: BotResultSet[], hard: boolean): RequirementResult {
  const R = REQUIREMENTS;
  const base = {
    id: 'no-dominant' as const,
    requirement: 'No single dominant strategy',
    target: `no bot > ${pct(R.strategyWinMax, 0)}; best strategy ≤ ${R.strategySpreadMax * 100} pp above the ${R.strategyMinBots}th best; every probe < ${pct(PROBE_WIN_MAX, 0)} or ≥ ${String(PROBE_PARENT_MARGIN * 100)} pp below its parent bot`,
  };
  const ran = bots.filter((b) => b.runs > 0);
  if (ran.length === 0) return { ...base, measured: '—', status: 'NO DATA', marginal: false, notes: 'no runs' };
  const over = ran.filter((b) => b.kind !== 'probe' && rate(b) > R.strategyWinMax + EPS);
  // Degenerate-play probes: a probe winning ≥ 5% on Hard is a dominant degenerate strategy, unless it is built on a
  // strategy bot and wins ≥ PROBE_PARENT_MARGIN less than that bot (it plays worse than its parent: no exploit).
  const probeWins = ran.filter((b) => b.kind === 'probe' && rate(b) + EPS >= PROBE_WIN_MAX);
  const verdicts = probeWins.map((b) => probeVerdict(b, ran));
  const probeFail = hard && verdicts.some((v) => !v.pass);
  const sRates = strategy.map(rate).sort((a, b) => b - a);
  const best = sRates[0];
  const nth = sRates[R.strategyMinBots - 1];
  const lead = best !== undefined && nth !== undefined ? best - nth : null;
  const leadFail = lead !== null && lead > R.strategySpreadMax + EPS;
  const top = [...ran].filter((b) => b.kind !== 'probe').sort((a, b) => rate(b) - rate(a) || (a.id < b.id ? -1 : 1))[0];
  const parts = [top ? `top: ${top.id} ${pct(rate(top), 0)}` : ''];
  if (lead !== null) parts.push(`lead over #${R.strategyMinBots} strategy: ${(lead * 100).toFixed(1)} pp`);
  const notes = [
    over.length > 0 ? `over ${pct(R.strategyWinMax, 0)}: ${over.map((b) => b.id).join(', ')}` : '',
    lead === null ? `lead check skipped (< ${R.strategyMinBots} strategy bots)` : '',
    probeWins.length > 0
      ? `probe(s) winning ≥ ${pct(PROBE_WIN_MAX, 0)}: ${verdicts.map((v) => `${v.note}: ${v.pass ? 'ok' : 'FAIL'}`).join(', ')}${hard ? '' : ' (counts on Hard only)'}`
      : '',
  ]
    .filter((x) => x !== '')
    .join('; ');
  return {
    ...base,
    measured: parts.filter((x) => x !== '').join('; '),
    status: over.length > 0 || leadFail || probeFail ? 'FAIL' : 'PASS',
    marginal: false,
    notes,
  };
}

function doctrineCoverage(strategy: BotResultSet[], doctrines: readonly string[]): RequirementResult {
  const R = REQUIREMENTS;
  const base = {
    id: 'doctrine-coverage' as const,
    requirement: `Every doctrine is chosen by at least one winning bot in ≥ ${pct(R.doctrineWinShareMin, 0)} of its wins`,
    target: `${doctrines.length}/${doctrines.length} doctrines covered`,
  };
  if (strategy.length === 0) return { ...base, measured: '—', status: 'NO DATA', marginal: false, notes: 'no strategy bots run' };
  const winners = strategy.filter((b) => b.wins > 0);
  const missing = doctrines.filter(
    (d) => !winners.some((b) => (b.doctrineWins[d] ?? 0) / b.wins + EPS >= R.doctrineWinShareMin),
  );
  const covered = doctrines.length - missing.length;
  const shown = missing.slice(0, 8).join(', ') + (missing.length > 8 ? `, +${missing.length - 8} more` : '');
  return {
    ...base,
    measured: `${covered}/${doctrines.length} covered`,
    status: missing.length === 0 && doctrines.length > 0 ? 'PASS' : 'FAIL',
    marginal: false,
    notes: winners.length === 0 ? 'no strategy-bot wins' : missing.length > 0 ? `missing: ${shown}` : 'strategy bots only (baseline wins excluded)',
  };
}

function victoryLength(bots: BotResultSet[]): RequirementResult {
  const R = REQUIREMENTS;
  const base = {
    id: 'victory-length' as const,
    requirement: `Median run that ends in victory lasts ≥ ${R.medianWinTickMin.toLocaleString('en-US')} ticks`,
    target: `median win tick ≥ ${R.medianWinTickMin}`,
  };
  const ticks = bots.flatMap((b) => b.winTicks);
  const m = median(ticks);
  if (m === null) return { ...base, measured: 'no victories', status: 'NO DATA', marginal: false, notes: '' };
  return {
    ...base,
    measured: `${Math.round(m)} (n=${ticks.length} wins, all bots)`,
    status: m >= R.medianWinTickMin ? 'PASS' : 'FAIL',
    marginal: false,
    notes: '',
  };
}

export function evaluateRequirements(input: RequirementInput): RequirementResult[] {
  const byId = new Map(input.bots.map((b) => [b.id, b]));
  const strategy = input.bots.filter((b) => b.kind === 'strategy' && b.runs > 0);
  return [
    lossRule('random-loses', 'Random-action bot loses ≥ 95% of runs', byId.get(RANDOM_BOT_ID), REQUIREMENTS.randomLossMin),
    lossRule('naive-loses', 'Naive "research everything, max hiring" bot loses ≥ 80%', byId.get(NAIVE_BOT_ID), REQUIREMENTS.naiveLossMin),
    strategyBand(strategy),
    noDominant(input.bots, strategy, (input.difficulty ?? 'hard') === 'hard'),
    doctrineCoverage(strategy, input.doctrines),
    victoryLength(input.bots),
  ];
}

export function allPass(results: readonly RequirementResult[]): boolean {
  return results.length > 0 && results.every((r) => r.status === 'PASS');
}
