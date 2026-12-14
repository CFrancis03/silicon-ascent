// Shows and clears the standing earnings-call answer (M18). Set from the earnings-call dialog.
import { ASK_AGAIN_SURPRISE_PCT, earningsChoiceLabel, useEarningsPolicy } from '../../earningsPolicy';

export function StandingAnswer() {
  const choice = useEarningsPolicy((s) => s.choice);
  const set = useEarningsPolicy((s) => s.set);
  const label = earningsChoiceLabel(choice);
  if (choice === null || label === null) return <p className="hint">Earnings calls stop the game every quarter. Tick &quot;Answer the same way every quarter&quot; in the dialog to keep your answer.</p>;
  return (
    <p className="hint">
      Standing earnings-call answer: <strong>{label}</strong>. Used every quarter unless results are {ASK_AGAIN_SURPRISE_PCT}% or more off expectations.{' '}
      <button type="button" className="link" onClick={() => set(null)}>Ask me every quarter</button>
    </p>
  );
}
