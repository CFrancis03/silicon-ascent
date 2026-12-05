import { useEffect, useMemo } from 'react';
import type { GameState } from '../../sim';
import { Breakdown, Hint, Tooltip } from '../components/Tooltip';
import { NOT_CONFIGURED, leaderboardConfigured } from './config';
import { useIdentity } from './identity';
import { NameField } from './NameField';
import { nameProblem } from './names';
import { eligibilityOf, rankSummary, useSubmission } from './submit';

/** "Submit to leaderboard" on the Score screen: eligibility, then verifying -> verified with rank or a readable rejection. */
export function SubmitPanel({ g }: { g: GameState }) {
  const configured = leaderboardConfigured();
  const elig = useMemo(() => eligibilityOf(g), [g]);
  const key = elig.ok ? elig.key : '';
  const state = useSubmission((s) => (key === '' ? undefined : s.byKey[key]));
  const submit = useSubmission((s) => s.submit);
  const resume = useSubmission((s) => s.resume);
  const name = useIdentity((s) => s.name);
  const nameOk = nameProblem(name) === null;

  useEffect(() => {
    if (configured && key !== '') void resume(key);
  }, [configured, key, resume]);

  // Not a ranked run: nothing to offer, and nothing to nag about.
  if (!g.meta.ranked) return null;
  if (!configured) {
    return (
      <section className="panel" aria-label="Leaderboard">
        <h3 className="panel-title">Leaderboard</h3>
        <p className="muted">{NOT_CONFIGURED}. This run is ranked, but this build has no leaderboard server.</p>
      </section>
    );
  }
  if (!elig.ok) {
    return (
      <section className="panel" aria-label="Leaderboard">
        <h3 className="panel-title">Leaderboard</h3>
        <p role="note" className="alert alert-warn" data-testid="not-eligible">{elig.reason}</p>
      </section>
    );
  }
  const busy = state?.phase === 'sending' || state?.phase === 'verifying';
  const done = state?.phase === 'verified' || state?.phase === 'rejected';
  const ranks = state?.run ? rankSummary(state.run) : [];
  const label = state?.phase === 'failed' && state.retryable ? 'Try again' : 'Submit to leaderboard';
  const why = !nameOk ? 'Set a display name first.' : undefined;
  return (
    <section className="panel" aria-label="Leaderboard">
      <h3 className="panel-title">Leaderboard</h3>
      <p className="hint">
        The server replays your run from its seed and action log and computes the score itself.{' '}
        <Tooltip content={<Breakdown rows={[['Sent', 'seed, options, action log, display name, anonymous player secret'], ['Not sent', 'saves, profile, anything personal']]} />}>
          <span className="link">What is sent?</span>
        </Tooltip>
      </p>
      {!done && <NameField />}
      {!done && (
        <div className="action-row">
          <Hint reason={why} disabled>
            <button type="button" className="primary" disabled={busy || !nameOk} onClick={() => void submit(elig)}>
              {label}
            </button>
          </Hint>
        </div>
      )}
      {state?.phase === 'sending' && <p role="status">Sending your run...</p>}
      {state?.phase === 'verifying' && (
        <p role="status" data-testid="submit-status">
          Verifying... {state.run ? `(${state.run.status})` : '(queued)'}
          {state.duplicate ? ' This run was already submitted; following the earlier submission.' : ''}
        </p>
      )}
      {state?.phase === 'verified' && (
        <div role="status" className="alert alert-good" data-testid="submit-status">
          <strong>Verified</strong>
          {ranks.length > 0 ? `: ${ranks.join(', ')}.` : '.'}
          {state.duplicate && <p className="hint">This run was already submitted earlier.</p>}
        </div>
      )}
      {state?.phase === 'rejected' && (
        <div role="alert" className="alert alert-bad" data-testid="submit-status">
          <strong>Rejected.</strong> {state.message}
          {state.retryable && (
            <p>
              <button type="button" onClick={() => void submit(elig)}>Try again</button>
            </p>
          )}
        </div>
      )}
      {state?.phase === 'failed' && (
        <p role="alert" className="alert alert-bad" data-testid="submit-status">
          {state.message}
        </p>
      )}
    </section>
  );
}
