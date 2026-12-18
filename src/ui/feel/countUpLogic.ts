import { FEEL } from './config';

/** Pure rule: animate on a >= 5% change, or any change while paused (a player action); never at 2x or 4x or under reduced motion. */
export function shouldAnimate(from: number, to: number, speed: number, reduced: boolean): boolean {
  if (reduced || from === to || speed >= 2) return false;
  if (speed === 0) return true;
  return Math.abs(to - from) >= Math.abs(from) * FEEL.countUpMinChange;
}
