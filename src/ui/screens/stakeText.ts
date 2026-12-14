// Short stake labels shared by the Rivals list and detail (M27 §1.2).
import { BALANCE } from '../../data/balance';
import { hasBoardSeat, stakeIn } from '../../sim';
import type { GameState } from '../../sim';
import { fmtPct } from '../format';

/** "stake 15% (board seat)" for a held stake, or null. */
export function stakeBadgeText(game: GameState, rivalId: string): string | null {
  const held = stakeIn(game, rivalId);
  if (held <= 0) return null;
  return `stake ${fmtPct(held, 0)}${hasBoardSeat(game, rivalId, BALANCE) ? ' (board seat)' : ''}`;
}
