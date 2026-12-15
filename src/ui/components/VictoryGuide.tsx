import { useMemo } from 'react';
import { victoryPaths } from '../../sim';
import type { GameState } from '../../sim';
import { holdLate, runEndLabel, runEndText } from '../endDate';
import { PATH_LABEL } from '../pathLabels';
import { Collapsible } from './Collapsible';
import { victoryRule } from './victoryRule';

/** Dashboard companion to the progress bars: what each win needs and what is blocking it now, visible without hovering. */
export function VictoryGuide({ g }: { g: GameState }) {
  const paths = useMemo(() => victoryPaths(g), [g.victory, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Collapsible title="How to win" defaultOpen className="panel victory-guide" headingLevel={3}>
      <p className="hint">Any one path wins the game. The bars above show progress; this is what each needs and what holds it back right now.</p>
      <p className="hint" data-testid="run-end">
        {runEndText(g.tick)}. Reaching {runEndLabel()} without a win ends the run as a loss (time ran out); every hold below has to finish before then.
      </p>
      <dl className="victory-guide-list">
        {paths.map((p) => (
          <div key={p.path}>
            <dt>{PATH_LABEL[p.path]}</dt>
            <dd>
              {victoryRule(p.path, g)}
              <span className="victory-blocker">
                {' '}
                <strong>Now:</strong> {p.blocker ?? 'conditions met, keep holding'}.
              </span>
              {holdLate(p.path, g.tick, p.blocker, p.holdWeeks) && <span className="alert alert-warn victory-late"> {holdLate(p.path, g.tick, p.blocker, p.holdWeeks)}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </Collapsible>
  );
}
