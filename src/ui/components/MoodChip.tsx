// M28 C15: the market mood chip (display only). Header: "Boom ×1.62" (the word folds away on narrow screens); Finance →
// Equity and valuation: the full sentence. The tooltip names the episode and the weeks left.
import { memo } from 'react';
import { marketMood } from '../../sim';
import type { GameState, MarketMoodView } from '../../sim';
import { useGameStore } from '../store';
import { Breakdown, Tooltip } from './Tooltip';

/** Tooltip rows: the phase and what it does to every macro lever (the label is not repeated). */
const multShort = (m: number): string => `\u00D7${String(Math.round(m * 100) / 100)}`;

function tipRows(v: MarketMoodView): [string, string][] {
  const rows: [string, string][] = [];
  if (v.episode) rows.push(['Episode', `${v.episode}${v.phaseNote ? ` (${v.phaseNote})` : ''}`]);
  else if (v.phaseNote) rows.push(['Phase', v.phaseNote]);
  if (v.weeksLeft > 0) rows.push(['Weeks left', String(v.weeksLeft)]);
  rows.push(...v.effects);
  return rows;
}

export function MoodChipFor({ g, full = false }: { g: GameState; full?: boolean }) {
  const v = marketMood(g);
  if (!v.shown) return null;
  const fullText = v.phaseNote ? `${v.text} (${v.phaseNote})` : v.text;
  return (
    <Tooltip content={<Breakdown rows={tipRows(v)} />}>
      <span className={`mood-chip is-${v.tone}`} tabIndex={0} data-testid={full ? 'mood-chip-full' : 'mood-chip'} aria-label={fullText}>
        {full ? fullText : (
          <>
            <span className="mood-word">{v.word} </span>
            <span className="mood-arrow" aria-hidden="true" data-arrow={v.mult < 1 ? '\u25BC' : v.mult > 1 ? '\u25B2' : ''} />
            {multShort(v.mult)}
          </>
        )}
      </span>
    </Tooltip>
  );
}

/** Header chip. */
export const MoodChip = memo(function MoodChip() {
  const g = useGameStore((s) => s.game);
  if (!g) return null;
  return <MoodChipFor g={g} />;
});
