// Display-only explanations for the research queue (M24 F3): why each queued item is waiting, the RP bank
// against its cap, an ETA that replays the sim's slot/bank rules, and the "nobody researches" warning.
// Pure functions of state; nothing here feeds back into the simulation.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import type { Balance } from '../data/balance';
import { COMPLETE_EPS, blockReasons, isStartable, nodeById, nodeCost, researchSlotCount } from './research';
import { describeBlockReason, diffModsOf } from './selectors';
import type { DifficultyInput } from './selectors';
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
    costs.set(id, nodeCost(node, r, state.world.era, B, dm, balance.victory.moonshot));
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
      if (node && isStartable(node, view, state.world.era, state.tick + w, B)) active.push(id);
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
    out.push({ nodeId: id, name: node.name, discipline: d, kind, reason, etaWeeks, bank, rate });
  }
  return out;
}

