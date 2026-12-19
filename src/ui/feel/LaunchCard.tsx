import { useEffect } from 'react';
import { CategoryIcon } from './categoryIcons';
import { FEEL } from './config';
import { useFeelUi } from './feelStore';

/** Non-blocking "launched" card at top centre. Does not pause the clock. */
export function LaunchCard() {
  const info = useFeelUi((s) => s.launch);
  const clear = useFeelUi((s) => s.clearLaunch);
  const seq = info?.seq;
  useEffect(() => {
    if (seq === undefined) return;
    const id = setTimeout(clear, FEEL.launchCardMs);
    return () => clearTimeout(id);
  }, [seq, clear]);
  if (!info) return null;
  return (
    <div className="launch-card" role="status" key={info.seq} data-testid="launch-card">
      <span className="launch-icon">
        <i className="launch-ring" aria-hidden="true" />
        <CategoryIcon categoryId={info.categoryId} size={28} />
      </span>
      <span className="launch-text">
        <strong>{info.title}</strong>
        <span className="muted">{info.sub}</span>
      </span>
    </div>
  );
}
