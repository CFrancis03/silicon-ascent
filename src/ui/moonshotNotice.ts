// L5: the player-facing description of a failed moonshot roll. Pure and display only: it reads two sim states
// (before and after a tick) and the content, and names what failed, the chance it had, and what raises the chance.
import { BALANCE } from '../data/balance';
import { moonshotChance, techIndex } from '../sim';
import type { GameData, GameState } from '../sim';
import { fmtPct } from './format';
import { pathTo } from './screens/techTree/model';

export interface MoonshotRaiser {
  id: string;
  name: string;
  /** Chance points (0..1) this tech adds. */
  bonus: number;
}

export interface MoonshotNotice {
  nodeId: string;
  name: string;
  /** The chance the roll had. */
  chance: number;
  keepPct: number;
  cooldownWeeks: number;
  investorHit: number;
  consumerHit: number;
  /** Chance techs you do not own yet. */
  raisers: MoonshotRaiser[];
  /** Chance if every raiser were owned (capped). */
  chanceWithAll: number;
  /** What "Queue with prerequisites" would add, in research order (raisers' missing prerequisites first, then the retry). */
  queueIds: string[];
  /** Whether the failed moonshot is a victory moonshot. */
  victory: boolean;
  text: string;
}

/** Moonshots whose roll failed between two consecutive states. */
export function moonshotFailures(before: GameState, after: GameState, data: GameData): MoonshotNotice[] {
  const out: MoonshotNotice[] = [];
  const idx = techIndex(data);
  for (const [id, rec] of Object.entries(after.research.moonshots)) {
    const was = before.research.moonshots[id]?.attempts ?? 0;
    if (rec.completed || rec.attempts <= was) continue;
    const node = idx.byId.get(id);
    if (!node?.moonshot) continue;
    out.push(describeFailure(before, after, data, id));
  }
  return out;
}

function describeFailure(before: GameState, after: GameState, data: GameData, id: string): MoonshotNotice {
  const node = techIndex(data).byId.get(id);
  const m = node?.moonshot;
  if (!node || !m) throw new Error(`not a moonshot: ${id}`);
  const V = BALANCE.victory.moonshot;
  const chance = moonshotChance(node, before.research, V);
  const raisers: MoonshotRaiser[] = m.related
    .filter((r) => after.research.owned[r.nodeId] === undefined)
    .map((r) => ({ id: r.nodeId, name: techIndex(data).byId.get(r.nodeId)?.name ?? r.nodeId, bonus: r.bonus }));
  const chanceWithAll = Math.min(m.maxChance, Math.max(0, chance + raisers.reduce((a, r) => a + r.bonus, 0)));
  const queued = new Set(after.research.queue);
  const queueIds: string[] = [];
  for (const r of raisers) {
    const p = pathTo(after, data, r.id);
    if (!p || p.blocked !== null) continue;
    for (const n of p.nodes) if (!queued.has(n) && !queueIds.includes(n)) queueIds.push(n);
  }
  if (!queued.has(id)) queueIds.push(id);
  const keepPct = Math.round(m.failure.keepFrac * 100);
  const parts = [
    `${node.name} failed. It had a ${fmtPct(chance)} chance.`,
    `${String(keepPct)}% of the research is kept. The team can retry in ${String(m.failure.cooldownWeeks)} weeks.`,
    `Investor reputation -${String(m.failure.investorRepHit)}, consumer reputation -${String(m.failure.consumerRepHit)}.`,
  ];
  if (raisers.length > 0) {
    parts.push(
      `More chance next time: ${raisers.map((r) => `${r.name} (+${fmtPct(r.bonus)})`).join(', ')}. With all of them the chance would be ${fmtPct(chanceWithAll)}.`,
    );
  } else {
    parts.push('You already own every technology that raises this chance; only tech and doctrine modifiers can raise it further.');
  }
  return {
    nodeId: id,
    name: node.name,
    chance,
    keepPct,
    cooldownWeeks: m.failure.cooldownWeeks,
    investorHit: m.failure.investorRepHit,
    consumerHit: m.failure.consumerRepHit,
    raisers,
    chanceWithAll,
    queueIds,
    victory: m.victory !== null,
    text: parts.join(' '),
  };
}
