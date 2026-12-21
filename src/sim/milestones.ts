// Era milestones (docs/specs/midlate-game.md §1.1, §1.5, §1.8): the `claimMilestone` action and the read-only views
// the UI and bots use (milestone cards, the claim preview, front-runner pressure). The weekly tracking lives in the
// victory step (systems/victory.ts `trackMilestones`). Pure; no randomness.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { runDifficulty } from './easeIn';
import { fmtMoney } from './figures';
import * as logModule from './log';
import * as mathModule from './math';
import { MILESTONE_LABEL, frontRunnerLead, milestoneTarget, victoryBars, victoryMetrics } from './systems/victory';
import type { VictoryBars } from './systems/victory';
import { DISCIPLINES, VICTORY_PATHS } from './types';
import type { ActionOf, ActionResult, Balance, DeepReadonly, GameState, MilestoneStatus, TickContext, VictoryPath } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { appendLog } = logModule;
const { clamp } = mathModule;

type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

function ctxOf(state: GameState, ctx?: ReadCtx): ReadCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

const isPath = (p: unknown): p is VictoryPath => typeof p === 'string' && (VICTORY_PATHS as readonly string[]).includes(p);

/** The status of `path`'s milestone in `era` (null outside fromEra..toEra). */
export function milestoneStatus(state: GameState, path: VictoryPath, era: number, balance: DeepReadonly<Balance>): MilestoneStatus | null {
  const M = balance.victory.milestones;
  if (era < M.fromEra || era > M.toEra) return null;
  return state.victory.milestones.status[path][era - M.fromEra] ?? null;
}

/** Why `path`'s era-`era` milestone can't be claimed now (null = it can). */
export function claimBlocked(state: GameState, path: VictoryPath, era: number, balance: DeepReadonly<Balance>): string | null {
  const M = balance.victory.milestones;
  if (!isPath(path)) return 'Unknown victory path.';
  if (!Number.isInteger(era) || era < M.fromEra || era > M.toEra) return `Milestones exist in eras ${String(M.fromEra)} to ${String(M.toEra)}.`;
  if (M.shadow) return 'Milestones are tracked in shadow mode (calibration): they cannot be claimed.';
  if (state.world.era > M.toEra) return `Milestones can no longer be claimed: era ${String(M.toEra + 1)} has begun.`;
  const st = milestoneStatus(state, path, era, balance);
  if (st === 'claimed') return 'That milestone is already claimed.';
  if (st !== 'met') return 'That milestone has not been met.';
  return null;
}

/**
 * claimMilestone (§1.5): status → claimed, bank[path] += bankPerClaim[path], and every active rival's grudge rises
 * by claimGrudge (capped at rivals.grudgeMax). A board seat clamps it again at the next rivals step.
 * M39 E3: every research bank also gets claimRpWeeks × this week's rpRate[d], and this week's research step skips the
 * bank cap (research.capFreeTick), so the burst is not lost to the cap before it can be spent.
 */
export function claimMilestone(state: GameState, action: ActionOf<'claimMilestone'>, ctx: TickContext): ActionResult {
  const B = ctx.balance;
  const blocked = claimBlocked(state, action.path, action.era, B);
  if (blocked) return { state, error: blocked };
  const M = B.victory.milestones;
  const ms = state.victory.milestones;
  const idx = action.era - M.fromEra;
  const row = ms.status[action.path].slice();
  row[idx] = 'claimed';
  const bank = { ...ms.bank, [action.path]: ms.bank[action.path] + M.bankPerClaim[action.path] };
  const cap = B.rivals.grudgeMax;
  const rivals = state.rivals.map((r) => (r.status === 'active' ? { ...r, grudge: clamp(r.grudge + M.claimGrudge, 0, cap) } : r));
  const s: GameState = {
    ...state,
    rivals,
    research: claimResearch(state, M.claimRpWeeks),
    victory: { ...state.victory, milestones: { ...ms, status: { ...ms.status, [action.path]: row }, bank } },
  };
  return {
    state: appendLog(s, 'warning', `Claimed the era ${String(action.era)} ${MILESTONE_LABEL[action.path]} milestone: ${claimEffectText(state, action.path, B, ctx.diff)}.`),
    error: null,
  };
}

/** M39 E3: the research slice after a claim's burst (claimRpWeeks × rpRate[d] into each bank; cap skipped this week). */
function claimResearch(state: GameState, weeks: number): GameState['research'] {
  const r = state.research;
  if (!(weeks > 0)) return r;
  const banks = { ...r.banks };
  for (const d of DISCIPLINES) banks[d] += weeks * state.company.rpRate[d];
  return { ...r, banks, capFreeTick: state.tick };
}

/** M39 E3: RP a claim would deposit now, per discipline summed (claimRpWeeks × the research rate). */
export function claimRpBurst(state: GameState, balance: DeepReadonly<Balance>): number {
  const weeks = balance.victory.milestones.claimRpWeeks;
  if (!(weeks > 0)) return 0;
  let total = 0;
  for (const d of DISCIPLINES) total += weeks * state.company.rpRate[d];
  return total;
}

/** What a claim of `path` changes, in words (the log line and the confirm). */
export function claimEffectText(state: GameState, path: VictoryPath, balance: DeepReadonly<Balance>, diff?: BarDiff): string {
  const p = claimPreview(state, path, balance, diff);
  const weeks = balance.victory.milestones.claimRpWeeks;
  const burst = weeks > 0 ? `; +${String(weeks)} weeks of research in every bank` : '';
  return `${p.barText}${burst}; every rival's grudge +${String(p.grudge)}`;
}

export interface ClaimPreview {
  path: VictoryPath;
  /** Bank before and after the claim. */
  bankBefore: number;
  bankAfter: number;
  /** The bar the bank moves, before → after, in words ("Dominance hold 104 → 97 weeks"). */
  barText: string;
  barBefore: number;
  barAfter: number;
  /** Grudge added to every active rival, and the aggression multiplier it gives a calm rival (1 + grudge / grudgeRef). */
  grudge: number;
  aggression: number;
  /** Weeks for that grudge to fade to half (1% a week). */
  halfLifeWeeks: number;
}

const roundTo = (x: number, step: number): number => Math.round(x / step) * step;

/** The difficulty row's bar multipliers (ctx.diff); absent → 1. */
type BarDiff = Readonly<Partial<Pick<TickContext['diff'], 'marketCapBarMult' | 'legacyBarMult' | 'legacyThirdPartyMult' | 'legacyEcosystemMult' | 'dominanceBarMult'>>>;

function barsAt(state: GameState, balance: DeepReadonly<Balance>, bank: Record<VictoryPath, number>, diff?: BarDiff): VictoryBars {
  return victoryBars({ ...state, victory: { ...state.victory, milestones: { ...state.victory.milestones, bank } } }, balance, diff);
}

/** The effect of claiming one more `path` milestone (§1.8 claim confirm). */
export function claimPreview(state: GameState, path: VictoryPath, balance: DeepReadonly<Balance>, diff?: BarDiff): ClaimPreview {
  const M = balance.victory.milestones;
  const bank0 = state.victory.milestones.bank;
  const bank1 = { ...bank0, [path]: bank0[path] + M.bankPerClaim[path] };
  const before = victoryBars(state, balance, diff);
  const after = barsAt(state, balance, bank1, diff);
  let barText: string;
  let barBefore: number;
  let barAfter: number;
  switch (path) {
    case 'dominance':
      barBefore = before.dominanceHold;
      barAfter = after.dominanceHold;
      barText = `Dominance hold ${String(barBefore)} → ${String(barAfter)} weeks`;
      break;
    case 'legacy':
      barBefore = before.legacyHold;
      barAfter = after.legacyHold;
      barText = `Legacy hold ${String(barBefore)} → ${String(barAfter)} weeks`;
      break;
    case 'marketCap':
      barBefore = before.marketCapThreshold;
      barAfter = after.marketCapThreshold;
      barText = `Market Cap bar ${fmtMoney(barBefore)} → ${fmtMoney(barAfter)}`;
      break;
    case 'moonshot':
      barBefore = before.moonshot.costMult;
      barAfter = after.moonshot.costMult;
      barText = `victory moonshot cost ${String(Math.round((1 - bank1.moonshot) * 100))}% of normal (was ${String(Math.round((1 - bank0.moonshot) * 100))}%)`;
      break;
  }
  const R = balance.rivals;
  const halfLifeWeeks = R.grudgeDecay > 0 ? Math.round(Math.log(2) / -Math.log(1 - R.grudgeDecay)) : 0;
  return {
    path,
    bankBefore: bank0[path],
    bankAfter: bank1[path],
    barText,
    barBefore,
    barAfter,
    grudge: M.claimGrudge,
    aggression: roundTo(1 + M.claimGrudge / R.grudgeRef, 0.01),
    halfLifeWeeks,
  };
}

export interface MilestoneEraView {
  era: number;
  target: number;
  /** 'missed' = an era already past whose milestone was never met. */
  status: MilestoneStatus | 'missed';
}

export interface MilestoneCardView {
  path: VictoryPath;
  label: string;
  /** This era's target (null outside the milestone eras). */
  target: number | null;
  /** This week's metric. */
  value: number;
  /** Weeks held at or above the target in a row, and the weeks needed. */
  weeks: number;
  holdWeeks: number;
  /** Every milestone era of the path. */
  eras: MilestoneEraView[];
  /** Eras with a met, unclaimed milestone that can be claimed now. */
  claimable: number[];
  /** Banked fraction. */
  bank: number;
  /** How the metric reads ("Company value / world spend"). */
  metricLabel: string;
}

const METRIC_LABEL: Readonly<Record<VictoryPath, string>> = {
  marketCap: 'Public company value / world spend',
  dominance: 'Segments dominated',
  legacy: 'Legacy share terms vs the bars',
  moonshot: 'Research vs the strongest rivals',
};

/** One card per path for the dashboard's "Next goals" (§1.8), in BALANCE.victory.order. */
export function milestoneCards(state: GameState, ctx?: ReadCtx): MilestoneCardView[] {
  const c = ctxOf(state, ctx);
  const M = c.balance.victory.milestones;
  const era = state.world.era;
  const ms = state.victory.milestones;
  return c.balance.victory.order.map((path) => {
    const eras: MilestoneEraView[] = [];
    const claimable: number[] = [];
    for (let e = M.fromEra; e <= M.toEra; e++) {
      const st = ms.status[path][e - M.fromEra] ?? 'open';
      eras.push({ era: e, target: M.targets[path][e - M.fromEra] ?? 0, status: st === 'open' && e < era ? 'missed' : st });
      if (st === 'met' && claimBlocked(state, path, e, c.balance) === null) claimable.push(e);
    }
    return {
      path,
      label: MILESTONE_LABEL[path],
      target: milestoneTarget(c.balance, path, era),
      value: ms.metric[path],
      weeks: ms.weeks[path],
      holdWeeks: M.holdWeeks,
      eras,
      claimable,
      bank: ms.bank[path],
      metricLabel: METRIC_LABEL[path],
    };
  });
}

/** True while milestones matter: eras fromEra..toEra (claims close when era toEra + 1 begins). */
export function milestonesVisible(state: GameState, balance: DeepReadonly<Balance> = BALANCE): boolean {
  const M = balance.victory.milestones;
  const era = state.world.era;
  return era >= M.fromEra && era <= M.toEra;
}

/** Milestones that turned met between two states (the UI pauses on them). */
export function newlyMetMilestones(prev: GameState, next: GameState, balance: DeepReadonly<Balance> = BALANCE): { path: VictoryPath; era: number }[] {
  const M = balance.victory.milestones;
  const out: { path: VictoryPath; era: number }[] = [];
  const a = prev.victory.milestones;
  const b = next.victory.milestones;
  if (a === b) return out;
  for (const p of VICTORY_PATHS) {
    if (a.status[p] === b.status[p]) continue;
    for (let i = 0; i < b.status[p].length; i++) if (b.status[p][i] === 'met' && a.status[p][i] !== 'met') out.push({ path: p, era: M.fromEra + i });
  }
  return out;
}

export interface PressureView {
  /** victory.pressure (0..frontRunner.max) and the aggression multiplier it gives every rival (1 + pressure). */
  pressure: number;
  mult: number;
  /** The lead it reads (0..1) and which hold sets it. */
  lead: number;
  leadPath: VictoryPath | null;
  /** The era pressure starts in, and the lead it starts at. */
  minEra: number;
  from: number;
  /** One line for the victory panel and the rivals screen. */
  text: string;
}

/** Front-runner pressure explained (§1.8 pressure chip): null before frontRunner.minEra. */
export function pressureView(state: GameState, ctx?: ReadCtx): PressureView | null {
  const c = ctxOf(state, ctx);
  const F = c.balance.rivals.frontRunner;
  if (state.world.era < F.minEra) return null;
  const v = state.victory;
  const m = victoryMetrics(state, c);
  const lead = frontRunnerLead(v, m, c.balance);
  const parts: [VictoryPath, number][] = [
    ['dominance', m.bars.dominanceHold > 0 ? v.dominanceWeeks / m.bars.dominanceHold : 0],
    ['legacy', m.bars.legacyHold > 0 ? v.legacyWeeks / m.bars.legacyHold : 0],
    ['marketCap', c.balance.victory.marketCap.holdWeeks > 0 ? v.marketCapWeeks / c.balance.victory.marketCap.holdWeeks : 0],
    ['moonshot', m.activeMoonshotMetric],
  ];
  let leadPath: VictoryPath | null = null;
  let best = 0;
  for (const [p, x] of parts) if (x > best) [leadPath, best] = [p, x];
  const pressure = v.pressure;
  const mult = 1 + pressure;
  const pct = (x: number): string => `${String(Math.round(x * 100))}%`;
  const what = leadPath === 'moonshot' ? 'through the victory moonshot' : leadPath ? `through the ${MILESTONE_LABEL[leadPath]} hold` : '';
  const text =
    pressure > 0 && leadPath
      ? `Rivals x${mult.toFixed(2)} aggressive: you are ${pct(Math.min(1, lead))} ${what}.`
      : `Rivals react to a front-runner: once a hold passes ${pct(F.from)}, they turn up to x${(1 + F.max).toFixed(2)} aggressive.`;
  return { pressure, mult, lead, leadPath, minEra: F.minEra, from: F.from, text };
}
