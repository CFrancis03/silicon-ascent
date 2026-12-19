import { feedbackUrl } from '../config';
import { feedbackTitle, buildRunSummary } from '../runSummary';
import { usePrefs } from '../prefs';
import { useGameStore } from '../store';

/** "Send feedback" link to a prefilled GitHub issue. In a game it carries the run summary; hidden when no URL is configured. */
export function FeedbackLink({ className, withSummary = true }: { className?: string; withSummary?: boolean }) {
  const g = useGameStore((s) => s.game);
  const names = usePrefs((s) => s.shareNames);
  const url = feedbackUrl(withSummary && g ? buildRunSummary(g, { names }) : undefined, feedbackTitle(withSummary ? g : null));
  if (url === '') return null;
  return (
    <span className="feedback-wrap">
      <a className={`support-link${className ? ` ${className}` : ''}`} href={url} target="_blank" rel="noopener noreferrer" data-testid="feedback-link">
        Send feedback
      </a>
      <span className="hint feedback-hint"> Opens GitHub; needs a free account.</span>
    </span>
  );
}
