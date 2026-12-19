import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../sim';
import type { GameState, ProductState } from '../../sim';
import { AudioEngine, armAudioUnlock } from './audio';
import { CUES, CUE_PRIORITY, ERA_VOICES, cueLength, pickCue } from './cues';
import { detectCues, launchedProducts } from './useFeelCues';
import { soundIsOn } from '../prefs';

interface Param { value: number; setValueAtTime: () => void; linearRampToValueAtTime: () => void }
const param = (): Param => ({ value: 0, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined });

function fake() {
  const made = { osc: 0, gain: 0, created: 0, masterGain: 0 };
  const node = () => ({ connect: () => undefined, disconnect: () => undefined });
  const ctx = {
    state: 'running',
    currentTime: 0,
    destination: {},
    resume: () => Promise.resolve(),
    createGain: () => {
      made.gain += 1;
      const n = { ...node(), gain: param() };
      if (made.gain === 1) made.masterGain = 1;
      masters.push(n);
      return n;
    },
    createDynamicsCompressor: () => node(),
    createBiquadFilter: () => ({ ...node(), type: '', frequency: param() }),
    createOscillator: () => {
      made.osc += 1;
      return { ...node(), type: '', frequency: param(), detune: param(), start: () => undefined, stop: () => undefined, onended: null };
    },
  };
  const masters: { gain: Param }[] = [];
  let t = 0;
  const engine = new AudioEngine({
    create: () => {
      made.created += 1;
      return ctx as unknown as AudioContext;
    },
    nowMs: () => t,
    hidden: () => false,
  });
  return { engine, made, masters, advance: (ms: number) => (t += ms) };
}

describe('audio engine', () => {
  let f: ReturnType<typeof fake>;
  beforeEach(() => {
    f = fake();
    f.engine.configure({ on: true, volume: 0.6, clicks: false });
  });
  it('makes no context before a gesture, one after', () => {
    expect(f.engine.play('launch', 1)).toBe(false);
    expect(f.made.created).toBe(0);
    const target = new EventTarget() as unknown as Window;
    armAudioUnlock(f.engine, target);
    target.dispatchEvent(new Event('pointerdown'));
    expect(f.made.created).toBe(1);
    target.dispatchEvent(new Event('keydown'));
    expect(f.made.created).toBe(1);
    expect(f.engine.play('launch', 1)).toBe(true);
  });
  it('plays nothing when muted and scales the master gain by volume', () => {
    f.engine.unlock();
    f.engine.configure({ on: false, volume: 0.6, clicks: false });
    expect(f.engine.play('era', 2)).toBe(false);
    expect(f.made.osc).toBe(0);
    f.engine.configure({ on: true, volume: 1, clicks: false });
    expect(f.masters[0]?.gain.value).toBeCloseTo(0.5);
    f.engine.configure({ on: true, volume: 7, clicks: false });
    expect(f.masters[0]?.gain.value).toBeCloseTo(0.5);
  });
  it('drops repeats inside the cooldown and clicks unless enabled', () => {
    f.engine.unlock();
    expect(f.engine.play('launch', 3)).toBe(true);
    f.advance(500);
    expect(f.engine.play('launch', 3)).toBe(false);
    f.advance(1500);
    expect(f.engine.play('launch', 3)).toBe(true);
    expect(f.engine.play('click', 1)).toBe(false);
    f.engine.configure({ on: true, volume: 0.6, clicks: true });
    expect(f.engine.play('click', 1)).toBe(true);
  });
  it('plays one cue per tick by priority', () => {
    f.engine.unlock();
    expect(f.engine.playBest([{ id: 'research' }, { id: 'launch' }, { id: 'money' }], 2)).toBe('money');
    expect(f.engine.playBest([{ id: 'launch' }, { id: 'era' }, { id: 'win' }], 2)).toBe('era');
  });
});

describe('cue table', () => {
  it('stays inside the spec ranges', () => {
    expect(ERA_VOICES).toHaveLength(6);
    for (const id of Object.keys(CUES) as (keyof typeof CUES)[]) {
      for (let era = 1; era <= 6; era++) {
        for (const n of CUES[id].notes(era, 'bankrupt')) expect(n.f).toBeGreaterThanOrEqual(40);
        for (const n of CUES[id].notes(era, 'bankrupt')) expect(n.f).toBeLessThanOrEqual(8000);
        expect(cueLength(id, era, 'bankrupt')).toBeLessThanOrEqual(2.5);
      }
      expect(CUES[id].peak).toBeLessThanOrEqual(0.3);
    }
    expect(CUE_PRIORITY[0]).toBe('era');
    expect(pickCue([{ id: 'launch' }, { id: 'loss' }])?.id).toBe('loss');
  });
});

describe('prefs default', () => {
  it('is off under reduced motion unless explicitly on', () => {
    const s = { on: null, volume: 0.6, clicks: false };
    expect(soundIsOn(s, true)).toBe(false);
    expect(soundIsOn(s, false)).toBe(true);
    expect(soundIsOn({ ...s, on: true }, true)).toBe(true);
  });
});

describe('detectCues', () => {
  const base = (): GameState => createGame({ seed: 5, difficulty: 'normal' });
  it('fires on a played tick, not on a load', () => {
    const a = base();
    const m = new Map<string, number>();
    const b = { ...a, tick: a.tick + 1, world: { ...a.world, era: a.world.era + 1 }, research: { ...a.research, purchasedCount: a.research.purchasedCount + 1 } };
    expect(detectCues(a, b, m).map((c) => c.id).sort()).toEqual(['era', 'research']);
    expect(detectCues(a, { ...b, tick: a.tick + 400 }, m)).toEqual([]);
    expect(detectCues(b, { ...a, tick: a.tick }, m)).toEqual([]);
    const lost = { ...a, tick: a.tick + 1, outcome: { kind: 'defeat', reason: 'bankruptcy', tick: a.tick + 1 } } as GameState;
    expect(detectCues(a, lost, m).map((c) => c.id)).toContain('loss');
    const p = { id: 'p1', name: 'Zed', categoryId: 'pc', launchedTick: a.tick + 1, version: { major: 1, minor: 0 } } as ProductState;
    expect(launchedProducts(a, { ...a, tick: a.tick + 1, products: [p] })).toHaveLength(1);
    expect(launchedProducts(a, a)).toHaveLength(0);
  });
});
