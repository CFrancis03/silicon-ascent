// Status badges of the segment table (docs/specs/market-ui.md §5.4). Pure.
import { MUI } from './constants';

export type BadgeKind = 'locked' | 'losing' | 'leader' | 'gaining' | 'opportunity' | 'cantBuild';

export interface BadgeInput {
  id: string;
  targetable: boolean;
  buildable: boolean;
  /** Annual $ now. */
  size: number;
  /** Annual growth this era. */
  growth: number;
  myShare: number;
  /** Your share `trendWeeks` ago; null when the history is shorter. */
  share13: number | null;
  /** Largest rival share. */
  top: number;
  /** You hold the first place in the owner shares. */
  youFirst: boolean;
}

export interface BadgeResult {
  kind: BadgeKind | null;
  /** Annual $ of spend you don't have yet in `oppHorizonYears`; set for every row eligible for Opportunity. */
  headroom: number | null;
  /** myShare − share13 (null without history). */
  delta: number | null;
}

export const BADGE_LABEL: Record<BadgeKind, string> = {
  locked: 'Locked',
  losing: 'Losing ground',
  leader: 'Leader',
  gaining: 'Gaining',
  opportunity: 'Opportunity',
  cantBuild: "Can't build yet",
};

/** Lower is more urgent: used to sort by status. */
export const BADGE_PRIORITY: Record<BadgeKind, number> = { losing: 0, opportunity: 1, leader: 2, gaining: 3, cantBuild: 4, locked: 5 };

const trendStep = (share13: number): number => Math.max(MUI.trendAbs, MUI.trendRel * share13);

export const isLosing = (i: BadgeInput): boolean => {
  if (!i.targetable || i.share13 === null || i.share13 < MUI.trendMinBase) return false;
  return i.myShare - i.share13 <= -trendStep(i.share13);
};

export const isLeader = (i: BadgeInput): boolean => i.targetable && i.youFirst && i.myShare >= MUI.leadMinShare;

export const isGaining = (i: BadgeInput): boolean => {
  if (i.share13 === null || i.myShare < MUI.trendMinBase) return false;
  return i.myShare - i.share13 >= trendStep(i.share13);
};

/** Annual $ you don't have yet, `oppHorizonYears` out, discounted when one rival already owns the segment. */
export function headroomOf(i: Pick<BadgeInput, 'size' | 'growth' | 'myShare' | 'top'>): number {
  return i.size * (1 + i.growth) ** MUI.oppHorizonYears * (1 - i.myShare) * (1 - MUI.oppLeaderWeight * i.top);
}

/** One badge per row, first matching rule wins; Opportunity goes to the best eligible rows by headroom. */
export function computeBadges(rows: readonly BadgeInput[]): Map<string, BadgeResult> {
  const out = new Map<string, BadgeResult>();
  const eligible: { id: string; headroom: number; order: number }[] = [];
  rows.forEach((i, order) => {
    const delta = i.share13 === null ? null : i.myShare - i.share13;
    const losing = isLosing(i);
    const leader = isLeader(i);
    let headroom: number | null = null;
    if (i.targetable && i.buildable && !leader && !losing) {
      headroom = Math.max(0, headroomOf(i));
      eligible.push({ id: i.id, headroom, order });
    }
    out.set(i.id, { kind: null, headroom, delta });
  });
  const total = eligible.reduce((a, e) => a + e.headroom, 0);
  const winners = new Set(
    [...eligible]
      .sort((a, b) => b.headroom - a.headroom || a.order - b.order)
      .slice(0, MUI.oppMaxBadges)
      .filter((e) => e.headroom > 0 && e.headroom >= MUI.oppMinFracOfTotal * total)
      .map((e) => e.id),
  );
  for (const i of rows) {
    const r = out.get(i.id);
    if (!r) continue;
    let kind: BadgeKind | null = null;
    if (!i.targetable) kind = 'locked';
    else if (isLosing(i)) kind = 'losing';
    else if (isLeader(i)) kind = 'leader';
    else if (isGaining(i)) kind = 'gaining';
    else if (winners.has(i.id)) kind = 'opportunity';
    else if (!i.buildable) kind = 'cantBuild';
    r.kind = kind;
  }
  return out;
}
