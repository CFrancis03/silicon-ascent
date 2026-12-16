// M28 C15: the market mood chip (display only). Header: "Boom ×1.62" (the word folds away on narrow screens); Finance →
// Equity and valuation: the full sentence. The tooltip names the episode and the weeks left.
import { memo } from 'react';
import { marketMood } from '../../sim';
import type { GameState, MarketMoodView } from '../../sim';
import { useGameStore } from '../store';
import { Breakdown, Tooltip } from './Tooltip';

function tipRows(v: MarketMoodView): [string, string][] {
  const rows: [string, string][] = [['Company values now', v.label.replace(/^\S+ /, '')]];
  if (v.episode) rows.push(['Episode', v.episode]);
  if (v.weeksLeft > 0) rows.push(['Weeks left', String(v.weeksLeft)]);
  rows.push(['Effect', v.text.replace(/^[^.]*\. /, '')]);
  return rows;
}

export function MoodChipFor({ g, full = false }: { g: GameState; full?: boolean }) {
  const v = marketMood(g);
  if (!v.shown) return null;
  return (
    <Tooltip content={<Breakdown rows={tipRows(v)} />}>
      <span className={`mood-chip is-${v.tone}`} tabIndex={0} data-testid={full ? 'mood-chip-full' : 'mood-chip'} aria-label={v.text}>
        {full ? v.text : (
          <>
            <span className="mood-word">{v.label.split(' ')[0]} </span>
            {v.label.split(' ')[1]}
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
