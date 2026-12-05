import { useThemeStore } from '../theme';
import { Tooltip } from './Tooltip';

/** Dark / light switch. Saved in localStorage; the first visit follows the OS preference. */
export function ModeToggle() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const next = mode === 'dark' ? 'light' : 'dark';
  return (
    <Tooltip content={`Switch to ${next} mode`} variant="control">
      <button
        type="button"
        className="icon-btn mode-toggle"
        role="switch"
        aria-checked={mode === 'dark'}
        aria-label="Dark mode"
        onClick={() => setMode(next)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {mode === 'dark' ? (
            <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" />
          ) : (
            <>
              <circle cx="8" cy="8" r="2.8" />
              <path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
            </>
          )}
        </svg>
      </button>
    </Tooltip>
  );
}
