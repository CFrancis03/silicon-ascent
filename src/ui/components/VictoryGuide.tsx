import { useMemo } from 'react';
import { ALERTS, BALANCE } from '../../data/balance';
import { retireView, victoryPaths } from '../../sim';
import type { GameState, RetireView } from '../../sim';
import { holdLate, runEndLabel, runEndText } from '../endDate';
import { fmtMoney, fmtNum, pluralize } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { useGameStore } from '../store';
import { Collapsible } from './Collapsible';
import { ConfirmButton } from './Confirm';
import { nearMissView } from '../nearMiss';
import { Breakdown, Tooltip } from './Tooltip';
import { victoryRule } from './victoryRule';

const pts = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * M28 C12 "Retire now": from era victory.retire.minEra, once no victory path can finish before the end (the sim's
 * generous reach test), the run can end as a scored loss at calm-market value with the near-miss bonus.
 */
function RetirePanel({ r, weeksLeft }: { r: RetireView; weeksLeft: number }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const S = BALANCE.victory.score;
  const p = r.preview;
  if (!r.shown || !p) return null;
  // L15: far from the end, a disabled red button is clutter for years: one line says why it is not open yet.
  if (r.blocked !== null && weeksLeft > ALERTS.m29.retireShowWeeks) {
    return (
      <p className="hint" data-testid="retire-now">
        Retire now opens later ({pluralize(weeksLeft, 'week')} to the end): {r.blocked}
      </p>
    );
  }
  const weight = p.weight ?? S.lossWeight;
  return (
    <div className="retire-now" data-testid="retire-now">
      <h4 className="panel-sub">Retire now</h4>
      <p className="hint">
        {r.blocked === null
          ? 'No victory path can finish before the run ends. Retiring ends the run now as a loss; playing on keeps the chance that the estimate is wrong and lets wealth, tech and market keep growing.'
          : r.blocked}
      </p>
      <ConfirmButton
        label="Retire now"
        danger
        disabled={r.blocked !== null}
        reason={r.blocked ?? undefined}
        cost={
          <span data-testid="retire-preview">
            The run ends today as a loss (retired). Score if you retire now: {pts(p.outcome)} for retiring + {pts(p.nearMiss ?? 0)} near miss + {fmtNum(weight * 100, 0)}% of{' '}
            {pts(p.base ?? p.wealth + p.tech + p.market)} for wealth, tech and market (your stake at calm markets: {fmtMoney(p.founderWealth)})
            {(p.capped ?? 0) > 0 ? `, capped at ${pts(S.lossCap)}` : ''} = {pts(p.subtotal)}, x{p.difficultyMult.toFixed(2)} difficulty ={' '}
            <strong>{pts(p.total)}</strong> ({String(p.legacyPoints)} LP). You cannot undo this.
          </span>
        }
        onConfirm={() => dispatch({ type: 'retire' })}
      />
    </div>
  );
}

/** Dashboard companion to the progress bars: what each win needs and what is blocking it now, visible without hovering. */
export function VictoryGuide({ g }: { g: GameState }) {
  const paths = useMemo(() => victoryPaths(g), [g.victory, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const retire = useMemo(() => retireView(g), [g]);
  const nm = useMemo(() => nearMissView(g), [g.victory, g.tick, g.world.era]); // eslint-disable-line react-hooks/exhaustive-deps
  // M39 G: a weekly sprint has no victory paths; it is scored on founder value at its deadline.
  const sprint = g.meta.weekly?.sprint ?? null;
  if (sprint !== null) {
    return (
      <Collapsible title="How to score" defaultOpen className="panel victory-guide" headingLevel={3}>
        <p className="hint" data-testid="run-end">
          {runEndText(g.tick, sprint.endTick)}. This weekly is a sprint: no victory paths, no sale and no retiring. At the deadline your founder value
          (your equity x the company value at calm markets) is scored against the {fmtMoney(sprint.target)} target:{' '}
          {fmtNum(BALANCE.victory.score.sprint.pts, 0)} x log2(1 + value / target).
        </p>
      </Collapsible>
    );
  }
  return (
    <Collapsible title="How to win" defaultOpen className="panel victory-guide" headingLevel={3}>
      <p className="hint" data-tour="victory-guide">Any one path wins the game. The bars above show progress; this is what each needs and what holds it back right now.</p>
      <p className="hint" data-testid="run-end">
        {runEndText(g.tick)}. Reaching {runEndLabel()} without a win ends the run as a loss (time ran out); every hold below has to finish before then.
      </p>
      <p className="hint" data-testid="near-miss">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Best progress of any path so far (its Victory bar, or moonshot research done)', `${fmtNum(nm.peak * 100, 1)}%`],
                ['Bonus starts at', `${fmtNum(nm.from * 100, 0)}%`],
                ['Most it pays', `${fmtNum(nm.maxPts, 0)} points`],
              ]}
              total={['Bonus if the run ended in a loss now', `${fmtNum(nm.bonus, 0)} points`]}
            />
          }
        >
          <span>{nm.text}</span>
        </Tooltip>
      </p>
      <dl className="victory-guide-list">
        {paths.map((p) => {
          // Greyed from the Retire era on (earlier, today's research speed would understate the moonshot's reach).
          const reach = retire.shown ? retire.reach.paths[p.path] : { open: true, why: '' };
          return (
            <div key={p.path} className={reach.open ? undefined : 'is-closed'} data-reach={reach.open ? 'open' : 'closed'}>
              <dt>
                {PATH_LABEL[p.path]}
                {!reach.open && <span className="muted"> (out of reach)</span>}
              </dt>
              <dd>
                {victoryRule(p.path, g)}
                <span className="victory-blocker">
                  {' '}
                  <strong>Now:</strong> {p.blocker ?? 'conditions met, keep holding'}.
                </span>
                {!reach.open && <span className="muted"> {reach.why}.</span>}
                {holdLate(p.path, g.tick, p.blocker, p.holdWeeks) && <span className="alert alert-warn victory-late"> {holdLate(p.path, g.tick, p.blocker, p.holdWeeks)}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <RetirePanel r={retire} weeksLeft={Math.max(0, BALANCE.time.endTick - g.tick)} />
    </Collapsible>
  );
}
