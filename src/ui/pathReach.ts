// L6: can a victory path still finish before the run ends? Pure and display only. The bars show a weighted
// "progress" that keeps reading 78-80% for a hold that no longer fits; this says so, with the projected finish date.
import { BALANCE } from '../data/balance';
import { formatMonthYear, researchQueueWhy } from '../sim';
import type { GameState, VictoryPathView } from '../sim';
import { fmtWeeks } from './format';

export type ReachState = 'won' | 'holding' | 'possible' | 'tooLate' | 'unknown';

export interface PathReach {
  state: ReachState;
  /** The week the path would win if nothing changes (null = no projection). */
  finishTick: number | null;
  /** The last week the condition can start holding and still finish (hold paths). */
  latestStartTick: number | null;
  /** Short label for the row: "Finish Mar 2041", "out of reach", "no projection". */
  label: string;
  /** Why, in a sentence. */
  why: string;
  /** True when the path can no longer finish before the run ends. */
  late: boolean;
}

const END = (): number => BALANCE.time.endTick;
const when = (tick: number): string => formatMonthYear(tick);

/** Reach for one path. `queueEta` is the queue-aware ETA (weeks) of the moonshot being researched, or null. */
export function pathReach(g: Pick<GameState, 'tick'>, p: VictoryPathView, queueEta: number | null): PathReach {
  const tick = g.tick;
  const left = Math.max(0, END() - tick);
  if (p.path === 'moonshot') {
    const shot = p.moonshot;
    if (!shot) return unknown('No moonshot has been started, so there is no finish date.');
    if (queueEta === null) {
      return shot.active || shot.cooldownWeeks > 0
        ? unknown(`${shot.name} has no finish date within ten years at the current research speed${shot.cooldownWeeks > 0 ? ` (retry in ${String(shot.cooldownWeeks)} weeks)` : ''}.`)
        : unknown(`${shot.name} is not queued. Queue it in the Tech Tree to get a finish date.`);
    }
    const finish = tick + queueEta;
    if (finish > END()) {
      return {
        state: 'tooLate',
        finishTick: finish,
        latestStartTick: null,
        label: 'out of reach',
        why: `${shot.name} would finish in ${fmtWeeks(queueEta)} (${when(finish)}), after the run ends in ${when(END())}.`,
        late: true,
      };
    }
    return {
      state: 'possible',
      finishTick: finish,
      latestStartTick: null,
      label: `research done ${when(finish)}`,
      why: `${shot.name} finishes researching in ${fmtWeeks(queueEta)}, then rolls ${Math.round(shot.chance * 100)}% to succeed; a failure costs a cooldown and a retry.`,
      late: false,
    };
  }
  const hold = p.holdWeeks;
  const have = p.weeks;
  const holdingNow = p.holding || have > 0;
  const needed = Math.max(0, hold - (holdingNow ? have : 0));
  const latestStart = END() - hold;
  if (holdingNow) {
    const finish = tick + needed;
    if (finish > END()) {
      return {
        state: 'tooLate',
        finishTick: finish,
        latestStartTick: latestStart,
        label: 'out of reach',
        why: `The hold still needs ${fmtWeeks(needed)} (to ${when(finish)}) but the run ends in ${when(END())}, ${fmtWeeks(left)} away.`,
        late: true,
      };
    }
    return { state: 'holding', finishTick: finish, latestStartTick: latestStart, label: `win ${when(finish)}`, why: `Held ${String(have)} of ${String(hold)} weeks; ${fmtWeeks(needed)} to go if the condition keeps holding.`, late: false };
  }
  // Not holding: even if every condition were met today the hold takes `hold` weeks.
  if (tick > latestStart) {
    return {
      state: 'tooLate',
      finishTick: null,
      latestStartTick: latestStart,
      label: 'out of reach',
      why: `Even if its conditions were met today, the ${String(hold)}-week hold would end ${when(tick + hold)}, after the run ends in ${when(END())}. It had to start by ${when(latestStart)}.`,
      late: true,
    };
  }
  return {
    state: 'possible',
    finishTick: null,
    latestStartTick: latestStart,
    label: `must hold by ${when(latestStart)}`,
    why: `Not holding yet. The ${String(hold)}-week hold has to start by ${when(latestStart)} (${fmtWeeks(Math.max(0, latestStart - tick))} from now) to finish before the run ends.`,
    late: false,
  };
}

function unknown(why: string): PathReach {
  return { state: 'unknown', finishTick: null, latestStartTick: null, label: 'no projection', why, late: false };
}

/** Reach of every path (one queue ETA lookup for the moonshot). */
export function pathReaches(g: GameState, paths: readonly VictoryPathView[]): Record<string, PathReach> {
  const out: Record<string, PathReach> = {};
  const shot = paths.find((p) => p.path === 'moonshot')?.moonshot ?? null;
  const eta = shot ? (researchQueueWhy(g).find((w) => w.nodeId === shot.nodeId)?.etaWeeks ?? null) : null;
  for (const p of paths) out[p.path] = pathReach(g, p, eta);
  return out;
}
