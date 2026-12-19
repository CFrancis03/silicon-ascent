import { useState } from 'react';
import type { ReactNode } from 'react';
import { Hint } from './Tooltip';

/** A button that first shows what the action costs and asks to confirm. */
export function ConfirmButton({
  label,
  cost,
  onConfirm,
  danger,
  disabled,
  reason,
  ariaLabel,
}: {
  label: string;
  /** States the cost / consequence before confirming. */
  cost: ReactNode;
  onConfirm: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Why the button is disabled (shown in a tooltip). */
  reason?: ReactNode;
  /** Accessible name when the visible label alone does not say what it acts on ("Acquire" -> "Acquire Ditto"). */
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Hint reason={reason} disabled={disabled}>
        <button type="button" className={danger ? 'danger' : undefined} disabled={disabled} aria-label={ariaLabel} onClick={() => setOpen(true)}>
          {label}
        </button>
      </Hint>
    );
  }
  return (
    <div className="confirm-box" role="group" aria-label={`Confirm ${label}`}>
      <div>{cost}</div>
      <div className="action-row">
        <button
          type="button"
          className={danger ? 'danger' : 'primary'}
          onClick={() => {
            setOpen(false);
            onConfirm();
          }}
        >
          Confirm: {label}
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
