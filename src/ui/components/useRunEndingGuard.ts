import { useCallback, useState } from 'react';
import { choiceRunEnding } from './runEnding';

/**
 * Wraps an event / offer `choose` so a choice that can end the run needs a second, explicit confirmation.
 * `request(i)` either chooses at once or opens the confirmation for choice i.
 */
export function useRunEndingGuard(eventId: string | undefined, choose: (index: number) => void) {
  const [confirming, setConfirming] = useState<{ eventId: string; index: number } | null>(null);
  const active = confirming && confirming.eventId === eventId ? confirming.index : null;
  const request = useCallback(
    (index: number) => {
      if (eventId !== undefined && choiceRunEnding(eventId, index)) setConfirming({ eventId, index });
      else choose(index);
    },
    [eventId, choose],
  );
  const cancel = useCallback(() => setConfirming(null), []);
  const confirm = useCallback(() => {
    if (active !== null) {
      setConfirming(null);
      choose(active);
    }
  }, [active, choose]);
  return { confirming: active, request, cancel, confirm };
}
