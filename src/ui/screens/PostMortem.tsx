// M31: the bankruptcy post-mortem. Self-contained: the score screen renders <PostMortem g={g} /> for a bankruptcy.
// Three biggest causes, each with the week it started and a hint for the next run. Selector only; no sim changes.
import { useMemo } from 'react';
import { bankruptcyCauses } from '../../sim';
import type { DeathCause, GameState } from '../../sim';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, formatDate } from '../format';
import { CAUSE_NAME, NEXT_RUN } from '../advisor/postMortemText';
import '../advisor/advisor.css';

const when = (c: DeathCause): string => (c.clipped ? `before ${formatDate(c.startTick)}` : `from ${formatDate(c.startTick)} (week ${String(c.startTick)})`);

export function PostMortem({ g }: { g: GameState }) {
  const pm = useMemo(() => bankruptcyCauses(g, fmtMoney), [g]);
  if (pm.headline === '' && pm.causes.length === 0) return null;
  return (
    <div className="pm" aria-label="What sank the company" data-testid="post-mortem">
      {pm.headline && <p className="hint">{pm.headline}</p>}
      <ol className="pm-list">
        {pm.causes.map((c) => (
          <li key={c.cause} className="pm-item" data-testid={`pm-${c.cause}`}>
            <strong>{CAUSE_NAME[c.cause]}</strong> <span className="pm-when"> {when(c)}</span>
            <div className="pm-text">
            <Tooltip
              content={
                <Breakdown
                  rows={[...Object.entries(c.numbers).map(([k, v]): [string, string] => [k.replace(/([A-Z])/g, ' $1').toLowerCase(), fmtNum(v, Number.isInteger(v) ? 0 : 2)])]}
                  total={['Cost over the window', fmtMoneyExact(c.cost)]}
                />
              }
            >
              <span>{c.text}</span>
            </Tooltip>
            </div>
            <p className="hint">Next run: {NEXT_RUN[c.cause]}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
