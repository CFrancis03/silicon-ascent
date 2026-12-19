// "Fix next": the advisor's survival items (at most three) at the top of the Dashboard.
import { useAdvice } from './useAdvice';
import { AdviceItem } from './AdviceItem';

export function AdvisorPanel() {
  const items = useAdvice();
  if (items.length === 0) return null;
  return (
    <section className="panel adv-panel" aria-label="Fix next" data-tour="advisor">
      <h3 className="panel-title">Fix next</h3>
      <ul className="adv-list">
        {items.map((a) => (
          <AdviceItem key={a.cause} advice={a} />
        ))}
      </ul>
      <p className="hint adv-note">Go opens the screen with the fix ready. Nothing changes until you confirm.</p>
    </section>
  );
}
