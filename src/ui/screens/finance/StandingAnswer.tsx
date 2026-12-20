// Shows and clears the standing earnings-call answer (M18; on by default since M39 E1). Set from the earnings-call
// dialog. Also says when calls happen and what sandbagging (Conservative answers in a row) is costing.
import type { GameState } from '../../../sim';
import { ASK_AGAIN_SURPRISE_PCT, earningsChoiceLabel, useEarningsPolicy } from '../../earningsPolicy';
import { callWhenText, sandbagText } from './earningsText';

export function StandingAnswer({ game = null }: { game?: GameState | null }) {
  const choice = useEarningsPolicy((s) => s.choice);
  const set = useEarningsPolicy((s) => s.set);
  const label = earningsChoiceLabel(choice);
  const sandbag = game?.finance.public ? sandbagText(game.finance.sandbag) : null;
  return (
    <>
      {choice === null || label === null ? (
        <p className="hint">
          {callWhenText()} Each one stops the game. Tick &quot;Answer the same way every quarter&quot; in the dialog to keep your answer.
        </p>
      ) : (
        <p className="hint">
          {callWhenText()} Standing answer: <strong>{label}</strong>, unless results are {ASK_AGAIN_SURPRISE_PCT}% or more off.{' '}
          <button type="button" className="link" onClick={() => set(null)}>
            Ask me every time
          </button>
        </p>
      )}
      {sandbag && (
        <p className="hint is-warn" data-testid="sandbag">
          {sandbag}
        </p>
      )}
    </>
  );
}
