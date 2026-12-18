// Display-only explanations for the research queue (M24 F3): why each queued item is waiting, the RP bank
// against its cap, an ETA that replays the sim's slot/bank rules, and the "nobody researches" warning.
// Pure functions of state; nothing here feeds back into the simulation.
import { ALERTS, BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import type { Balance } from '../data/balance';
import { COMPLETE_EPS, blockReasons, isStartable, nodeById, nodeCost, researchSlotCount, victoryMoonshotKnobs } from './research';
import type { BlockReason } from './research';
import { describeBlockReason, diffModsOf } from './selectors';
import type { Alert, DifficultyInput } from './selectors';
import { DISCIPLINES } from './types';
import type { DeepReadonly, Discipline, GameData, GameState } from './types';

/** Bank at or above this fraction of its cap is flagged as nearly full. Display knob, not a sim rule. */
export const BANK_WARN_FRAC = 0.8;
/** The ETA replay stops after this many weeks (about ten years) and reports "never". */
const ETA_HORIZON_WEEKS = 520;

export interface BankView {
  discipline: Discipline;
  bank: number;
  cap: number;
  rate: number;
  /** bank / cap, 0..1. */
  frac: number;
  nearCap: boolean;
  atCap: boolean;
  /** RP that will be thrown away next week at the current rate (0 unless the bank is full). */
  lostNextWeek: number;
}

/** RP bank, cap and overflow per discipline. The cap rule mirrors systems/research.ts step 1. */
export function researchBanks(state: GameState, balance: DeepReadonly<Balance> = BALANCE): BankView[] {
  const B = balance.research;
  return DISCIPLINES.map((d) => {
    const rate = state.company.rpRate[d];
    const bank = state.research.banks[d];
    const cap = B.bankCapWeeks * Math.max(rate, B.bankCapFloor);
    const lostNextWeek = Math.max(0, bank + rate - cap);
    return {
      discipline: d,
      bank,
      cap,
      rate,
      frac: cap > 0 ? Math.min(1, bank / cap) : 0,
      nearCap: bank >= cap * BANK_WARN_FRAC,
      atCap: bank >= cap - 1e-9,
      lostNextWeek,
    };
  });
}

/** Banks worth a warning, worst first (only disciplines holding a meaningful amount of RP). */
export function bankWarnings(state: GameState, balance: DeepReadonly<Balance> = BALANCE): BankView[] {
  return researchBanks(state, balance)
    .filter((b) => b.nearCap && b.bank >= 1)
    .sort((a, b) => b.frac - a.frac);
}

const DISC_LABEL: Record<Discipline, string> = {
  hardware: 'Hardware',
  software: 'Software',
  networking: 'Networking',
  data: 'Data / AI',
  design: 'Design',
};

/** One-line warning for a bank near its cap. */
export function bankWarningText(b: BankView): string {
  const label = DISC_LABEL[b.discipline];
  return `${label} bank ${Math.round(b.bank)} of ${Math.round(b.cap)}: points above the cap are lost.`;
}

/** True when techs are queued but nobody is assigned to research (no researcher, nobody on a research project). */
export function researchQueuedButUnstaffed(state: GameState): boolean {
  if (state.research.queue.length === 0) return false;
  return !state.company.staff.some((e) => e.assignment.kind === 'research');
}

export type QueueWhyKind = 'active' | 'slots' | 'blocked' | 'noRp';

export interface QueueWhy {
  nodeId: string;
  name: string;
  discipline: Discipline;
  kind: QueueWhyKind;
  /** Short text for the row ("waiting: ..."); null while it is simply researching with RP flowing. */
  reason: string | null;
  /** Weeks until it completes if nothing changes (bank, rate, slots, queue order); null = not within ~10 years. */
  etaWeeks: number | null;
  bank: number;
  rate: number;
  /** Missing prerequisites that are neither owned nor queued: this item never starts until you queue one (M26 M4). */
  unqueuedPrereqs: { id: string; name: string }[];
  /** The same, as the alert words it: "A and B" when both are needed, "one of A or B" for an any-of group, with era locks. */
  waitingFor: string;
  waitingForCount: number;
}

interface Sim {
  etaById: Map<string, number>;
}

function replayEtas(state: GameState, data: GameData, balance: DeepReadonly<Balance>, diff: DifficultyInput): Sim {
  const B = balance.research;
  const r = state.research;
  const dm = diffModsOf(state, diff);
  let researchers = 0;
  for (const e of state.company.staff) if (e.role === 'researcher') researchers += 1;
  const slots = researchSlotCount(researchers, r.modifiers, B);
  const owned: Record<string, number> = { ...r.owned };
  const progress: Record<string, number> = { ...r.progress };
  const banks = { ...r.banks };
  const costs = new Map<string, number>();
  const queue: string[] = [];
  for (const id of r.queue) {
    const node = nodeById(data, id);
    if (!node) continue;
    costs.set(id, nodeCost(node, r, state.world.era, B, dm, victoryMoonshotKnobs(state, balance)));
    queue.push(id);
  }
  const etaById = new Map<string, number>();
  const pending = new Set(queue);
  for (let w = 1; w <= ETA_HORIZON_WEEKS && pending.size > 0; w++) {
    for (const d of DISCIPLINES) {
      const rate = state.company.rpRate[d];
      banks[d] = Math.min(banks[d] + rate, B.bankCapWeeks * Math.max(rate, B.bankCapFloor));
    }
    const view = { owned, locked: r.locked, moonshots: r.moonshots };
    const active: string[] = [];
    for (const id of queue) {
      if (active.length >= slots) break;
      if (!pending.has(id)) continue;
      const node = nodeById(data, id);
      // As the research step (M29 E1): an item with no RP banked in its discipline (and not yet paid for) does not
      // hold a slot.
      const paid = (progress[id] ?? 0) >= (costs.get(id) ?? Infinity) * (1 - COMPLETE_EPS);
      if (node && (banks[node.discipline] > 0 || paid) && isStartable(node, view, state.world.era, state.tick + w, B)) active.push(id);
    }
    for (const id of active) {
      const node = nodeById(data, id);
      const cost = costs.get(id);
      if (!node || cost === undefined) continue;
      const done = progress[id] ?? 0;
      const spend = Math.max(0, Math.min(banks[node.discipline], cost - done, cost / B.minWeeks));
      banks[node.discipline] -= spend;
      progress[id] = done + spend;
      if (progress[id] >= cost * (1 - COMPLETE_EPS)) {
        owned[id] = state.tick + w;
        pending.delete(id);
        etaById.set(id, w);
      }
    }
  }
  return { etaById };
}

/** Missing prerequisites in `reasons` that are neither owned nor queued (an any-of group counts once one is queued). */
function unqueuedOf(reasons: readonly BlockReason[], state: GameState, data: GameData): QueueWhy['unqueuedPrereqs'] {
  const r = state.research;
  const out: QueueWhy['unqueuedPrereqs'] = [];
  for (const x of reasons) {
    if (x.kind !== 'missingAll' && x.kind !== 'missingAny') continue;
    if (x.kind === 'missingAny' && x.nodeIds.some((p) => r.queue.includes(p))) continue;
    for (const p of x.nodeIds) {
      if (r.owned[p] === undefined && !r.queue.includes(p) && !out.some((u) => u.id === p)) out.push({ id: p, name: nodeById(data, p)?.name ?? p });
    }
  }
  return out;
}

/**
 * What an item is waiting for, in words (M29 E15): prerequisites that must ALL be owned read "A and B", an any-of group reads
 * "one of A or B", and a prerequisite the world has not reached the era for says so. Only unqueued, unowned prerequisites count.
 */
export function waitingForText(reasons: readonly BlockReason[], state: GameState, data: GameData): { text: string; count: number } {
  const r = state.research;
  const label = (id: string): string => {
    const n = nodeById(data, id);
    const gate = n ? Math.max(n.prereqs.era, 1) : 1;
    return `${n?.name ?? id}${n && gate > state.world.era ? ` (era ${String(gate)}: the world has not reached it yet)` : ''}`;
  };
  const parts: string[] = [];
  let count = 0;
  for (const x of reasons) {
    if (x.kind === 'missingAll') {
      const ids = x.nodeIds.filter((p) => r.owned[p] === undefined && !r.queue.includes(p));
      if (ids.length === 0) continue;
      count += ids.length;
      parts.push(listText(ids.map(label)));
    } else if (x.kind === 'missingAny') {
      if (x.nodeIds.some((p) => r.queue.includes(p) || r.owned[p] !== undefined)) continue;
      count += 1;
      parts.push(x.nodeIds.length > 1 ? `one of ${x.nodeIds.map(label).join(' or ')}` : label(x.nodeIds[0] ?? ''));
    }
  }
  return { text: listText(parts), count };
}

/**
 * The research queue with a plain-language reason per row and an ETA that replays the sim's rules
 * (RP bank, weekly rate, research slots in queue order, prerequisites completing earlier in the queue).
 * Ignores future cost rises, breakthroughs and staffing changes.
 */
export function researchQueueWhy(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  diff: DifficultyInput = DIFFICULTY,
): QueueWhy[] {
  const B = balance.research;
  const r = state.research;
  const sim = replayEtas(state, data, balance, diff);
  let researchers = 0;
  for (const e of state.company.staff) if (e.role === 'researcher') researchers += 1;
  const slots = researchSlotCount(researchers, r.modifiers, B);
  const activeNames = r.active.map((id) => nodeById(data, id)?.name ?? id);
  const researchingDiscs = new Set<Discipline>();
  for (const e of state.company.staff) if (e.assignment.kind === 'research') researchingDiscs.add(e.assignment.discipline);
  const out: QueueWhy[] = [];
  for (const id of r.queue) {
    const node = nodeById(data, id);
    if (!node) continue;
    const d = node.discipline;
    const rate = state.company.rpRate[d];
    const bank = r.banks[d];
    const label = DISC_LABEL[d];
    const etaWeeks = sim.etaById.get(id) ?? null;
    const noRpText = `no ${label} RP: nobody researches ${label}. Assign a researcher to ${label}.`;
    let kind: QueueWhyKind;
    let reason: string | null = null;
    const reasons = blockReasons(node, state, B);
    const isActive = r.active.includes(id);
    const unqueuedPrereqs = unqueuedOf(reasons, state, data);
    if (reasons.length > 0) {
      kind = 'blocked';
      const prereqIds = reasons.flatMap((x) => (x.kind === 'missingAll' || x.kind === 'missingAny' ? x.nodeIds : []));
      reason = `waiting: ${reasons.map((x) => describeBlockReason(x, data).replace(/\.$/, '')).join('; ')}`;
      if (prereqIds.length > 0) reason += prereqIds.some((p) => r.queue.includes(p)) ? ' (some of these are earlier in the queue)' : ' (not in your queue, so this waits until you research it)';
      if (reasons.some((x) => x.kind === 'eraGate')) reason += ' (the world has to reach that era first)';
    } else if (isActive) {
      if (rate <= 0 && bank < 1) {
        kind = 'noRp';
        reason = noRpText;
      } else {
        kind = 'active';
      }
    } else if (rate <= 0 && bank < 1 && !researchingDiscs.has(d)) {
      kind = 'noRp';
      reason = `waiting: ${noRpText}`;
    } else {
      kind = 'slots';
      reason = r.active.length < slots ? 'waiting: starts next week.' : `waiting: ${String(slots)} research slot${slots === 1 ? '' : 's'}, in use by ${activeNames.length > 0 ? activeNames.join(' and ') : 'other projects'}. Each ${String(B.researchersPerSlot)} researchers add a slot (you have ${String(researchers)}).`;
    }
    const wf = waitingForText(reasons, state, data);
    out.push({ nodeId: id, name: node.name, discipline: d, kind, reason, etaWeeks, bank, rate, unqueuedPrereqs, waitingFor: wf.text, waitingForCount: wf.count });
  }
  return out;
}


/** "A", "A and B", "A, B and C". */
const listText = (xs: readonly string[]): string => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1] ?? ''}`);

const rpText = (n: number): string => (n >= 10 ? Math.round(n).toString() : n.toFixed(1));

/**
 * M26 M4: research that idles or throws points away, as Dashboard alerts (display only):
 * - `research-stalled`: queued items waiting on a prerequisite nobody queued (bad when nothing is researching);
 * - `research-overflow`: a discipline's bank is full and losing RP while the slots hold items of other disciplines;
 * - `research-unqueued`: people research a discipline with nothing queued, so its RP spills over a full bank
 *   (held-fixes.md A3: new researchers join the discipline with the most queued work, economy.researchFocus).
 */
export function researchAlerts(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): Alert[] {
  const r = state.research;
  if (r.queue.length === 0 && !state.company.staff.some((e) => e.assignment.kind === 'research')) return [];
  const minLost = ALERTS.research.minLostRp;
  const out: Alert[] = [];
  // No ETA replay here (this runs every tick on the Dashboard): only block reasons and banks.
  const why: { name: string; discipline: Discipline; unqueuedPrereqs: QueueWhy['unqueuedPrereqs']; waitingFor: string; waitingForCount: number }[] = [];
  for (const id of r.queue) {
    const node = nodeById(data, id);
    if (!node) continue;
    const reasons = blockReasons(node, state, balance.research);
    const wf = waitingForText(reasons, state, data);
    why.push({ name: node.name, discipline: node.discipline, unqueuedPrereqs: unqueuedOf(reasons, state, data), waitingFor: wf.text, waitingForCount: wf.count });
  }
  const banks = researchBanks(state, balance);
  let totalRate = 0;
  for (const b of banks) totalRate += b.rate;

  const stalled = why.filter((w) => w.unqueuedPrereqs.length > 0);
  if (stalled.length > 0) {
    const idle = r.active.length === 0;
    const first = stalled[0] as (typeof why)[number];
    const pre = first.waitingFor;
    const more = stalled.length > 1 ? ` (and ${String(stalled.length - 1)} more queued item${stalled.length > 2 ? 's' : ''})` : '';
    out.push({
      id: 'research-stalled',
      level: idle ? 'bad' : 'warn',
      text: `${idle ? `Research is idle (${rpText(totalRate)} RP/wk going into the banks): ` : ''}${first.name}${more} waits for ${pre}, which ${first.waitingForCount > 1 ? 'are' : 'is'} not in your queue. Queue ${first.waitingForCount > 1 ? 'them' : 'it'} on the Tech Tree ("Queue ${first.unqueuedPrereqs[0]?.name ?? pre} first" in the research queue).`,
    });
  }

  const queuedDiscs = new Set<Discipline>();
  for (const w of why) queuedDiscs.add(w.discipline);
  const activeDiscs = new Set<Discipline>();
  for (const id of r.active) {
    const n = nodeById(data, id);
    if (n) activeDiscs.add(n.discipline);
  }
  const overflow = banks.filter((b) => b.lostNextWeek >= minLost && queuedDiscs.has(b.discipline) && !activeDiscs.has(b.discipline));
  if (overflow.length > 0 && r.active.length > 0) {
    const lost = overflow.reduce((t, b) => t + b.lostNextWeek, 0);
    const slots = listText(
      r.active.map((id) => {
        const n = nodeById(data, id);
        return n ? `${n.name} (${DISC_LABEL[n.discipline]}, ${rpText(state.company.rpRate[n.discipline])} RP/wk)` : id;
      }),
    );
    const labels = listText(overflow.map((b) => DISC_LABEL[b.discipline]));
    out.push({
      id: 'research-overflow',
      level: 'warn',
      text: `${labels} ${overflow.length === 1 ? 'bank is' : 'banks are'} full and losing about ${rpText(lost)} RP/wk, while the research slots hold ${slots}. Move a ${labels} item up the research queue.`,
    });
  }

  const unqueued = banks.filter((b) => b.lostNextWeek >= minLost && !queuedDiscs.has(b.discipline));
  if (unqueued.length > 0) {
    const parts = unqueued.map((b) => {
      let n = 0;
      for (const e of state.company.staff) if (e.assignment.kind === 'research' && e.assignment.discipline === b.discipline) n += 1;
      return { b, n };
    });
    const lost = unqueued.reduce((t, b) => t + b.lostNextWeek, 0);
    const staffed = parts.filter((p) => p.n > 0);
    const unqueuedSet = new Set(unqueued.map((b) => b.discipline));
    const researchersThere = state.company.staff.some((e) => e.role === 'researcher' && e.assignment.kind === 'research' && unqueuedSet.has(e.assignment.discipline));
    const people = staffed.reduce((t, p) => t + p.n, 0);
    const who =
      staffed.length === 0
        ? ''
        : staffed.length === 1 && parts.length === 1
          ? `${String(people)} ${people === 1 ? 'person researches' : 'people research'} ${DISC_LABEL[(staffed[0] as (typeof staffed)[number]).b.discipline]}`
          : staffed.map((p) => `${String(p.n)} on ${DISC_LABEL[p.b.discipline]}`).join(', ');
    // RP without anyone assigned comes from acquired teams being integrated (or other non-staff sources).
    const unstaffed = parts.filter((p) => p.n === 0).map((p) => DISC_LABEL[p.b.discipline]);
    const source = state.finance.integrations.length > 0 ? 'acquired teams' : 'other sources';
    const notes = [who, unstaffed.length > 0 ? `${listText(unstaffed)} RP comes from ${source}` : ''].filter((x) => x !== '');
    out.push({
      id: 'research-unqueued',
      level: 'warn',
      text: `About ${rpText(lost)} RP/wk is wasted: the ${listText(parts.map((p) => DISC_LABEL[p.b.discipline]))} ${parts.length === 1 ? 'bank is' : 'banks are'} full and nothing there is queued${notes.length > 0 ? ` (${notes.join('; ')})` : ''}. Queue a technology there or move ${staffed.length > 0 ? 'them' : 'researchers'} on the People screen${researchersThere ? ' (new researchers join the discipline with the most queued work)' : ''}.`,
    });
  }
  return out;
}
