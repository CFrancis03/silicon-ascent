// The plain-language headline (docs/specs/market-ui.md §5.2): a position sentence, then a money sentence. Pure.
import { MUI } from './constants';
import { fmtShare } from './rows';
import type { SegRow } from './rows';

/** A text run, or a segment name that selects its row. */
export type HeadlinePart = string | { segmentId: string; label: string };
export type HeadlineSentence = HeadlinePart[];

export interface HeadlineInput {
  rows: readonly SegRow[];
  liveProducts: number;
  /** Target segment ids of products in development, newest last. */
  developing: readonly string[];
  /** Name of the current era. */
  eraName: string;
  /** Weeks since the current era began; null at game start (era 1). */
  weeksSinceEra: number | null;
}

const seg = (r: Pick<SegRow, 'id' | 'name'>): HeadlinePart => ({ segmentId: r.id, label: r.name });

/** Plain text of a sentence. */
export const sentenceText = (s: HeadlineSentence): string => s.map((p) => (typeof p === 'string' ? p : p.label)).join('');

function position(i: HeadlineInput): HeadlineSentence {
  const targetable = i.rows.filter((r) => r.targetable);
  if (i.liveProducts === 0) {
    const target = i.developing.length > 0 ? i.rows.find((r) => r.id === i.developing[i.developing.length - 1]) : undefined;
    if (i.developing.length === 0) return ['You have nothing on sale yet.'];
    return target ? ['Your first product is in development, aimed at ', seg(target), '.'] : ['Your first product is in development.'];
  }
  const leading = targetable.filter((r) => r.badge.kind === 'leader');
  const losing = targetable.filter((r) => r.badge.kind === 'losing');
  const worst = [...losing].sort((a, b) => (a.delta ?? 0) - (b.delta ?? 0) || a.order - b.order)[0];
  if (leading.length > 0) {
    const head = `You lead ${String(leading.length)} of ${String(targetable.length)} segments`;
    return worst ? [`${head}, but you are losing ground in `, seg(worst), '.'] : [`${head}.`];
  }
  const best = [...targetable].sort((a, b) => b.myShare - a.myShare || b.size - a.size || a.order - b.order)[0];
  if (!best || best.myShare <= 0) return ['You lead no segment yet.'];
  const slipping = best.badge.kind === 'losing';
  // Led needs the top share as well as the minimum: say who is ahead when the share alone would have qualified (M24).
  const ahead = best.leader && !best.leader.isYou ? best.leader : null;
  if (best.myShare >= MUI.leadMinShare && ahead) {
    return ['You lead no segment. Your best is ', seg(best), ` at ${fmtShare(best.myShare)}${slipping ? ', and it is slipping' : ''}, second to ${ahead.name} (${fmtShare(ahead.share)}): leading needs the top share as well as ${fmtShare(MUI.leadMinShare)}.`];
  }
  return ['You lead no segment. Your best is ', seg(best), ` at ${fmtShare(best.myShare)}${slipping ? ', and it is slipping' : ''} (a segment counts as led from ${fmtShare(MUI.leadMinShare)} share).`];
}

function money(i: HeadlineInput): HeadlineSentence {
  if (i.weeksSinceEra !== null && i.weeksSinceEra <= MUI.eraNewsWeeks) return [`${i.eraName} began: segment sizes and buyer tastes have shifted.`];
  const targetable = i.rows.filter((r) => r.targetable);
  if (!targetable.some((r) => r.buildable)) return ['No market is open to you yet. Unlock a product category on the Tech Tree.'];
  const opps = i.rows.filter((r) => r.badge.kind === 'opportunity').sort((a, b) => (b.badge.headroom ?? 0) - (a.badge.headroom ?? 0) || a.order - b.order);
  const top = opps[0];
  if (!top) {
    const anyLosing = i.rows.some((r) => r.badge.kind === 'losing');
    return [anyLosing ? 'No clear opening right now. Fix the segments you are losing first.' : 'No clear opening right now. New categories on the Tech Tree reach more buyers.'];
  }
  if (top.yours.length === 0) {
    const fastest = Math.max(...targetable.map((r) => r.growth));
    return top.growth >= fastest ? [seg(top), ' is growing fastest and you have no product there.'] : [seg(top), ' is the biggest opening, and you have no product there.'];
  }
  return [seg(top), ` has the most room left: you hold ${fmtShare(top.myShare)} of it.`];
}

/** Exactly two sentences. */
export function marketHeadline(input: HeadlineInput): HeadlineSentence[] {
  return [position(input), money(input)];
}
