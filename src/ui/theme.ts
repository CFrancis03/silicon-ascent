// Theme selection: follows the game's era unless the player previews another one. Stored apart from game saves.
import { create } from 'zustand';
import { eraClass } from './era';
import { readJson, writeJson } from './localSettings';

export const THEME_LABELS = [
  'Garage CRT (green)',
  'Beige PC',
  'Web gloss',
  'Flat mobile',
  'Clean cloud',
  'Neon AI',
] as const;

const KEY = 'silicon-ascent.theme';

function load(): number | null {
  const v = readJson<{ override?: unknown }>(KEY, {}).override;
  return typeof v === 'number' && v >= 1 && v <= THEME_LABELS.length ? Math.floor(v) : null;
}

interface ThemeStore {
  /** null = follow the era; 1..6 = preview that era's theme. */
  override: number | null;
  setOverride: (era: number | null) => void;
}

export const useThemeStore = create<ThemeStore>((set) => ({
  override: load(),
  setOverride: (override) => {
    writeJson(KEY, { override });
    set({ override });
  },
}));

/** The CSS class for the active theme: the preview if set, else the era's own. */
export function themeClass(era: number, override: number | null): string {
  return eraClass(override ?? era);
}
