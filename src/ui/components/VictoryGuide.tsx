import { useMemo } from 'react';
import { victoryPaths } from '../../sim';
import type { GameState } from '../../sim';
import { PATH_LABEL } from '../pathLabels';
import { Collapsible } from './Collapsible';
import { victoryRule } from './victoryRule';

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
