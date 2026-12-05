# Silicon Ascent — tech company tycoon game

A browser-based, single-player business tycoon game about growing a tech company from a garage in 1978 to a global giant (or a smoking crater). The selling points are **hard strategy**, a **deep tech tree**, and **long-term progression**. Read `docs/GAME_DESIGN.md` before doing anything; it is the source of truth for what the game is.

## Stack
- TypeScript (strict), Vite, React for the UI, Vitest for tests, Zustand for UI state.
- The game (sim + UI) stays backend-free: saves go in localStorage (with export/import as JSON) and it works fully offline. The only backend is `server/` (Cloudflare Worker + D1), which just verifies submitted runs by replaying them and stores leaderboard scores; see `docs/specs/leaderboard.md` and `server/README.md`.

## Architecture (hard rules)
- `src/sim/` — the simulation core. **Pure TypeScript, no React, no DOM, no Math.random, no Date.now.** All randomness through the seeded RNG in `src/sim/rng.ts`. Given the same seed and the same player actions, the game must produce identical results. Every system is a function `(state, ctx) => state` run once per tick (1 tick = 1 week).
- `src/data/` — game content as typed TS data files (tech tree, products, components, events, competitors, founders). No logic here. Validated by `npm run validate:data`.
- `src/ui/` — React components. Reads sim state, dispatches player actions. Never mutates sim state directly.
- `tools/balance/` — headless bot players and the balance harness (`npm run balance`).
- `docs/specs/` — one short spec per system, written before the system is built.

## Commands
- `npm run dev` — dev server
- `npm test` — all unit tests (must pass before any commit)
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint`
- `npm run validate:data` — tech tree / content integrity checks
- `npm run balance -- --runs 200 --difficulty hard` — simulated playthroughs, writes `reports/balance-latest.md`

## Working rules
- Work on the branch `release/v1` (feature branches or worktrees per milestone merge into it). Never push to `main`. The current plan is `docs/RELEASE_PLAN.md`.
- Commit after each completed task with a clear message. Small commits.
- Track progress in `docs/ROADMAP.md` (tick checkboxes only when the acceptance check has actually been run and passed) and append a dated line to `docs/PROGRESS.md` after each milestone task.
- If you are resuming, read `docs/PROGRESS.md` and `docs/ROADMAP.md` first and continue from the first unchecked item.
- Numbers (costs, rates, curves) live in `src/data/balance.ts`, never hard-coded inside systems, so the balance tester can tune them.
- Don't add dependencies beyond the stack without a one-line justification in `docs/PROGRESS.md`.
- When blocked, write the blocker into `docs/PROGRESS.md`, pick the next unblocked item, and keep going.
