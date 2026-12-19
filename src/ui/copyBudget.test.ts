// M32 copy budget (docs/specs/clean-screens-m32.md §4): every Dashboard alert is at most ALERTS.m32.alertMaxWords words
// and the total is at least 30% under the pre-M32 total in copyBaseline.json (RECORD_COPY=1 rewrites that file).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGame, deserialize } from '../sim';
import type { GameState } from '../sim';
import { makeEmployee } from '../sim/test-utils';
import { ALERTS } from '../data/balance';
import { buildLateGame } from '../../e2e/lateGame';
import { dashboardAlerts } from './alerts';

const BASELINE = resolve(process.cwd(), 'src/ui/copyBaseline.json');
const words = (t: string): number => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

function fixtures(): GameState[] {
  const early = createGame({ seed: 3, difficulty: 'normal' });
  const hires = [1, 2, 3].map((i) => makeEmployee({ id: `u${String(i)}`, salary: 100 }));
  const underpaid: GameState = { ...early, company: { ...early.company, staff: [...early.company.staff, ...hires] } };
  const unstaffed: GameState = {
    ...early,
    company: { ...early.company, staff: early.company.staff.map((e) => ({ ...e, assignment: { kind: 'company' as const } })) },
    research: { ...early.research, queue: ['x'] },
  };
  const env = JSON.parse(buildLateGame({ seed: 7, ticks: 1700 }).envelope) as { data: string };
  const late = deserialize(env.data);
  const broke: GameState = { ...late, company: { ...late.company, negativeCashWeeks: 3 } };
  const lowMorale: GameState = { ...late, company: { ...late.company, morale: { ...late.company.morale, avg: 20 } } };
  const eventPending = { ...late, events: { ...late.events, pending: late.events.pending ?? ({ id: 'x' } as never) } } as GameState;
  const thin: GameState = { ...late, company: { ...late.company, cash: 1000 } };
  return [underpaid, unstaffed, late, broke, lowMorale, eventPending, thin];
}

function collect(): Record<string, number> {
  const byId: Record<string, number> = {};
  for (const g of fixtures()) for (const a of dashboardAlerts(g)) byId[a.id] = Math.max(byId[a.id] ?? 0, words(a.text));
  return byId;
}

describe('M32 alert copy budget', () => {
  it('keeps every alert short and the total at least 30% under the baseline', () => {
    const now = collect();
    const total = Object.values(now).reduce((a, b) => a + b, 0);
    if (process.env['RECORD_COPY'] === '1') {
      writeFileSync(BASELINE, JSON.stringify({ total, words: now }, null, 2) + '\n');
      return;
    }
    const base = JSON.parse(readFileSync(BASELINE, 'utf8')) as { total: number };
    const tooLong = Object.entries(now).filter(([, n]) => n > ALERTS.m32.alertMaxWords);
    expect(tooLong, `alerts over ${String(ALERTS.m32.alertMaxWords)} words`).toEqual([]);
    expect(total).toBeLessThanOrEqual(0.7 * base.total);
  }, 180_000);
});
