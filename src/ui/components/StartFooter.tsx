import { useEffect, useRef, useState } from 'react';
import { GAME_VERSION } from '../../sim/version';
import { useSeasonStore } from '../leaderboard/seasonStore';
import { useHelpUi } from '../tutorial/helpUi';
import { useGameStore } from '../store';
import { SupportLink } from './SupportLink';
import { FeedbackLink } from './FeedbackLink';

const CREDITS: readonly { name: string; role: string; licence: string }[] = [
  { name: 'React and React DOM', role: 'UI library', licence: 'MIT licence' },
  { name: 'Scheduler', role: 'Bundled with React DOM', licence: 'MIT licence' },
  { name: 'Vite', role: 'Build tool and dev server', licence: 'MIT licence' },
  { name: 'Zustand', role: 'UI state', licence: 'MIT licence' },
];

function CreditsDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal panel credits-dialog" role="dialog" aria-modal="true" aria-label="Credits" onClick={(e) => e.stopPropagation()}>
        <h2>Credits</h2>
        <p>Silicon Ascent is a single-player tech company tycoon, free to play and fully offline.</p>
        <h3 className="panel-title">Open-source software</h3>
        <ul>
          {CREDITS.map((c) => (
            <li key={c.name}>
              <strong>{c.name}</strong>, {c.role} ({c.licence})
            </li>
          ))}
        </ul>
        <p className="hint">
          Full licence texts: <a href="./THIRD_PARTY_LICENSES.txt" target="_blank" rel="noopener noreferrer">THIRD_PARTY_LICENSES.txt</a>
        </p>
        <p className="hint">Built with Claude Code.</p>
        <div className="action-row">
          <button type="button" ref={ref} className="primary" onClick={onClose}>Close (Esc)</button>
        </div>
      </div>
    </div>
  );
}

/** Start-screen footer: version, leaderboard season, credits, privacy note and the optional support link. */
export function StartFooter() {
  const [credits, setCredits] = useState(false);
  const season = useSeasonStore((st) => st.current);
  const setHelp = useGameStore((s) => s.setHelp);
  const setTab = useHelpUi((s) => s.setTab);
  return (
    <footer className="start-footer">
      <span className="muted" data-testid="game-version">
        Version {GAME_VERSION}
        {season !== null && <> · Leaderboard season {season}</>}
      </span>
      <button type="button" className="link" onClick={() => setCredits(true)}>Credits</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setTab('privacy');
          setHelp(true);
        }}
      >
        Privacy
      </button>
      <SupportLink />
      <FeedbackLink withSummary={false} />
      {credits && <CreditsDialog onClose={() => setCredits(false)} />}
    </footer>
  );
}
