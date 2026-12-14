// L21: every change to your stake, in order: funding rounds (from the sim), plus IPO, stock deals, buybacks and event equity
// changes that the UI saw happen this session. The sim keeps only the funding rounds, so a loaded save shows the rest as one
// explained "before this session" row; rows always chain from the starting stake to today's equity. Pure and display only.
import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import type { Action, GameState } from '../sim';
import { fmtPct } from './format';

export interface EquityEvent {
  tick: number;
  label: string;
  before: number;
  after: number;
}

export interface EquityRow {
  key: string;
  tick: number | null;
  label: string;
  kind: 'start' | 'round' | 'recorded' | 'unrecorded';
  before: number;
  after: number;
  note: string | null;
}

const EPS = 1e-9;
const ROUND_NAME: Record<string, string> = { angel: 'Angel', seed: 'Seed', seriesA: 'Series A', seriesB: 'Series B', seriesC: 'Series C', seriesD: 'Series D' };

/** What changed your stake between two states, or null when it did not move (or a funding round, which the sim records). */
export function equityChange(before: GameState, after: GameState, action: Action | null): EquityEvent | null {
  const b = before.finance.founderEquity;
  const a = after.finance.founderEquity;
  if (Math.abs(a - b) < EPS) return null;
  if (action?.type === 'acceptTermSheet') return null;
  let label: string;
  if (action) {
    switch (action.type) {
      case 'ipo':
        label = `IPO (${fmtPct(action.floatFrac, 0)} of the company sold to the public)`;
        break;
      case 'acquireRival': {
        const name = before.rivals.find((r) => r.id === action.rivalId)?.name ?? action.rivalId;
        label = `Stock acquisition of ${name}`;
        break;
      }
      case 'buyback':
        label = 'Share buyback';
        break;
      case 'resolveEvent': {
        const id = before.events.pending?.eventId;
        const title = id ? gameData.events.find((x) => x.id === id)?.title : undefined;
        label = title ? `Event: ${title}` : 'Event choice';
        break;
      }
      case 'acceptBuyout':
        label = 'Buyout';
        break;
      default:
        label = `Equity change (${action.type})`;
    }
  } else {
    const h = after.events.history.at(-1);
    const def = h && h.tick >= before.tick ? gameData.events.find((x) => x.id === h.eventId) : null;
    label = def ? `Event: ${def.title}` : 'Equity change';
  }
  return { tick: after.tick, label, before: b, after: a };
}

export function equityTimeline(g: GameState, recorded: readonly EquityEvent[]): EquityRow[] {
  const start = BALANCE.finance.startingFounderEquity;
  const rows: EquityRow[] = [{ key: 'start', tick: null, label: 'Founding stake', kind: 'start', before: start, after: start, note: null }];
  type Item = { tick: number; order: number; row: Omit<EquityRow, 'before' | 'after'> & { ratio: number } };
  const items: Item[] = [];
  g.finance.rounds.forEach((r, i) =>
    items.push({
      tick: r.tick,
      order: i,
      row: { key: `round-${String(i)}`, tick: r.tick, label: `${ROUND_NAME[r.roundId] ?? r.roundId} round${r.down ? ' (down round)' : ''}`, kind: 'round', note: `Raised, ${fmtPct(r.dilution, 1)} of your stake sold`, ratio: 1 - r.dilution },
    }),
  );
  recorded.forEach((e, i) =>
    items.push({
      tick: e.tick,
      order: 1000 + i,
      row: { key: `rec-${String(i)}`, tick: e.tick, label: e.label, kind: 'recorded', note: null, ratio: e.before > 0 ? e.after / e.before : 1 },
    }),
  );
  items.sort((x, y) => x.tick - y.tick || x.order - y.order);
  let running = start;
  for (const it of items) {
    const after = running * it.row.ratio;
    const { ratio: _ratio, ...rest } = it.row;
    void _ratio;
    rows.push({ ...rest, before: running, after });
    running = after;
  }
  const now = g.finance.founderEquity;
  if (Math.abs(now - running) > 5e-4) {
    const ipo = g.finance.public ? ` It includes the IPO (week ${String(g.finance.public.ipoTick)}).` : '';
    rows.push({
      key: 'unrecorded',
      tick: null,
      label: now < running ? 'Other dilution before this session was loaded' : 'Other gains before this session was loaded',
      kind: 'unrecorded',
      before: running,
      after: now,
      note: `The game keeps only funding rounds. IPO, stock deals, buybacks and event equity changes made before you loaded this save are not itemised, so they show together here.${ipo}`,
    });
  }
  return rows;
}
