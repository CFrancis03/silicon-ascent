import { THEME_LABELS, useThemeStore } from '../theme';

/** Preview any era's look (dev/settings toggle). "Auto" follows the game's era. */
export function ThemePicker() {
  const override = useThemeStore((s) => s.override);
  const setOverride = useThemeStore((s) => s.setOverride);
  return (
    <label className="theme-picker">
      <span className="muted">Theme</span>
      <select
        value={override === null ? 'auto' : String(override)}
        onChange={(e) => setOverride(e.target.value === 'auto' ? null : Number(e.target.value))}
        aria-label="Visual theme"
      >
        <option value="auto" title="Follows the game's era">Auto</option>
        {THEME_LABELS.map((l, i) => (
          <option key={l} value={String(i + 1)} title={l}>{`Era ${String(i + 1)}: ${l.replace(/ \(.*\)$/, '')}`}</option>
        ))}
      </select>
    </label>
  );
}
