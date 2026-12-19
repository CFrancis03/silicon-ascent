// One advice row: severity mark, the number-bearing text, the muted fix (with its cost), hold chip and Go.
// Reusable: the Dashboard "Fix next" panel uses it now, and M32's "Needs you now" panel will too.
import { memo } from 'react';
import type { Advice, AdviceSeverity } from '../../sim';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { adviceBreakdown, holdText } from './adviceText';
import { goAdvice } from './stage';
import './advisor.css';

const MARK: Record<AdviceSeverity, string> = { bad: 'Urgent', warn: 'Soon', info: 'Tip' };
export const AdviceItem = memo(function AdviceItem({ advice, onGo = goAdvice }: { advice: Advice; onGo?: (a: Advice) => void }) {
  const hold = holdText(advice);
  return (
    <li className={`adv-item adv-${advice.severity}`} data-testid={`advice-${advice.cause}`}>
      <span className={`adv-mark adv-mark-${advice.severity}`}>{MARK[advice.severity]}</span>
      <div className="adv-body">
        <Tooltip content={<Breakdown rows={adviceBreakdown(advice)} />}>
          <span className="adv-text">{advice.text}</span>
        </Tooltip>
        <p className="adv-fix muted">{advice.fixText}</p>
      </div>
      {hold && <span className="adv-hold tag">{hold}</span>}
      <button type="button" className="adv-go" onClick={() => onGo(advice)} aria-label={`Go: ${advice.fixText}`}>
        Go
      </button>
    </li>
  );
});
