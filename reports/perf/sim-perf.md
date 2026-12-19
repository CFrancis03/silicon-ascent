# Simulation performance (perf/sim, 2026-12-19)

Goal: faster ticks and a faster balance harness with bit-identical results. Base: `release/v1` at c7a6c5c.

## Results

The machine was shared with other agents the whole time (load average 9–45 on 4 cores), so wall-clock numbers
swing by ±15% between runs. CPU time (user + sys) is steadier and is the main figure below. Every row is the median of 3.

| Measure | Before (c7a6c5c) | After (perf/sim) | Change |
| --- | ---: | ---: | ---: |
| Harness, 20 runs Hard, `--workers 1`: CPU per game | 1,919 ms (461 s / 240 games) | 1,626 ms (390 s / 240 games) | **−15%** |
| Harness, same runs: wall ms/game as printed (contended machine) | 3,623 | 3,263 | −10% |
| `npm run bench`: full Hard game, bot + sim (5 games, CPU) | 2,213 ms | 1,792 ms | **−19%** |
| `npm run bench`: late-game tick, sim only (week 1,700, 382 staff, 48 products, 8 rivals; CPU) | 0.68–0.84 ms | 0.68–0.88 ms | no change (within noise) |

The three harness rounds (base and new run side by side each round, so they saw the same load):

| Round | Before: CPU s, wall ms/game | After: CPU s, wall ms/game |
| --- | --- | --- |
| 1 | 440.5, 3,973.8 | 372.3, 3,677.8 |
| 2 | 472.1, 3,622.9 | 390.3, 3,262.8 |
| 3 | 460.6, 3,259.0 | 398.1, 2,976.3 |

**Identical results.** Harness fingerprint `8e23300638259fea` in all six runs (before and after). The replay goldens
(`src/sim/replay/golden.json`) are unchanged and `npx vitest run src/sim/replay` passes. The bench's result hashes
(late-game end state `bf685f0211c0`, full-game records `5320313fffdc`) are the same before and after.

## Where the time went (profile of 5 full Hard games, bot + sim, before)

`node --cpu-prof` on an esbuild bundle of `tools/bench/sim.ts`:

- `step` 48% (rivals 13.5%, market 13%, staff 7%, history 2.6%, the rest small). These systems were already tuned
  by earlier perf passes (scratch buffers, hoisted constants, index loops); no single line stood out.
- `applyAction` 18%, because bots dry-run every action and the harness then applies it for real. Of that:
  - the replay recorder (`prepareRecord`) 8.4%: a `JSON.parse(JSON.stringify(action))` copy, `canonicalJson` twice
    to check the encoder round trip, and linear roster scans for employee references and salary predictions;
  - `createRng` 3.4%: nine closures built per call;
  - `setSalary` / `assign`: a `find` and a `map` over the whole roster per action (O(staff) per salary review, and
    the bots issue tens of thousands of them per run).
- Bot-side selector work in the sim: `designOptionsFor` built the whole market view (every live product) only to read
  the segment views (3.5% of the run), and scanned every component per slot with `Array.includes` on the unlock list.
- GC 8%.

The late-game tick alone (no bot) splits roughly staff 28%, market 26%, rivals 22%, history 8%, finance 4%, victory
4%. The per-employee and per-product work there is already near the floating-point floor, so this pass left it alone
rather than reorder arithmetic.

## Changes

1. `createRng` returns a class instance (`Sfc32`) instead of an object of nine closures. Same sfc32 steps; a
   known-answer test pins draws and end states from the old generator. (One test that spread an `Rng` now wraps it
   with `Object.create`.)
2. Roster lookup by id in O(1) (`src/sim/staffIndex.ts`): a small identity-keyed ring of id → index maps. It returns
   exactly `findIndex`'s answer and reindexes if a roster changed length or an entry moved. `setSalary` and `assign`
   copy the roster with `slice` and hand the index on to the copy, and the repeat-id scan is skipped once the index has
   seen that ids are unique. The replay codec's employee references and salary predictions use it too.
3. Replay recorder: `jsonCopy` and `canonicalEqual` (`src/sim/replay/rules.ts`) replace `JSON.parse(JSON.stringify(x))`
   and `canonicalJson(a) === canonicalJson(b)` for plain data. For anything else (class instances, toJSON, holes,
   non-finite numbers, deep values) they fall back to the JSON path, so the result or the thrown error is always
   the JSON one. Tests compare both against JSON over edge cases.
4. Design options: build only the segment views, not the full market view. Per-slot component lists are memoized per
   game data, the unlocked-component set per unlock list, and the segment views per (world, market segments, data,
   balance).
5. Market history: `firstDelta` reads digits with `charCodeAt` from a table and returns through module scratch
   variables, with no Map lookup per character and no object per call. For malformed input the arithmetic is the
   same as before.
6. `npm run bench` (`tools/bench/sim.ts`): late-game tick and full-game timings, CPU time, one warm-up pass then the
   median of 3, plus result hashes.

Floating-point order: no arithmetic was reordered. The RNG class runs the same operations in the same order, and the
other changes replace lookups, copies and comparisons, not computation.

## Tried and dropped

- A larger young generation (`--max-semi-space-size=32/64`) for the harness: no gain that stood out from the noise
  on this machine, and it is a harness flag, not a sim change.
- Caching `buildMarketView` per state for the read-only selectors (`productDetail`, previews): small gain (≈ 1%), and
  making sure no selector mutates a shared view was not worth the risk.
- Incremental rival research folds (`deriveResearchCache` on each completion): folding new nodes in a different order
  could change products of multipliers in the last bit.

## Reproduce

```
npm run bench                                   # late-game tick + 5 full Hard games (CPU, median of 3)
npm run balance -- --runs 20 --difficulty hard --seed 1 --workers 1   # prints the fingerprint and ms/game
```

The figures above come from an esbuild bundle of the same script (`npx esbuild tools/bench/sim.ts --bundle
--platform=node --format=esm`), built from both commits so before and after ran identical bench code.
