// "Return the team to research": after the first launch, the people the product designer pulled onto it stay there.
// This finds them and the discipline the research queue needs. Display and action planning only; the move itself is
// the existing `assignMany` action.
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { isLiveStage } from '../sim';
import type { Action, Discipline, GameState } from '../sim';

export interface ReturnOffer {
  ids: string[];
  names: string[];
  discipline: Discipline;
  action: Action;
}

const RESEARCH_ROLES = ['engineer', 'researcher'];

/** The offer, or null when it does not apply (nothing launched, nothing queued, someone already researches, nobody to move). */
export function returnToResearchOffer(g: GameState): ReturnOffer | null {
  if (g.status !== 'running' || g.research.queue.length === 0) return null;
  if (!g.products.some((p) => isLiveStage(p.stage))) return null;
  if (g.company.staff.some((e) => e.assignment.kind === 'research')) return null;
  const live = new Set(g.products.filter((p) => isLiveStage(p.stage)).map((p) => p.id));
  const movers = g.company.staff.filter((e) => RESEARCH_ROLES.includes(e.role) && e.assignment.kind === 'product' && live.has(e.assignment.productId));
  if (movers.length === 0) return null;
  const first = g.research.queue[0];
  const discipline = gameData.techTree.find((n) => n.id === first)?.discipline ?? BALANCE.economy.defaultResearchFocus;
  const ids = movers.map((e) => e.id);
  return { ids, names: movers.map((e) => e.name), discipline, action: { type: 'assignMany', employeeIds: ids, assignment: { kind: 'research', discipline } } };
}
