// Player/bot actions. The UI and the balance bots dispatch exactly these.
import type { Assignment, GameState } from './state';

export type Action =
  | { type: 'noop' }
  | { type: 'setCompanyName'; name: string }
  // --- economy (docs/specs/economy.md §4) ---
  /** Offer `salary` ($/week). Below ask, the candidate may refuse (refusal removes them). */
  | { type: 'hire'; candidateId: string; salary: number; assignment?: Assignment | null }
  | { type: 'fire'; employeeId: string }
  | { type: 'setSalary'; employeeId: string; salary: number }
  /** `employeeIds: null` = everyone. Employees on burnout leave are skipped. */
  | { type: 'setCrunch'; employeeIds: string[] | null; on: boolean }
  | { type: 'assign'; employeeId: string; assignment: Assignment }
  | { type: 'setDebtPaydown'; frac: number }
  | { type: 'moveOffice'; tier: number }
  | { type: 'buyCompute'; units: number }
  | { type: 'setRentedCompute'; units: number }
  // --- research (docs/specs/research.md §5) ---
  /** Add (or move) a node in the queue; index null = end, 0 = top priority. Not-yet-startable nodes wait. */
  | { type: 'queueResearch'; nodeId: string; index: number | null }
  /** Remove from the queue; progress is kept (but the cost keeps rising with every tech owned). */
  | { type: 'dequeueResearch'; nodeId: string };

export type ActionType = Action['type'];
export type ActionOf<K extends ActionType> = Extract<Action, { type: K }>;

/** Result of applyAction: on error the state is the unchanged input. */
export interface ActionResult {
  state: GameState;
  error: string | null;
}
