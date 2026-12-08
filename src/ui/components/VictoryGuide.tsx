import { useMemo } from 'react';
import { BALANCE } from '../../data/balance';
import { victoryPaths } from '../../sim';
import type { GameState, VictoryPath } from '../../sim';
import { fmtMoney, fmtPct } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { Collapsible } from './Collapsible';

const V = BALANCE.victory;

/** Plain-language win condition per path; every number is read from BALANCE.victory. */
export function victoryRule(path: VictoryPath): string {
  switch (path) {
    case 'moonshot':
      return 'Complete a victory moonshot (AGI, quantum or fusion) from the Moonshots lane of the Tech Tree. It costs a lot of research points, needs compute, and can fail.';
    case 'marketCap':
      return `Be a public company worth at least ${fmtMoney(V.marketCap.threshold)} for ${String(V.marketCap.holdWeeks)} weeks in a row, from era ${String(V.marketCap.minEra)}.`;
    case 'dominance':
      return `Hold at least ${fmtPct(V.dominance.share, 0)} market share in ${String(V.dominance.segments)} segments at once for ${String(V.dominance.holdWeeks)} weeks in a row (a segment under ${fmtPct(V.dominance.minSegmentFrac, 0)} of the world market does not count), from era ${String(V.dominance.minEra)}.`;
    case 'legacy':
      return `Own the platforms your industry runs on: ${fmtPct(V.legacy.share, 0)} of hosted revenue, ${fmtPct(V.legacy.minThirdParty, 0)} of it earned by other companies' products, and at least ${fmtMoney(V.legacy.minEcosystem)} a year of that third-party revenue (the Legacy ecosystem row), held ${String(V.legacy.holdWeeks)} weeks, from era ${String(V.legacy.minEra)}.`;
  }
}

/** Dashboard companion to the progress bars: what each win needs and what is blocking it now, visible without hovering. */
export function VictoryGuide({ g }: { g: GameState }) {
  const paths = useMemo(() => victoryPaths(g), [g.victory, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Collapsible title="How to win" defaultOpen className="panel victory-guide" headingLevel={3}>
      <p className="hint">Any one path wins the game. The bars above show progress; this is what each needs and what holds it back right now.</p>
      <dl className="victory-guide-list">
        {paths.map((p) => (
          <div key={p.path}>
            <dt>{PATH_LABEL[p.path]}</dt>
            <dd>
              {victoryRule(p.path)}
              <span className="victory-blocker">
                {' '}
                <strong>Now:</strong> {p.blocker ?? 'conditions met, keep holding.'}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Collapsible>
  );
}
