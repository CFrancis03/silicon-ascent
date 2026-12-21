// Theme selection: follows the game's era unless the player previews another one. Stored apart from game saves.
import { create } from 'zustand';
import { eraClass } from './era';
import { readJson, writeJson } from './localSettings';

export const THEME_LABELS = [
  'Garage (amber)',
  'Desktop (terracotta)',
  'Network (fuchsia)',
  'Mobile (pink)',
  'Cloud (indigo)',
  'Intelligence (violet)',
] as const;

const KEY = 'silicon-ascent.theme';

function load(): number | null {
  const v = readJson<{ override?: unknown }>(KEY, {}).override;
  return typeof v === 'number' && v >= 1 && v <= THEME_LABELS.length ? Math.floor(v) : null;
}

export type ColorMode = 'dark' | 'light';
const MODE_KEY = 'silicon-ascent.mode';

function loadMode(): ColorMode {
  const v = readJson<{ mode?: unknown }>(MODE_KEY, {}).mode;
  if (v === 'dark' || v === 'light') return v;
  try {
    if (typeof globalThis.matchMedia === 'function') return globalThis.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    // fall through to the default
  }
  return 'dark';
}

interface ThemeStore {
  /** Dark or light; defaults to the OS preference until the player picks. */
  mode: ColorMode;
  setMode: (mode: ColorMode) => void;
  /** null = follow the era; 1..6 = preview that era's theme. */
  override: number | null;
  setOverride: (era: number | null) => void;
}

export const useThemeStore = create<ThemeStore>((set) => ({
  override: load(),
  mode: loadMode(),
  setMode: (mode) => {
    writeJson(MODE_KEY, { mode });
    set({ mode });
  },
  setOverride: (override) => {
    writeJson(KEY, { override });
    set({ override });
  },
}));

/** The CSS class for the active theme: the preview if set, else the era's own. */
export function themeClass(era: number, override: number | null, mode: ColorMode = 'dark'): string {
  return `${eraClass(override ?? era)} mode-${mode}`;
}
