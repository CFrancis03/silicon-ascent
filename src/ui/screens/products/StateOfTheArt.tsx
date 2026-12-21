// M39 B1 (m39-living-market.md §B UI): the designer's "State of the art" row. Reads `designFrontier` only.
import { designFrontier } from '../../../sim';
import type { GameState, ProductDesign, SegmentAttractiveness } from '../../../sim';
import { Meter } from '../../components/Meter';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtNum, fmtPct } from '../../format';
import { cap } from './labels';

export function StateOfTheArt({ game, draft, row }: { game: GameState; draft: ProductDesign; row: SegmentAttractiveness }) {
  const a = designFrontier(game, draft, row);
  if (!a) return null;
  return (
    <div data-testid="state-of-art">
      <div className="meter-row">
        <span>State of the art</span>
        <Meter frac={a.rel} tone={a.outdated ? 'warn' : undefined} label="Your features against the state of the art" />
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Your design, feature points', fmtNum(a.own)],
                ['Best on sale (yours included)', fmtNum(a.poolBest)],
                ['Best known required parts, anyone\'s research', fmtNum(a.front)],
                [`Floor: ${fmtPct(a.frac)} of best known parts`, fmtNum(a.frac * a.front)],
                ['Bar: best on sale or floor, if higher', fmtNum(a.bar)],
              ]}
              total={['Yours / bar', fmtPct(a.rel)]}
            />
          }
        >
          <span className="num">{fmtPct(a.rel)}</span>
        </Tooltip>
      </div>
      <p className="hint">
        {a.segmentName}: your features score {fmtNum(a.own)}; the bar is {fmtNum(a.bar)}.
        {a.outdated && <strong className="is-warn"> Would launch outdated.</strong>}
      </p>
      {a.behind.map((s) => (
        <p key={s.slotId} className="hint">
          {cap(s.slotId)}: best known is {s.bestName}; yours is {s.yoursName ?? 'empty'}. {s.unlocked ? 'Pick it above.' : 'Not researched.'}
        </p>
      ))}
    </div>
  );
}
