// Web Audio engine (M33 section 3): oscillators only, one lazy context, silent until the first user gesture.
import { FEEL } from './config';
import { CUES, pickCue, voiceFor } from './cues';
import type { CueId, Voice } from './cues';

export interface SoundSettings {
  on: boolean;
  volume: number;
  clicks: boolean;
}

export interface AudioDeps {
  create: () => AudioContext;
  nowMs: () => number;
  hidden: () => boolean;
}

const defaultDeps = (): AudioDeps => ({
  create: () => {
    const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error('no audio');
    return new Ctor();
  },
  nowMs: () => performance.now(),
  hidden: () => typeof document !== 'undefined' && document.hidden,
});

export const clampVolume = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : FEEL.defaultVolume);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private unlocked = false;
  private settings: SoundSettings = { on: false, volume: FEEL.defaultVolume, clicks: false };
  private readonly last = new Map<CueId, number>();

  constructor(private readonly deps: AudioDeps = defaultDeps()) {}

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  configure(s: SoundSettings): void {
    this.settings = { ...s, volume: clampVolume(s.volume) };
    if (this.master && this.ctx) this.master.gain.value = this.settings.volume * FEEL.masterHeadroom;
  }

  /** Called on the first pointerdown or keydown: creates (or resumes) the context. Never throws. */
  unlock(): void {
    this.unlocked = true;
    this.ensure();
  }

  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return this.ctx;
    }
    try {
      const ctx = this.deps.create();
      const master = ctx.createGain();
      master.gain.value = this.settings.volume * FEEL.masterHeadroom;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      return ctx;
    } catch {
      this.unlocked = false;
      return null;
    }
  }

  /** Plays a cue now. Returns whether anything was scheduled. */
  play(id: CueId, era: number, variant?: string): boolean {
    const s = this.settings;
    if (!this.unlocked || !s.on || s.volume <= 0 || (id === 'click' && !s.clicks) || this.deps.hidden()) return false;
    const cue = CUES[id];
    const now = this.deps.nowMs();
    const prev = this.last.get(id);
    if (cue.cooldownMs > 0 && prev !== undefined && now - prev < cue.cooldownMs) return false;
    const ctx = this.ensure();
    if (!ctx || !this.master) return false;
    this.last.set(id, now);
    const t0 = ctx.currentTime;
    const base = voiceFor(era);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cue.sweep ? cue.sweep[0] : (cue.fixed?.lowpass ?? base.lowpass);
    filter.connect(this.master);
    const notes = cue.notes(era, variant);
    const end = Math.max(...notes.map((n) => n.t + n.dur)) + cue.env.r / 1000;
    if (cue.sweep) filter.frequency.linearRampToValueAtTime(cue.sweep[1], t0 + end);
    const stops: OscillatorNode[] = [];
    const gains: GainNode[] = [];
    const perNote = cue.peak / Math.sqrt(Math.max(1, notes.filter((n) => n.t === (notes[0]?.t ?? 0)).length));
    for (const n of notes) {
      const v: Voice = { ...base, ...cue.fixed, ...n.voice };
      const g = ctx.createGain();
      gains.push(g);
      const { a, d, s: sus, r } = cue.env;
      const rel = (v.pluck ? Math.min(r, 90) : r) / 1000;
      const start = t0 + n.t;
      const peak = n.f < 100 ? perNote * 1.4 : perNote;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(peak, start + a / 1000);
      g.gain.linearRampToValueAtTime(peak * sus, start + (a + d) / 1000);
      g.gain.setValueAtTime(peak * sus, start + Math.max(n.dur, (a + d) / 1000));
      g.gain.linearRampToValueAtTime(0, start + Math.max(n.dur, (a + d) / 1000) + rel);
      g.connect(filter);
      const stopAt = start + Math.max(n.dur, (a + d) / 1000) + rel + 0.02;
      const oscs = v.pairCents !== 0 ? [0, v.pairCents] : [0];
      for (const cents of oscs) {
        const o = ctx.createOscillator();
        o.type = v.type;
        o.frequency.value = n.f;
        if (cents !== 0) o.detune.value = cents;
        if (v.fmIndex > 0) {
          const mod = ctx.createOscillator();
          const depth = ctx.createGain();
          mod.frequency.value = n.f * v.fmRatio;
          depth.gain.value = n.f * v.fmRatio * v.fmIndex;
          mod.connect(depth);
          depth.connect(o.frequency);
          mod.start(start);
          mod.stop(stopAt);
          stops.push(mod);
          gains.push(depth);
        }
        o.connect(g);
        o.start(start);
        o.stop(stopAt);
        stops.push(o);
      }
    }
    const lastOsc = stops[stops.length - 1];
    if (lastOsc) {
      lastOsc.onended = () => {
        for (const n of [...stops, ...gains, filter]) n.disconnect();
      };
    }
    return true;
  }

  /** Plays the highest-priority cue of a tick's batch. */
  playBest(batch: readonly { id: CueId; variant?: string }[], era: number): CueId | null {
    const hit = pickCue(batch);
    if (!hit) return null;
    this.play(hit.id, era, hit.variant);
    return hit.id;
  }

  /** Test helper. */
  get contextForTest(): AudioContext | null {
    return this.ctx;
  }
}

/** The app-wide engine. */
export const audio = new AudioEngine();

/** Arms the first-gesture unlock (capture listeners that remove themselves). */
export function armAudioUnlock(engine: AudioEngine = audio, target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): () => void {
  const go = (): void => {
    engine.unlock();
    // Keep listening if the context could not be created (unlock() resets the flag), so a later gesture retries.
    if (engine.isUnlocked) off();
  };
  const off = (): void => {
    target.removeEventListener('pointerdown', go, true);
    target.removeEventListener('keydown', go, true);
  };
  target.addEventListener('pointerdown', go, true);
  target.addEventListener('keydown', go, true);
  return off;
}
