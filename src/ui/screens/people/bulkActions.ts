// Non-component helpers behind the bulk bar and the research push panel.
import { DISCIPLINES } from '../../../sim';
import type { Assignment, GameState } from '../../../sim';
import { useGameStore } from '../../store';
import { usePeopleUi } from './peopleStore';
import { cap } from './staffLogic';

export interface FocusTarget {
  key: string;
  label: string;
  group: 'Company' | 'Research' | 'Product';
  assignment: Assignment;
}

export function focusTargets(game: GameState): FocusTarget[] {
  return [
    { key: 'company', label: 'Company / bench', group: 'Company', assignment: { kind: 'company' } },
    ...DISCIPLINES.map((d): FocusTarget => ({ key: `research:${d}`, label: cap(d), group: 'Research', assignment: { kind: 'research', discipline: d } })),
    ...game.products
      .filter((p) => p.stage !== 'retired')
      .map((p): FocusTarget => ({ key: `product:${p.id}`, label: p.name, group: 'Product', assignment: { kind: 'product', productId: p.id } })),
  ];
}

/** Runs `assignMany` and reports the sim's own summary line. Returns the moved ids with their previous focus. */
export function runAssignMany(ids: readonly string[], assignment: Assignment): Record<string, Assignment> | null {
  const st = useGameStore.getState();
  const before = st.game;
  if (!before) return null;
  const prev = new Map(before.company.staff.map((e) => [e.id, e.assignment]));
  const res = st.dispatchQuiet({ type: 'assignMany', employeeIds: [...ids], assignment });
  if (!res) return null;
  const summary = res.assignMany?.summary ?? res.error ?? 'Nothing happened.';
  const moved: Record<string, Assignment> = {};
  for (const o of res.assignMany?.outcomes ?? []) {
    const p = prev.get(o.employeeId);
    if (o.status === 'moved' && p) moved[o.employeeId] = p;
  }
  const bad = res.error !== null || (res.assignMany?.skipped ?? 0) > 0;
  usePeopleUi.getState().setMessage({ kind: bad ? 'warn' : 'info', text: `${summary}${summary.endsWith('.') ? '' : '.'}` });
  return moved;
}

