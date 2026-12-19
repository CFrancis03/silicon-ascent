# M33: Feel (sound, motion, era art, end screens, share card)

Source: `docs/ROADMAP.md` "Plan after M30", M33. Review complaint: "visuals and sound minimal". UI only: no change
to `src/sim/`, `gameData` or the rules hash. No new dependency: Web Audio, inline SVG and canvas only. No green or
teal anywhere (`noGreen.test.ts` scans TS and CSS too, so art and canvas code use CSS variables, not colour literals).

## 1. Purpose
Pillars 3 and 4: the living market should be felt as well as read. A launch, a finished tech, a new era and the
end of a run each get a short, distinct moment, so the player notices what changed without reading a log line.

## 2. State (UI prefs only)
```ts
// added to src/ui/prefs.ts PrefsPersisted
sound: { on: boolean | null; volume: number; clicks: boolean }   // null = default; volume 0..1
shareNames: boolean                                              // shared with M34, default false
```
Default `sound.on`: off when `prefers-reduced-motion: reduce` (roadmap rule), otherwise on; either way nothing plays
before the first user gesture. `volume` 0.6, `clicks` false.

## 3. Sound: `src/ui/feel/audio.ts` + cue table `src/ui/feel/cues.ts`
- One lazily made `AudioContext`, created or resumed on the first `pointerdown` / `keydown` (capture listener,
  removed after). Before that, cues are dropped, not queued. Skipped while `document.hidden`.
- Graph: voices → envelope Gain → BiquadFilter (lowpass) → master Gain (`volume × 0.5`) → DynamicsCompressor →
  destination. Oscillators only (no samples, no AudioWorklet); each cue disconnects its nodes when done.
- Detection: `useFeelCues()` in `App` diffs the previous and current state on a tick advanced by playing
  (tick delta 1, the rule `App.tsx` uses for the era toast), never on load.
- Era voice (timbre and key rise with the eras): 1 square, LP 2.2 kHz, root C; 2 sawtooth, LP 1.8 kHz, D;
  3 two saws ±8 cents, LP 3 kHz, E; 4 triangle with a fast decay (marimba), LP 5 kHz, F; 5 two sines ±6 cents (pad),
  LP 4 kHz, G; 6 sine with FM (ratio 2, index 1.5), LP 6 kHz, A.

| Cue | Trigger | Notes (from the era root) | Envelope A/D/S/R ms | Length | Peak gain | Cooldown |
|---|---|---|---|---|---|---|
| launch | a player product turns live (new or version) | 1-3-5-8 arpeggio, 70 ms steps | 5/60/0.3/120 | 0.5 s | 0.18 | 1.5 s |
| research | `research.purchasedCount` rises | 5 then 9 (a fifth up), sine | 5/80/0.2/220 | 0.35 s | 0.14 | 1.5 s |
| era | `world.era` rises | root triad pad, filter sweep 400→3000 Hz, plus 60 Hz sine thump 150 ms | 400/0/1/800 | 1.6 s | 0.20 | none |
| money | `runway` or `bankrupt` id newly in `dashboardAlerts` | minor second down (A4→G#4) twice, square; `bankrupt` adds the lower octave | 2/40/0.5/60 | 0.5 s | 0.16 | per id, 26 game weeks |
| win | outcome victory | arpeggio 1-3-5-8, then the held 1-5-8 chord | 10/200/0.6/900 | 2.2 s | 0.22 | none |
| loss | outcome defeat | minor triad down (5-3-1 of the minor), triangle, LP closing 1.2 kHz→300 Hz | 30/300/0.4/1000 | 1.8 s | 0.18 | none |
| click | primary buttons only (Confirm, Hire, Launch); off unless `clicks` | triangle 1.2 kHz | 1/20/0/10 | 25 ms | 0.05 | 40 ms |

Several cues in one tick: the highest in the order era > win/loss > money > launch > research plays; the rest drop.
Settings (Help → settings, next to M32's view switch): Sound on/off, Volume slider (0–100%), Interface clicks.
TopBar: a speaker button toggles `sound.on` (aria-pressed, label "Sound").

## 4. Motion (`src/ui/feel/motion.css`, every keyframe inside `@media (prefers-reduced-motion: no-preference)`)
- **Count-ups:** `<CountUp value format>` used by `StatCard` (new numeric `n` prop) and the TopBar cash. Animates
  only when |Δ| ≥ 5% of the old value or the change came from a player action; 450 ms ease-out-cubic on rAF, text
  node only. At 2× and 4× speed, tick-driven changes snap.
- **Launch moment:** a non-blocking card at top centre for 2.4 s: the product's category icon (12 hand-made SVG
  icons, one per `categories.ts` entry, 24×24, `currentColor`), name, "Launched" or "v3 launched". The icon scales
  0.8→1 inside an accent ring that expands and fades (transform and opacity only). Two launches in a tick: one card,
  "2 products launched". Does not pause the clock.
- **Era-change card:** full screen, replaces today's era toast. Pauses the clock (a major event per the design doc);
  Continue (Enter, Space, Esc, click) restores the previous speed and shows any event modal queued that tick. Shows
  "Era N of 6", the era name from `eras.ts` and the current year, the era illustration, and at most 3 lines of ≤ 12 words: the
  new product categories, the cost ramp (`eraCostOutlook`), and categories that end this era. Motion: backdrop fade
  200 ms, art strokes draw in (`stroke-dashoffset`, 900 ms), text rises 8 px and fades in 300 ms; the accent shifts to
  the new era at the same moment.
- **Era art:** `src/ui/feel/eraArt.tsx`, one inline SVG per era, viewBox 640×360, ≤ 60 paths and ≤ 6 KB each, drawn
  in `var(--text)`, `var(--muted)`, `var(--panel-2)` and `var(--accent)` (a `palette` prop overrides them with resolved
  colours for the share card). Status lights are accent or amber, never green.
  1. Garage (1978): an open garage door at dusk, a workbench with a beige kit computer glowing amber, a soldering
     iron and a bare bulb on a cord.
  2. Desktop (1985): a desk with a beige PC and CRT showing a blinking cursor, fanned floppy disks and a mouse, blind
     stripes across the wall.
  3. Network (1995): a tower PC and a modem with blinking lights, a browser window with a spinning globe, cables
     arcing out to a dotted world map.
  4. Mobile (2005): a hand holding a smartphone with a grid of app tiles, notification bubbles floating up, a night
     skyline behind.
  5. Cloud (2015): rows of server racks under a large stylised cloud, data lines flowing up into it.
  6. Intelligence (2025): a lattice of network nodes forming a head in profile over a datacenter at dawn, a robot arm
     in front.
- **Win and loss screens:** a hero band at the top of `ScoreScreen`, above M31's post-mortem. Win: path title,
  company, years, the final era's art at 30% opacity behind slow accent rays (8 s rotation), score counting up
  1.2 s. Loss: the same art in grayscale with a smoke plume (3 circles rising and fading, 4 s loop), reason line, score.
- **Reduced motion:** `useReducedMotion()` reads the media query (live), and `.app` gets `data-motion="reduced"`.
  Then: count-ups snap; launch and era cards appear and leave without movement; art is static; no rays or smoke;
  sound defaults off.

## 5. Share card (`src/ui/feel/shareCard.ts`)
"Save image" on the score screen renders a 1200×630 canvas and downloads `silicon-ascent-<seed>.png`
(`canvas.toBlob`, object URL, `<a download>`); "Copy image" also appears when `ClipboardItem` exists. A preview shows
first. Fields: "Silicon Ascent" and version; outcome ("Victory: Market Cap" / "Defeat: bankruptcy"); company name,
with a "Show company name" checkbox (default on here, since the player sees the preview; see open question); years
played ("1978–2031, 53 years", from `meta.startTick`); path, or best path % on a loss; total score and difficulty;
peak valuation; techs researched; final era name; the final era art (SVG serialised to a Blob, drawn with
`drawImage`); seed and short rules hash ("Play seed 123456"). Colours come from `getComputedStyle(.app)` (era and
mode), fonts from the app stack. No names other than the company, no profile or leaderboard data.

## 6. Knobs (`src/ui/feel/config.ts`, UI config; not in balance.ts)
`countUpMs 450`, `countUpMinChange 0.05`, `launchCardMs 2400`, `eraFadeMs 200`, `eraDrawMs 900`, `scoreCountMs 1200`,
`masterHeadroom 0.5`, `defaultVolume 0.6`, `moneyCueWeeks 26`, plus the cue table in `cues.ts`.

## 7. Performance budget
The frame-time smoke test (`npm run test:smoke:strict`: People 400-staff scroll median < 17.5 ms, p95 < 25 ms, and
`peoplePerf.spec.ts`) still passes. Animations use only transform and opacity; at most one count-up rAF loop at a
time; no animation runs while `document.hidden`. New `[perf]` e2e under PERF_STRICT: frames while the era card
animates, median < 17.5 ms. Added gzip bundle ≤ 35 KB (art, icons, audio, card), recorded in `docs/PROGRESS.md`.

## 8. Acceptance
Every animation respects `prefers-reduced-motion`; frame-time smoke test passes; sound plays nothing before the
first gesture; no-green guard, unit, typecheck, lint, e2e pass; rules hash and goldens unchanged.

## 9. Tests
1. audio (fake `AudioContext` factory): no context before a gesture; one after; muted → no nodes; volume scales the
   master gain; cooldowns drop repeats; one cue per tick by priority.
2. cue table: frequencies 40–8000 Hz, length ≤ 2.5 s, peak gain ≤ 0.3, every era has a voice.
3. `useFeelCues`: launch, research, era, money, win, loss fire on a played tick and not on loading a save.
4. prefs: `sound.on` null + reduced motion → off; explicit on stays on; volume clamps to 0..1.
5. CountUp: animates on a 10% jump, snaps on a 1% change and under reduced motion (fake timers + rAF).
6. Era card: shows on a played era change, pauses, Continue restores speed, then the queued event modal appears.
7. Era art: six components render; each ≤ 6 KB serialised; `noGreen` scan passes on `src/ui/feel/`.
8. Share card: field list from a fixture (win and loss); company name absent when unticked; file name uses the seed.
9. motion.css: every `animation` sits inside a `no-preference` block (source scan); e2e with
   `emulateMedia({ reducedMotion: 'reduce' })` finds no running animations on the era card.
10. `[perf]` era-card frame test under PERF_STRICT.
