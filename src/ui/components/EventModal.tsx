import { useCallback, useMemo } from 'react';
import { pendingEvent, pendingOffers } from '../../sim';
import type { GameState } from '../../sim';
import { Breakdown, Tooltip } from './Tooltip';
import { fmtMoney, fmtMoneyExact, fmtWeeks } from '../format';
import { useGameStore } from '../store';
import { useChoiceHotkeys } from './choiceHotkeys';

const NO_CHOICES: { index: number; available: boolean }[] = [];

/**
 * Modal for the pending event when it is not a rival offer (those use OfferBanner). The store pauses while an event
 * is pending; resolving it lets the player resume.
 */
export function EventModal() {
  const game = useGameStore((s) => s.game) as GameState;
  const dispatch = useGameStore((s) => s.dispatch);
  const ev = useMemo(() => pendingEvent(game), [game.events, game.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const isOffer = useMemo(() => pendingOffers(game).some((o) => o.pending), [game.events, game.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = useCallback((i: number) => dispatch({ type: 'resolveEvent', choiceIndex: i }), [dispatch]);
  useChoiceHotkeys(ev && !isOffer ? ev.choices : NO_CHOICES, choose);
  if (!ev || isOffer || game.status !== 'running') return null;
  return (
    <div className="modal-backdrop">
      <div className={`modal panel event-modal tone-${ev.tone}`} role="alertdialog" aria-modal="true" aria-label={ev.title}>
        <h2>{ev.title}</h2>
        <p className="hint">
          <span className="muted">{ev.category}</span>
          {' · '}
          <Tooltip content={<Breakdown rows={[['Auto-resolves (first choice) in', fmtWeeks(ev.weeksLeft)], ['Events waiting behind this one', String(ev.queued)]]} />}>
            <span className="num">decide within {fmtWeeks(ev.weeksLeft)}</span>
          </Tooltip>
          {ev.queued > 0 ? ` · ${String(ev.queued)} more waiting` : ''}
        </p>
        <p>{ev.text}</p>
        <div className="offer-choices">
          {ev.choices.map((c) => (
            <div key={c.index} className="offer-choice">
              <button type="button" disabled={!c.available} aria-keyshortcuts={String(c.index + 1)} onClick={() => choose(c.index)}>
                <kbd aria-hidden="true">{c.index + 1}</kbd> {c.label}
              </button>
              <span className="hint">
                {c.tooltip}
                {c.cashHint !== 0 && (
                  <Tooltip content={<Breakdown rows={[['Direct cash effect (excludes chance outcomes)', fmtMoneyExact(c.cashHint)]]} />}>
                    <span className={`num ${c.cashHint < 0 ? 'is-bad' : ''}`}> [{c.cashHint > 0 ? '+' : ''}{fmtMoney(c.cashHint)}]</span>
                  </Tooltip>
                )}
                {c.reason && <span className="is-warn"> Unavailable: {c.reason}</span>}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
