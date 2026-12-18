// M33 feel: UI-only knobs (not balance values; nothing here reaches the sim or the rules hash).
export const FEEL = {
  countUpMs: 450,
  countUpMinChange: 0.05,
  launchCardMs: 2400,
  eraFadeMs: 200,
  eraDrawMs: 900,
  scoreCountMs: 1200,
  masterHeadroom: 0.5,
  defaultVolume: 0.6,
  /** Game weeks before the same money cue (per alert id) may sound again. */
  moneyCueWeeks: 26,
} as const;
