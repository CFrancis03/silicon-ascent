import { useCallback, useMemo, useRef, useState } from 'react';
import { BALANCE } from '../../data/balance';
import { pendingEvent, pendingEventPreviews, pendingOffers } from '../../sim';
import type { GameState } from '../../sim';
import { Breakdown, Tooltip } from './Tooltip';
import { guidanceNote } from '../earningsCall';
import { ASK_AGAIN_SURPRISE_PCT, EARNINGS_EVENT_ID, useEarningsPolicy } from '../earningsPolicy';
import { fmtMoney, fmtMoneyExact, fmtWeeks } from '../format';
import { useGameStore } from '../store';
import { EffectPreview } from './EffectPreview';
import { useChoiceHotkeys } from './choiceHotkeys';
import { RunEndingConfirm, RunEndingTag } from './RunEndingGuard';
import { useRunEndingGuard } from './useRunEndingGuard';
import { useDialogFocus } from './useDialogFocus';

const NO_CHOICES: { index: number; available: boolean }[] = [];

/**
 * Modal for the pending event when it is not a rival offer (those use OfferBanner). The store pauses while an event
 * is pending; resolving it lets the player resume.
 */
export function EventModal() {
  const game = useGameStore((s) => s.game) as GameState;
  const dispatch = useGameStore((s) => s.dispatch);
  const ev = useMemo(() => pendingEvent(game), [game.events, game.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const previews = useMemo(() => pendingEventPreviews(game), [game.events, game.tick, game.products]); // eslint-disable-line react-hooks/exhaustive-deps
  const isOffer = useMemo(() => pendingOffers(game).some((o) => o.pending), [game.events, game.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const [remember, setRemember] = useState(false);
  const choose = useCallback(
    (i: number) => {
      if (remember && ev?.eventId === EARNINGS_EVENT_ID) useEarningsPolicy.getState().set(i);
      dispatch({ type: 'resolveEvent', choiceIndex: i });
    },
    [dispatch, remember, ev?.eventId],
  );
  const guard = useRunEndingGuard(ev?.eventId, choose);
  useChoiceHotkeys(ev && !isOffer ? ev.choices : NO_CHOICES, guard.request);
  const shown = !!ev && !isOffer && game.status === 'running';
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, shown); // no Escape: an event needs a decision
  if (!ev || !shown) return null;
  // Initial focus goes to the first choice you can take, not to the "decide within" tooltip trigger (it would open over the text).
  const firstAvailable = ev.choices.find((c) => c.available)?.index ?? -1;
  return (
    <div className="modal-backdrop">
      <div ref={dialogRef} className={`modal panel event-modal tone-${ev.tone}`} role="alertdialog" aria-modal="true" aria-label={ev.title}>
        <h2>{ev.title}</h2>
        <p className="hint">
          <span className="muted">{ev.category}</span>
          {' · '}
          <Tooltip content={<Breakdown rows={[['Auto-resolves (first choice) in', fmtWeeks(ev.weeksLeft)], ['Ignored events apply the first choice after', fmtWeeks(BALANCE.events.autoResolveWeeks)], ['Events waiting behind this one', String(ev.queued)]]} />}>
            <span className="num">decide within {fmtWeeks(ev.weeksLeft)} (of {fmtWeeks(BALANCE.events.autoResolveWeeks)})</span>
          </Tooltip>
          {ev.queued > 0 ? ` · ${String(ev.queued)} more waiting` : ''}
        </p>
        <p>{ev.text}</p>
        <div className="offer-choices">
          {ev.choices.map((c) => (
            <div key={c.index} className="offer-choice">
              <button type="button" disabled={!c.available} data-autofocus={c.index === firstAvailable ? '' : undefined} aria-keyshortcuts={String(c.index + 1)} onClick={() => guard.request(c.index)}>
                <kbd aria-hidden="true">{c.index + 1}</kbd> {c.label}
              </button>
              <span className="hint">
                {c.tooltip}
                <RunEndingTag eventId={ev.eventId} index={c.index} />
                {c.cashHint !== 0 && (
                  <Tooltip content={<Breakdown rows={[['Direct cash effect (excludes chance outcomes)', fmtMoneyExact(c.cashHint)]]} />}>
                    <span className={`num ${c.cashHint < 0 ? 'is-bad' : ''}`}> [{c.cashHint > 0 ? '+' : ''}{fmtMoney(c.cashHint)}]</span>
                  </Tooltip>
                )}
                {c.reason && <span className="is-warn"> Unavailable: {c.reason}</span>}
                {guidanceNote(game, ev.eventId, c.index) && <span className="muted guidance-note"> {guidanceNote(game, ev.eventId, c.index)}</span>}
              </span>
              <EffectPreview lines={previews[c.index]} label={c.label} />
            </div>
          ))}
        </div>
        {ev.eventId === EARNINGS_EVENT_ID && <RememberAnswer checked={remember} onChange={setRemember} />}
        {guard.confirming !== null && (
          <RunEndingConfirm eventId={ev.eventId} index={guard.confirming} label={ev.choices[guard.confirming]?.label ?? ''} onConfirm={guard.confirm} onCancel={guard.cancel} />
        )}
      </div>
    </div>
  );
}

/** Opt in to a standing answer: the choice made after ticking this becomes the answer to later calls (still asked after a big miss or beat). */
function RememberAnswer({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <p className="hint remember-answer">
      <label>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> Answer the same way every quarter from now on. I will still be asked after a miss or beat of{' '}
        {ASK_AGAIN_SURPRISE_PCT}% or more, and can change it on the Finance screen.
      </label>
    </p>
  );
}
