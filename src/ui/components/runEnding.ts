// Detects event / offer choices that can end the run (sell the company), from the content data. Display only.
import { gameData } from '../../data';
import type { EventEffect } from '../../sim';

export interface RunEnding {
  /** 'always' = the choice sells the company; 'chance' = it can (with probability `p`). */
  kind: 'always' | 'chance';
  p: number;
}

function scan(effects: readonly EventEffect[], p: number): RunEnding | null {
  let found: RunEnding | null = null;
  for (const e of effects) {
    if (e.kind === 'sellCompany') return { kind: p >= 1 ? 'always' : 'chance', p };
    if (e.kind === 'chance') {
      const t = scan(e.then, p * e.p);
      const el = scan(e.else, p * (1 - e.p));
      if (t && el) return { kind: t.kind === 'always' && el.kind === 'always' ? 'always' : 'chance', p: Math.max(t.p, el.p) };
      found = t ?? el ?? found;
    }
  }
  return found;
}

export function choiceRunEnding(eventId: string, choiceIndex: number): RunEnding | null {
  const ch = gameData.events.find((e) => e.id === eventId)?.choices[choiceIndex];
  return ch ? scan(ch.effects, 1) : null;
}

export function runEndingText(r: RunEnding): string {
  return r.kind === 'always'
    ? 'This sells the company and ends the run. There is no undo.'
    : `${String(Math.round(r.p * 100))}% chance this sells the company and ends the run. There is no undo.`;
}
