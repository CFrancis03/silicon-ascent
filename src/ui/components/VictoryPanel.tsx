import { useMemo } from 'react';
import { victoryPaths } from '../../sim';
import type { GameState } from '../../sim';
import { Breakdown, Tooltip } from './Tooltip';
import { fmtMoney, fmtPct } from '../format';
import { PATH_LABEL } from '../pathLabels';

/** Compact progress per victory path. */
export function VictoryPanel({ g }: { g: GameState }) {
  const paths = useMemo(() => victoryPaths(g), [g.victory, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="panel" aria-label="Victory progress" data-tour="victory">
      <h3 className="panel-title">Victory paths</h3>
      {paths.map((p) => (
        <div className="kv" key={p.path}>
          <span>{PATH_LABEL[p.path]}</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Progress', fmtPct(p.progress, 1)],
                  ['Condition holds now', p.holding ? 'yes' : 'no'],
                  ['Weeks held', p.holdWeeks > 0 ? `${String(p.weeks)} / ${String(p.holdWeeks)}` : 'wins on success'],
                  ['Opens in era', String(p.minEra)],
                  ...(p.ecosystem && p.ecosystem.target > 0
                    ? [
                        [
                          p.integrated ? `Rivals + ${fmtPct(p.integrated.firstPartyWeight)} of your own apps earn` : 'Rivals earn on your platforms',
                          `${fmtMoney(p.ecosystem.perYear)}/yr of ${fmtMoney(p.ecosystem.target)}/yr`,
                        ] as [string, string],
                      ]
                    : []),
                  ...(p.integrated
                    ? [['Vertical Integration', `share target ${fmtPct(p.integrated.share)}, third-party target ${fmtPct(p.integrated.minThirdParty)}; your own software on your own devices counts toward the ecosystem`] as [string, string]]
                    : []),
                  ['Blocker', p.blocker ?? 'none'],
                ]}
                total={['Weighting', '80% metric, 20% weeks held']}
              />
            }
          >
            <span className="num">
              <progress max={1} value={p.progress} aria-label={`${PATH_LABEL[p.path]} progress`} /> {fmtPct(p.progress)}
              {p.holding ? ' (holding)' : ''}
            </span>
          </Tooltip>
        </div>
      ))}
    </section>
  );
}
