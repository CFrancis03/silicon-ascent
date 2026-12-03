// Display helpers for meta-progression content: effect text, unlock conditions, node states. No game logic;
// the sim decides what is legal (validateLoadout, buyNodeError, the cap resolver).
import { gameData } from '../../data';
import { BALANCE } from '../../data/balance';
import { buyNodeError, founderIndex, isHarmfulEffect } from '../../sim';
import type { AchievementDef, FounderNodeDef, MetaEffect, MetaProfile, RunSummary, ScenarioDef } from '../../sim';
import { PATH_LABEL } from '../pathLabels';

export const NODE_INDEX = founderIndex(gameData);

const KEY_LABEL: Record<string, string> = {
  'rp.hardware': 'Hardware research',
  'rp.software': 'Software research',
  'rp.data': 'Data research',
  'rp.all': 'All research',
  fundingValuation: 'Funding valuation',
  boardPressure: 'Board pressure',
  marketingEff: 'Marketing effectiveness',
  salesEff: 'Sales effectiveness',
  techDebtGain: 'Tech debt gain',
  privacyRisk: 'Privacy risk',
  opsCapacity: 'Ops capacity',
  moonshotCost: 'Moonshot cost',
  burnoutGain: 'Burnout gain',
  rentCost: 'Rent',
  quitChance: 'Quit chance',
  candidateSkill: 'Candidate skill',
  observedDiscount: 'Rival-research discount',
};

export interface EffectLine {
  text: string;
  harmful: boolean;
}

const signed = (n: number, unit: string, digits = 0): string => `${n >= 0 ? '+' : '-'}${Math.abs(n).toFixed(digits)}${unit}`;

/** One effect as text ("Hardware research +6%") and whether it is a drawback. */
export function effectLine(e: MetaEffect): EffectLine {
  const harmful = isHarmfulEffect(e, BALANCE);
  if (e.kind === 'startCash') return { text: `Start cash ${signed((e.value - 1) * 100, '%')}`, harmful };
  if (e.kind === 'startRep') return { text: `Start ${e.track} reputation ${signed(e.value, '')}`, harmful };
  const label = KEY_LABEL[e.key] ?? e.key;
  if (e.key === 'candidateSkill') return { text: `${label} ${signed(e.value, ' pts')}`, harmful };
  if (e.key === 'observedDiscount') return { text: `${label} ${signed(e.value * 100, ' pts')}`, harmful };
  return { text: `${label} ${signed((e.value - 1) * 100, '%')}`, harmful };
}

export function nodeEffectLines(n: FounderNodeDef): EffectLine[] {
  return n.effects.map(effectLine);
}

export const KIND_LABEL: Record<FounderNodeDef['kind'], string> = {
  trait: 'Trait',
  passive: 'Passive',
  slot: 'Slot',
  qol: 'Perk',
  cosmetic: 'Cosmetic',
};

/** Prerequisites as readable text, e.g. "Hacker, and one of Tinkerer / Dealmaker". Empty when there are none. */
export function prereqText(n: FounderNodeDef): string {
  const name = (id: string): string => NODE_INDEX.get(id)?.name ?? id;
  const parts: string[] = [];
  if (n.prereqs.all.length > 0) parts.push(n.prereqs.all.map(name).join(', '));
  if (n.prereqs.any.length > 0) parts.push(`one of ${n.prereqs.any.map(name).join(' / ')}`);
  if (n.prereqs.minPassives > 0) parts.push(`${String(n.prereqs.minPassives)} passives owned`);
  return parts.join(' and ');
}

export type NodeState = 'owned' | 'affordable' | 'needs-lp' | 'locked';

/** owned / affordable (buyable now) / needs-lp (prereqs met, short of LP) / locked (a prerequisite is missing). */
export function nodeState(p: MetaProfile, n: FounderNodeDef): NodeState {
  if (p.owned.includes(n.id)) return 'owned';
  const err = buyNodeError(p, n.id, gameData);
  if (err === null) return 'affordable';
  return err.startsWith('Needs ') ? 'needs-lp' : 'locked';
}

/** Prerequisite depth: 0 for nodes without prerequisites, else 1 + the deepest prerequisite. */
export function nodeDepth(n: FounderNodeDef, seen: ReadonlySet<string> = new Set()): number {
  if (seen.has(n.id)) return 0;
  const next = new Set(seen).add(n.id);
  let d = -1;
  for (const id of [...n.prereqs.all, ...n.prereqs.any]) {
    const pre = NODE_INDEX.get(id);
    if (pre) d = Math.max(d, nodeDepth(pre, next));
  }
  return d + 1;
}

export function achievementById(id: string): AchievementDef | undefined {
  return gameData.achievements.find((a) => a.id === id);
}

export function scenarioById(id: string): ScenarioDef | undefined {
  return gameData.scenarios.find((s) => s.id === id);
}

export function scenarioYear(s: ScenarioDef): number {
  return 1978 + Math.floor(s.startTick / 52);
}

/** How a locked scenario is unlocked (achievement and/or LP). */
export function unlockText(s: ScenarioDef): string {
  const parts: string[] = [];
  if (s.unlock.achievementId !== null) {
    const a = achievementById(s.unlock.achievementId);
    parts.push(`Earn "${a?.name ?? s.unlock.achievementId}"${a ? ` (${a.description.replace(/\.$/, '')})` : ''}`);
  }
  if (s.unlock.lpCost !== null) parts.push(`pay ${String(s.unlock.lpCost)} LP`);
  return parts.length === 0 ? 'Always available' : parts.join(', or ');
}

export const pct = (frac: number, digits = 1): string => `${(frac * 100).toFixed(digits)}%`;

export type AchState = 'earned' | 'locked' | 'hidden';

export function achievementState(p: MetaProfile, a: AchievementDef): AchState {
  if (p.achievements[a.id] !== undefined) return 'earned';
  return a.hidden ? 'hidden' : 'locked';
}

/** Progress toward a profile-wide achievement (finished runs, distinct paths ...); null when none is tracked. */
export function achievementProgress(p: MetaProfile, a: AchievementDef): { have: number; need: number; what: string } | null {
  const c = a.condition;
  if (c.kind !== 'profile') return null;
  const distinct = Object.values(p.totals.byPath).filter((n) => n > 0).length;
  const have =
    c.stat === 'finished' ? p.totals.finished
    : c.stat === 'distinctPaths' ? distinct
    : c.stat === 'scenarioWins' ? p.totals.scenarioWins.length
    : p.lifetimeLp;
  const what =
    c.stat === 'finished' ? 'runs finished'
    : c.stat === 'distinctPaths' ? 'different victory paths'
    : c.stat === 'scenarioWins' ? 'scenarios won'
    : 'lifetime LP';
  return { have: Math.min(have, c.value), need: c.value, what };
}


export function scenarioUnlocked(p: MetaProfile, s: ScenarioDef): boolean {
  return p.scenarios.includes(s.id);
}

export function outcomeLabel(o: RunSummary['outcome']): string {
  if (o.kind === 'victory') return `Won: ${PATH_LABEL[o.path]}`;
  return { bankruptcy: 'Bankrupt', fired: 'Fired', timeout: 'Timed out', sold: 'Sold' }[o.reason] ?? o.reason;
}
