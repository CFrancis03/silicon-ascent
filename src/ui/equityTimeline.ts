// L21 / M28 C13: every change to your stake, in order, from the sim's own equity log (finance.equityLog): funding
// rounds, the IPO, stock deals, buybacks and event equity changes. A save from before the log was kept shows the gap
// as one explained "before this was recorded" row, so rows always chain from the founding stake to today's equity.
// Pure and display only.
import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import type { EquityLogEntry, GameState } from '../sim';
import { fmtPct } from './format';

export interface EquityRow {
  key: string;
  tick: number | null;
  label: string;
  kind: 'start' | EquityLogEntry['kind'] | 'unrecorded';
  before: number;
  after: number;
  note: string | null;
}

/** Rows closer than this (in equity points) count as chained. */
const EPS = 5e-4;
const ROUND_NAME: Record<string, string> = { angel: 'Angel', seed: 'Seed', seriesA: 'Series A', seriesB: 'Series B', seriesC: 'Series C', seriesD: 'Series D' };

function rowOf(g: GameState, e: EquityLogEntry, i: number): EquityRow {
  const base = { key: `log-${String(i)}`, tick: e.tick, kind: e.kind, before: e.before, after: e.after };
  const sold = e.before > 0 ? 1 - e.after / e.before : 0;
  switch (e.kind) {
    case 'round': {
      const r = g.finance.rounds.find((x) => x.roundId === e.ref && x.tick === e.tick);
      return { ...base, label: `${ROUND_NAME[e.ref ?? ''] ?? e.ref ?? 'Funding'} round${r?.down ? ' (down round)' : ''}`, note: `Raised, ${fmtPct(sold, 1)} of your stake sold` };
    }
    case 'ipo':
      return { ...base, label: 'IPO', note: `${fmtPct(sold, 1)} of your stake sold to the public` };
    case 'stockDeal': {
      const name = g.rivals.find((r) => r.id === e.ref)?.name ?? e.ref ?? 'a rival';
      return { ...base, label: `Stock acquisition of ${name}`, note: 'Paid in new shares' };
    }
    case 'buyback':
      return { ...base, label: 'Share buyback', note: null };
    case 'event': {
      const title = e.ref ? gameData.events.find((x) => x.id === e.ref)?.title : undefined;
      return { ...base, label: title ? `Event: ${title}` : 'Event', note: null };
    }
  }
}

/**
 * The cap table history: the founding stake, then one row per equityLog entry. A gap between the founding stake and
 * the first logged row (a save from before M28, or a scenario that starts with investors) is one explained row.
 */
export function equityTimeline(g: GameState): EquityRow[] {
  const start = BALANCE.finance.startingFounderEquity;
  const rows: EquityRow[] = [{ key: 'start', tick: null, label: 'Founding stake', kind: 'start', before: start, after: start, note: null }];
  const log = g.finance.equityLog;
  const firstBefore = log[0]?.before ?? g.finance.founderEquity;
  if (Math.abs(firstBefore - start) > EPS) {
    const scenarioStart = g.meta.startTick > 0 && g.finance.rounds.some((r) => r.tick === g.meta.startTick && r.raised === 0);
    const ipo = g.finance.public && !log.some((e) => e.kind === 'ipo') ? ` It includes the IPO (week ${String(g.finance.public.ipoTick)}).` : '';
    rows.push({
      key: 'unrecorded',
      tick: null,
      label: scenarioStart ? 'Investors before the scenario start' : 'Before this was recorded',
      kind: 'unrecorded',
      before: start,
      after: firstBefore,
      note: scenarioStart
        ? 'The scenario starts with these rounds already raised.'
        : `This save is from before the game kept an equity history, so earlier rounds, IPO, stock deals, buybacks and event equity changes show together here.${ipo}`,
    });
  }
  log.forEach((e, i) => rows.push(rowOf(g, e, i)));
  // Every writer logs, so this only shows for a hand-edited save: the table still ends at today's equity.
  const last = rows[rows.length - 1]?.after ?? start;
  const now = g.finance.founderEquity;
  if (log.length > 0 && Math.abs(now - last) > EPS) {
    rows.push({ key: 'unrecorded-end', tick: null, label: 'Other changes not recorded', kind: 'unrecorded', before: last, after: now, note: null });
  }
  return rows;
}
