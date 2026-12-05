import { useId, useState } from 'react';
import { Tooltip } from '../components/Tooltip';
import { useIdentity } from './identity';
import { NAME_MAX, NAME_MIN, nameProblem, normalizeName } from './names';

/** Display-name setting with live validation (3-20 characters, A-Z 0-9 space _ . -, word filter). */
export function NameField({ onSaved }: { onSaved?: (name: string) => void }) {
  const stored = useIdentity((s) => s.name);
  const setName = useIdentity((s) => s.setName);
  const [draft, setDraft] = useState(stored);
  const id = useId();
  const problem = nameProblem(draft);
  const dirty = normalizeName(draft) !== stored;
  const shown = draft === '' ? null : problem;
  const save = (): void => {
    const r = setName(draft);
    if (r.ok) {
      setDraft(r.name);
      onSaved?.(r.name);
    }
  };
  return (
    <div className="field lb-name">
      <label htmlFor={id}>
        <Tooltip content={`Shown on the leaderboard. ${String(NAME_MIN)}-${String(NAME_MAX)} characters: letters, digits, spaces, and _ . - only. Not an account: no email, nothing else is sent.`} variant="control">
          <span>Display name</span>
        </Tooltip>
      </label>
      <span className="seed-row">
        <input
          id={id}
          value={draft}
          maxLength={NAME_MAX + 10}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={shown !== null}
          aria-describedby={`${id}-msg`}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (problem === null) save();
            }
          }}
        />
        <button type="button" onClick={save} disabled={problem !== null || !dirty}>Save name</button>
      </span>
      <span id={`${id}-msg`} className={`hint${shown !== null ? ' is-warn' : ''}`} role={shown !== null ? 'alert' : undefined}>
        {shown ?? (stored !== '' && !dirty ? `Saved as ${stored}.` : `${String(NAME_MIN)}-${String(NAME_MAX)} characters.`)}
      </span>
    </div>
  );
}
