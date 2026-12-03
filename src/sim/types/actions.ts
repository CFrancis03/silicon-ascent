// Player/bot actions. The UI and the balance bots dispatch exactly these.
import type { GameState } from './state';

export type Action =
  | { type: 'noop' }
  | { type: 'setCompanyName'; name: string };

export type ActionType = Action['type'];
export type ActionOf<K extends ActionType> = Extract<Action, { type: K }>;

/** Result of applyAction: on error the state is the unchanged input. */
export interface ActionResult {
  state: GameState;
  error: string | null;
}
