// M26 M4: research that idles or wastes points raises a Dashboard alert (display only).
import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { gameData } from '../data';
import { createGame, researchAlerts, researchQueueWhy } from './index';
import type { Discipline, GameState, TechNode } from './index';
import { makeEmployee } from './test-utils';

const D: Discipline[] = ['hardware', 'software', 'networking', 'data', 'design'];
const rates = (over: Partial<Record<Discipline, number>>): Record<Discipline, number> => {
  const out = {} as Record<Discipline, number>;
  for (const d of D) out[d] = over[d] ?? 0;
  return out;
};
/** Banks at their cap for the given rates (BALANCE.research.bankCapWeeks x max(rate, floor)). */
const fullBanks = (r: Record<Discipline, number>): Record<Discipline, number> => {
  const B = BALANCE.research;
  const out = {} as Record<Discipline, number>;
  for (const d of D) out[d] = r[d] > 0 ? B.bankCapWeeks * Math.max(r[d], B.bankCapFloor) : 0;
  return out;
};

function base(): GameState {
  return createGame({ seed: 5, difficulty: 'normal' }, gameData);
}

/** An unowned node with one all-of prerequisite that is itself unowned. */
function chained(g: GameState): { node: TechNode; pre: TechNode } {
  for (const n of gameData.techTree) {
    if (n.type !== 'tech' || n.id in g.research.owned || n.prereqs.all.length !== 1 || n.prereqs.any.length > 0) continue;
    const pre = gameData.techTree.find((x) => x.id === n.prereqs.all[0]);
    if (pre && !(pre.id in g.research.owned) && pre.prereqs.any.length === 0) return { node: n, pre };
  }
  throw new Error('no chained node');
}

describe('research alerts (M26 M4)', () => {
  it('flags a queue item stalled on a prerequisite nobody queued, and says research is idle', () => {
    const g = base();
    const { node, pre } = chained(g);
    const r = rates({ [node.discipline]: 20 });
    const s: GameState = {
      ...g,
      company: { ...g.company, rpRate: r },
      research: { ...g.research, queue: [node.id], active: [], banks: fullBanks(r) },
    };
    const a = researchAlerts(s).find((x) => x.id === 'research-stalled');
    expect(a?.level).toBe('bad');
    expect(a?.text).toContain(`${node.name} waits for ${pre.name}, which is not in your queue`);
    expect(a?.text).toMatch(/^Research is idle: /);
    expect(a?.text).toMatch(/Queue it on the Tech Tree\.$/);
    // The queue row offers the existing queue action for the prerequisite.
    expect(researchQueueWhy(s).find((w) => w.nodeId === node.id)?.unqueuedPrereqs).toEqual([{ id: pre.id, name: pre.name }]);
    // Queued prerequisite: no alert.
    const fixed: GameState = { ...s, research: { ...s.research, queue: [pre.id, node.id] } };
    expect(researchAlerts(fixed).some((x) => x.id === 'research-stalled')).toBe(false);
  });

  it('flags a full bank losing RP while the slots hold another discipline', () => {
    const g = base();
    const nodes = gameData.techTree.filter((n) => n.type === 'tech' && !(n.id in g.research.owned) && n.prereqs.all.length === 0 && n.prereqs.any.length === 0 && n.era === 1);
    const slow = nodes.find((n) => n.discipline === 'networking') ?? nodes[0];
    const capped = nodes.find((n) => n.discipline === 'hardware');
    expect(slow && capped).toBeTruthy();
    if (!slow || !capped) return;
    const r = rates({ hardware: 30, networking: 1 });
    const s: GameState = {
      ...g,
      company: { ...g.company, rpRate: r },
      research: { ...g.research, queue: [slow.id, capped.id], active: [slow.id], banks: fullBanks(r) },
    };
    const a = researchAlerts(s).find((x) => x.id === 'research-overflow');
    expect(a?.text).toMatch(/^Hardware bank is full, losing 30 RP\/wk while slots hold other work\./);
    // Once Hardware has the slot, no alert.
    const fixed: GameState = { ...s, research: { ...s.research, active: [capped.id], banks: { ...s.research.banks, networking: 0 } } };
    expect(researchAlerts(fixed).some((x) => x.id === 'research-overflow')).toBe(false);
  });

  it('flags researchers left on Hardware (the hiring default) when nothing Hardware is queued', () => {
    const g = base();
    const sw = gameData.techTree.find((n) => n.type === 'tech' && !(n.id in g.research.owned) && n.discipline === 'software' && n.prereqs.all.length === 0 && n.prereqs.any.length === 0);
    expect(sw).toBeDefined();
    if (!sw) return;
    expect(BALANCE.economy.defaultResearchFocus).toBe('hardware');
    const hires = Array.from({ length: 4 }, (_, i) => makeEmployee({ id: `r${String(i)}`, role: 'researcher', assignment: { kind: 'research', discipline: 'hardware' } }));
    const r = rates({ hardware: 12, software: 3 });
    const s: GameState = {
      ...g,
      company: { ...g.company, staff: [...g.company.staff.filter((e) => e.isFounder).map((e) => ({ ...e, assignment: { kind: 'research' as const, discipline: 'software' as const } })), ...hires], rpRate: r },
      research: { ...g.research, queue: [sw.id], active: [sw.id], banks: { ...fullBanks(r), software: 0 } },
    };
    const a = researchAlerts(s).find((x) => x.id === 'research-unqueued');
    expect(a?.text).toBe(
      '12 RP/wk wasted: Hardware bank full, nothing queued. Queue a tech or move people on People.',
    );
    // Below the cap nothing is lost yet: no alert.
    const notFull: GameState = { ...s, research: { ...s.research, banks: { ...s.research.banks, hardware: 0 } } };
    expect(researchAlerts(notFull)).toEqual([]);
  });
  it('lists unqueued banks as a sentence and does not claim people research an area nobody is on (play-test text)', () => {
    const g = base();
    const sw = gameData.techTree.find((n) => n.type === 'tech' && !(n.id in g.research.owned) && n.discipline === 'software' && n.prereqs.all.length === 0 && n.prereqs.any.length === 0);
    expect(sw).toBeDefined();
    if (!sw) return;
    const hires = Array.from({ length: 3 }, (_, i) => makeEmployee({ id: `d${String(i)}`, role: 'researcher', assignment: { kind: 'research', discipline: 'design' } }));
    const r = rates({ software: 3, networking: 5, data: 4, design: 9 });
    const s: GameState = {
      ...g,
      company: { ...g.company, staff: [...g.company.staff.filter((e) => e.isFounder).map((e) => ({ ...e, assignment: { kind: 'research' as const, discipline: 'software' as const } })), ...hires], rpRate: r },
      research: { ...g.research, queue: [sw.id], active: [sw.id], banks: { ...fullBanks(r), software: 0 } },
    };
    const a = researchAlerts(s).find((x) => x.id === 'research-unqueued');
    expect(a?.text).toBe(
      '18 RP/wk wasted: Networking, Data / AI and Design banks full, nothing queued. Queue a tech or move people on People.',
    );
  });
  it('gives a count past three unqueued banks, so the alert stays within the M32 word budget (bug: 21 words in a late game)', () => {
    const g = base();
    const sw = gameData.techTree.find((n) => n.type === 'tech' && !(n.id in g.research.owned) && n.discipline === 'software' && n.prereqs.all.length === 0 && n.prereqs.any.length === 0);
    expect(sw).toBeDefined();
    if (!sw) return;
    const hires = Array.from({ length: 3 }, (_, i) => makeEmployee({ id: `d${String(i)}`, role: 'researcher', assignment: { kind: 'research', discipline: 'design' } }));
    const r = rates({ software: 3, hardware: 2, networking: 5, data: 4, design: 9 });
    const s: GameState = {
      ...g,
      company: { ...g.company, staff: [...g.company.staff.filter((e) => e.isFounder).map((e) => ({ ...e, assignment: { kind: 'research' as const, discipline: 'software' as const } })), ...hires], rpRate: r },
      research: { ...g.research, queue: [sw.id], active: [sw.id], banks: { ...fullBanks(r), software: 0 } },
    };
    const a = researchAlerts(s).find((x) => x.id === 'research-unqueued');
    expect(a?.text).toBe('20 RP/wk wasted: 4 banks full, nothing queued. Queue a tech or move people on People.');
    const words = (a?.text ?? '').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    expect(words).toBeLessThanOrEqual(ALERTS.m32.alertMaxWords);
  });
});

describe('"waits for" wording (M29 E15)', () => {
  const pick = (g: GameState, want: (n: TechNode) => boolean): TechNode => {
    const n = gameData.techTree.find((x) => x.type === 'tech' && !(x.id in g.research.owned) && want(x));
    if (!n) throw new Error('no such node');
    return n;
  };
  const alertFor = (g: GameState, node: TechNode): string => {
    const r = rates({ [node.discipline]: 20 });
    const s: GameState = { ...g, company: { ...g.company, rpRate: r }, research: { ...g.research, queue: [node.id], active: [], banks: fullBanks(r) } };
    return researchAlerts(s).find((x) => x.id === 'research-stalled')?.text ?? '';
  };
  const unowned = (g: GameState, ids: readonly string[]): number => ids.filter((id) => !(id in g.research.owned)).length;

  it('two required prerequisites read "A and B ... are not in your queue", never "A or B"', () => {
    const g = base();
    const node = pick(g, (n) => unowned(g, n.prereqs.all) >= 2 && n.prereqs.any.length === 0);
    const names = node.prereqs.all.filter((id) => !(id in g.research.owned)).map((id) => gameData.techTree.find((x) => x.id === id)?.name ?? id);
    const text = alertFor(g, node).replace(/ \(era \d[^)]*\)/g, '');
    expect(text).toContain(`waits for ${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`);
    expect(text).toContain('which are not in your queue');
    expect(text).not.toMatch(new RegExp(`${names[0] ?? ''}[^.]* or ${names[1] ?? ''}`));
  });

  it('an any-of group reads "one of A or B"', () => {
    const g = base();
    const node = pick(g, (n) => n.prereqs.any.length >= 2 && !n.prereqs.any.some((id) => id in g.research.owned));
    expect(alertFor(g, node)).toMatch(/waits for .*one of .+ or .+, which (is|are) not in your queue/);
  });

  it('a prerequisite the world has not reached the era for says so', () => {
    const g = base();
    const node = pick(g, (n) => n.prereqs.all.some((id) => (gameData.techTree.find((x) => x.id === id)?.prereqs.era ?? 1) > g.world.era && !(id in g.research.owned)));
    expect(alertFor(g, node)).toMatch(/\(era \d: the world has not reached it yet\)/);
  });
});
