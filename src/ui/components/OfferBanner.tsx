import { useCallback, useMemo, useRef } from 'react';
import { pendingOffers } from '../../sim';
import type { GameState } from '../../sim';
import { Breakdown, Tooltip } from './Tooltip';
import { fmtMoney, fmtMoneyExact, fmtWeeks } from '../format';
import { useGameStore } from '../store';
import { EffectPreview } from './EffectPreview';
import { useChoiceHotkeys } from './choiceHotkeys';
import { RunEndingConfirm, RunEndingTag } from './RunEndingGuard';
import { useRunEndingGuard } from './useRunEndingGuard';
import { useDialogFocus } from './useDialogFocus';

const NO_CHOICES: { index: number; available: boolean }[] = [];

/** Modal for rival offers (buyouts, poaching, patent suits). The sim is paused while any is pending. */
export function OfferBanner() {
  const game = useGameStore((s) => s.game) as GameState;
  const dispatch = useGameStore((s) => s.dispatch);
  const offers = useMemo(() => pendingOffers(game), [game.events, game.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  // L26: only the offer that is the pending event; queued offers wait behind it, so two dialogs never stack.
  const o = useMemo(() => offers.find((x) => x.pending), [offers]);
  const offerId = o?.id;
  const choose = useCallback((i: number) => { if (offerId !== undefined) dispatch({ type: 'respondToOffer', offerId, choiceIndex: i }); }, [dispatch, offerId]);
  const guard = useRunEndingGuard(o?.eventId, choose);
  useChoiceHotkeys(o ? o.choices : NO_CHOICES, guard.request);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, !!o); // no Escape: an offer needs a decision
  if (!o) return null;
  return (
    <div className="modal-backdrop">
      <div ref={dialogRef} className="modal panel" role="alertdialog" aria-modal="true" aria-label={o.title}>
        <h2>{o.title}</h2>
        <p className="hint">
          From {o.rivalName}. {offers.length > 1 ? `${String(offers.length - 1)} more waiting. ` : ''}
          <Tooltip content={<Breakdown rows={[['Amount at stake', fmtMoneyExact(o.amount)], ['Auto-resolves (first choice) in', fmtWeeks(o.weeksLeft)]]} />}>
            <span className="num">{fmtMoney(o.amount)}, decide within {fmtWeeks(o.weeksLeft)}</span>
          </Tooltip>
        </p>
        <p>{o.text}</p>
        <div className="offer-choices">
          {o.choices.map((c) => (
            <div key={c.index} className="offer-choice">
              <button type="button" disabled={!c.available} aria-keyshortcuts={String(c.index + 1)} onClick={() => guard.request(c.index)}>
                <kbd aria-hidden="true">{c.index + 1}</kbd> {c.label}
              </button>
              <span className="hint">
                {c.tooltip}
                <RunEndingTag eventId={o.eventId} index={c.index} />
                {c.cashHint !== 0 && (
                  <Tooltip content={<Breakdown rows={[['Direct cash effect (excludes chance outcomes)', fmtMoneyExact(c.cashHint)]]} />}>
                    <span className={`num ${c.cashHint < 0 ? 'is-bad' : ''}`}> [{c.cashHint > 0 ? '+' : ''}{fmtMoney(c.cashHint)}]</span>
                  </Tooltip>
                )}
                {c.reason && <span className="is-warn"> Unavailable: {c.reason}</span>}
              </span>
              <EffectPreview lines={c.previews} label={c.label} />
            </div>
          ))}
        </div>
        {guard.confirming !== null && (
          <RunEndingConfirm eventId={o.eventId} index={guard.confirming} label={o.choices[guard.confirming]?.label ?? ''} onConfirm={guard.confirm} onCancel={guard.cancel} />
        )}
      </div>
    </div>
  );
}
