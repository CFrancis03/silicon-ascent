// Sound cue table (M33 section 3). Pure data and note maths; the engine in audio.ts plays it.

export type CueId = 'launch' | 'research' | 'era' | 'money' | 'win' | 'loss' | 'click';

/** Highest first: when several cues land in one tick only the first of this order plays. */
export const CUE_PRIORITY: readonly CueId[] = ['era', 'win', 'loss', 'money', 'launch', 'research'];

export interface Voice {
  type: OscillatorType;
  /** Second oscillator detune in cents (a detuned pair), 0 for a single oscillator. */
  pairCents: number;
  /** FM modulator: frequency ratio and index (0 = none). */
  fmRatio: number;
  fmIndex: number;
  lowpass: number;
  /** Faster decay (marimba-like). */
  pluck: boolean;
}

/** Era voices: timbre and key rise with the eras (C D E F G A). */
export const ERA_VOICES: readonly Voice[] = [
  { type: 'square', pairCents: 0, fmRatio: 0, fmIndex: 0, lowpass: 2200, pluck: false },
  { type: 'sawtooth', pairCents: 0, fmRatio: 0, fmIndex: 0, lowpass: 1800, pluck: false },
  { type: 'sawtooth', pairCents: 8, fmRatio: 0, fmIndex: 0, lowpass: 3000, pluck: false },
  { type: 'triangle', pairCents: 0, fmRatio: 0, fmIndex: 0, lowpass: 5000, pluck: true },
  { type: 'sine', pairCents: 6, fmRatio: 0, fmIndex: 0, lowpass: 4000, pluck: false },
  { type: 'sine', pairCents: 0, fmRatio: 2, fmIndex: 1.5, lowpass: 6000, pluck: false },
];
/** Era roots in Hz: C4 D4 E4 F4 G4 A4. */
export const ERA_ROOTS: readonly number[] = [261.63, 293.66, 329.63, 349.23, 392, 440];

export const voiceFor = (era: number): Voice => ERA_VOICES[Math.min(5, Math.max(0, Math.floor(era) - 1))] ?? (ERA_VOICES[0] as Voice);
export const rootFor = (era: number): number => ERA_ROOTS[Math.min(5, Math.max(0, Math.floor(era) - 1))] ?? 261.63;
export const semis = (root: number, n: number): number => root * 2 ** (n / 12);

export interface Env {
  /** Attack and decay in ms, sustain as a fraction of the peak, release in ms. */
  a: number;
  d: number;
  s: number;
  r: number;
}
export interface Note {
  /** Start offset and held duration in seconds. */
  t: number;
  dur: number;
  f: number;
  /** Overrides the era voice. */
  voice?: Partial<Voice>;
}
export interface Cue {
  env: Env;
  peak: number;
  /** Real-time cooldown between plays in ms (0 = none). */
  cooldownMs: number;
  /** Lowpass sweep [from, to] Hz over the cue, if any. */
  sweep?: readonly [number, number];
  /** Ignores the era voice and plays these oscillator types. */
  fixed?: Partial<Voice>;
  notes: (era: number, variant?: string) => Note[];
}

const STEP = 0.07;
export const CUES: Record<CueId, Cue> = {
  launch: {
    env: { a: 5, d: 60, s: 0.3, r: 120 },
    peak: 0.18,
    cooldownMs: 1500,
    notes: (era) => [0, 4, 7, 12].map((n, i) => ({ t: i * STEP, dur: 0.12, f: semis(rootFor(era), n) })),
  },
  research: {
    env: { a: 5, d: 80, s: 0.2, r: 220 },
    peak: 0.14,
    cooldownMs: 1500,
    fixed: { type: 'sine', pairCents: 0, fmRatio: 0, fmIndex: 0, lowpass: 5000, pluck: false },
    notes: (era) => [
      { t: 0, dur: 0.08, f: semis(rootFor(era), 7) },
      { t: 0.12, dur: 0.08, f: semis(rootFor(era), 14) },
    ],
  },
  era: {
    env: { a: 400, d: 0, s: 1, r: 800 },
    peak: 0.2,
    cooldownMs: 0,
    sweep: [400, 3000],
    notes: (era) => [
      ...[0, 4, 7].map((n) => ({ t: 0, dur: 0.6, f: semis(rootFor(era), n) })),
      { t: 0, dur: 0.15, f: 60, voice: { type: 'sine', pairCents: 0, fmRatio: 0, fmIndex: 0, pluck: false } },
    ],
  },
  money: {
    env: { a: 2, d: 40, s: 0.5, r: 60 },
    peak: 0.16,
    cooldownMs: 0,
    fixed: { type: 'square', pairCents: 0, fmRatio: 0, fmIndex: 0, lowpass: 2500, pluck: false },
    notes: (_era, variant) => {
      const hi = [440, 415.3, 440, 415.3];
      const base = hi.map((f, i) => ({ t: i * 0.11, dur: 0.1, f }));
      return variant === 'bankrupt' ? [...base, ...hi.map((f, i) => ({ t: i * 0.11, dur: 0.1, f: f / 2 }))] : base;
    },
  },
  win: {
    env: { a: 10, d: 200, s: 0.6, r: 900 },
    peak: 0.22,
    cooldownMs: 0,
    notes: (era) => {
      const r = rootFor(era);
      return [
        ...[0, 4, 7, 12].map((n, i) => ({ t: i * 0.14, dur: 0.14, f: semis(r, n) })),
        ...[0, 7, 12].map((n) => ({ t: 0.6, dur: 0.7, f: semis(r, n) })),
      ];
    },
  },
  loss: {
    env: { a: 30, d: 300, s: 0.4, r: 1000 },
    peak: 0.18,
    cooldownMs: 0,
    sweep: [1200, 300],
    fixed: { type: 'triangle', pairCents: 0, fmRatio: 0, fmIndex: 0, pluck: false },
    notes: (era) => [7, 3, 0].map((n, i) => ({ t: i * 0.3, dur: 0.3, f: semis(rootFor(era) / 2, n) })),
  },
  click: {
    env: { a: 1, d: 20, s: 0, r: 10 },
    peak: 0.05,
    cooldownMs: 40,
    fixed: { type: 'triangle', pairCents: 0, fmRatio: 0, fmIndex: 0, lowpass: 8000, pluck: false },
    notes: () => [{ t: 0, dur: 0.01, f: 1200 }],
  },
};

/** Total length of a cue in seconds (last note end plus release). */
export function cueLength(id: CueId, era = 1, variant?: string): number {
  const c = CUES[id];
  return Math.max(...c.notes(era, variant).map((n) => n.t + n.dur)) + c.env.r / 1000;
}

/** The highest-priority cue of a list, or null. */
export function pickCue<T extends { id: CueId }>(cues: readonly T[]): T | null {
  for (const id of CUE_PRIORITY) {
    const hit = cues.find((c) => c.id === id);
    if (hit) return hit;
  }
  return cues.find((c) => c.id === 'click') ?? null;
}
