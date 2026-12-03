import { choiceRunEnding, runEndingText } from './runEnding';

export function RunEndingConfirm({ eventId, index, label, onConfirm, onCancel }: { eventId: string; index: number; label: string; onConfirm: () => void; onCancel: () => void }) {
  const r = choiceRunEnding(eventId, index);
  if (!r) return null;
  return (
    <div className="confirm-box" role="group" aria-label="Confirm run-ending choice">
      <strong className="is-bad">{label}</strong>
      <div>{runEndingText(r)}</div>
      <div className="action-row">
        <button type="button" className="danger" onClick={onConfirm}>
          Yes, {r.kind === 'always' ? 'sell the company' : 'take the gamble'}
        </button>
        <button type="button" onClick={onCancel}>
          Go back
        </button>
      </div>
    </div>
  );
}

/** Warning appended to the hint of a choice that can end the run. */
export function RunEndingTag({ eventId, index }: { eventId: string; index: number }) {
  const r = choiceRunEnding(eventId, index);
  if (!r) return null;
  return <span className="tag is-bad"> {r.kind === 'always' ? 'ends the run' : `${String(Math.round(r.p * 100))}%: ends the run`}</span>;
}
