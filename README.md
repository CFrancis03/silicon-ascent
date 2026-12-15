# Silicon Ascent

> **Heads up: this is a just-for-fun, vibe-coded hobby project.** Almost all of the code, content and balancing was written by AI agents (Claude Code) while I steered. It's not a commercial product, it's not polished like one, and nothing here is meant as serious game design or engineering advice. Expect rough edges, odd numbers and the occasional bit of AI slop. Play it, laugh at it, open an issue if something's broken.

A browser-based, single-player tycoon game: found a tech company in a garage in 1978 with $25k and grow it into a global giant, or a smoking crater, by 2045. Out-research, out-ship and out-maneuver rival companies across six eras of computing; losing is common, so a win has to be earned.

![Silicon Ascent: the Dashboard in the AI era, with cash, burn, research output, team and the four victory paths](docs/images/dashboard-dark.png)

**Play it in your browser: [cfrancis03.github.io/silicon-ascent](https://cfrancis03.github.io/silicon-ascent/)** (desktop, 1280×720 or larger; free, no account, saves stay in your browser).

The full design is in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md), the source of truth for what the game is.

## Key features

- **Hard strategy.** Research costs rise with every tech you own, so each run masters only a slice of the tree. Doctrines lock out their alternatives for the whole run.
- **A deep tech tree.** 300 nodes across 5 disciplines and 6 eras, shown as a top-down tree (see below).
- **A living market.** Products built from components you unlock, a logit market-share model over segments whose tastes drift by era, and 4 to 6 AI rivals that start price wars, poach staff, copy products and make acquisition offers.
- **Finance and events.** Funding rounds with dilution and board pressure, loans, IPO, stock price and M&A; events with choices, era changes and boom/bust cycles.
- **Four victory paths** (Moonshot, Market Cap, Dominance, Legacy) and four ways to lose (bankruptcy, being fired by the board, selling the company, or reaching 2045 without a win). Details: [docs/specs/victory.md](docs/specs/victory.md).
- **Long-term progression.** Every finished run pays Legacy Points into a profile with a Founder tree (meta bonuses hard-capped at 15%), scenario unlocks and achievements. Four difficulties, from Story to Brutal (ironman).
- **Verified online leaderboard (built, not live yet).** Opt-in Ranked runs (Normal or harder, garage start, no founder bonuses, ironman) are submitted as seed plus action log. A Cloudflare Worker with D1 replays the run with the same deterministic sim and stores the score only if it matches. Boards: all-time, weekly and daily, per difficulty and per season. See [docs/specs/leaderboard.md](docs/specs/leaderboard.md) and [server/README.md](server/README.md). The public build has no leaderboard server yet, so the Ranked option is hidden there.
- **Guided start.** A chaptered tutorial, contextual tips, Help → Learn, tooltips on derived numbers, keyboard shortcuts (`?` in game) and a dark/light theme with an accent colour per era.

## Screenshots

Real screens from bot-played saves, so every table is full of live data. Era accents change with the era you are in (here Mobile and AI), and every screen has a dark and a light mode.

| | |
|---|---|
| [![Tech Tree, Tree view, Mobile era, light mode](docs/images/tech-tree-light.png)](docs/images/tech-tree-light.png)<br>**Tech Tree** (Tree view, light): lanes by discipline, eras growing upward, research queue on the right. | [![Market screen, dark mode](docs/images/market-dark.png)](docs/images/market-dark.png)<br>**Market** (dark): segment sizes, your share and the leader, share history and what buyers want. |
| [![Products table, AI era, light mode](docs/images/products-light.png)](docs/images/products-light.png)<br>**Products** (light): stage, revenue, margin, share, quality and tech debt for every product. | [![Rivals screen, dark mode](docs/images/rivals-dark.png)](docs/images/rivals-dark.png)<br>**Rivals** (dark): archetype, cash, valuation, threat and the segments each rival holds. |
| [![New game screen, light mode](docs/images/start-light.png)](docs/images/start-light.png)<br>**New game** (light): difficulty, scenario start era and seed. | [![Dashboard in the AI era, dark mode](docs/images/dashboard-dark.png)](docs/images/dashboard-dark.png)<br>**Dashboard** (dark): the Victory paths panel shows how close each win is. |

To regenerate them: `npm run build`, then `CHROMIUM_PATH=<chromium binary> npx tsx tools/screenshots/capture.ts` (needs Playwright's Chromium and python3 with PIL; `CHROMIUM_PATH` is optional).

### Tech tree view (M15)

The tech tree is drawn top-down: the root sits at the bottom and eras grow upward, one column per discipline, with icon badges and curved prerequisite edges. Also included:

- a **List view** (the lane grid) via the Tree/List toggle or `L`
- **search** (`Enter` jumps to the next match) and path-to-target highlighting
- a **minimap** (`M`, off by default)
- **keyboard controls**: arrows move between nodes (Shift+arrows, or arrows on the bare viewport, pan), `+`/`-` zoom, `0` fits the whole tree, `Q` queues, `P` jumps to the first missing prerequisite, `F` focuses a branch

Spec: [docs/specs/tech-tree-v2.md](docs/specs/tech-tree-v2.md).

## Current content

Counted from `src/data`:

| Content | Count |
|---|---|
| Tech tree nodes | 300 (158 tech, 95 process, 42 doctrine, 5 moonshot) |
| Doctrine groups | 20 (42 mutually exclusive options) |
| Disciplines | 5 (Hardware, Software, Networking, Data/AI, Design) |
| Eras | 6 (Garage, Desktop, Network, Mobile, Cloud, Intelligence) |
| Components | 154 |
| Product categories | 27 |
| Market segments | 9 |
| Rival archetypes | 5 |
| Events | 70 |
| Victory paths | 4 |
| Scenarios | 7 |
| Achievements | 49 (3 hidden) |
| Founder tree | 18 nodes (8 traits, 8 passives, 2 slots) |

## Play locally

Prerequisites: Node.js `>=22.22.2` (per `package.json` engines) and npm.

```bash
npm ci
npm run dev        # open the URL Vite prints
```

Saves and your profile live in the browser's `localStorage` (export/import as JSON), and the game works fully offline.

## Commands

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Typecheck, then a production build into `dist/` |
| `npm run build:itch` | Build, then package `dist-itch.zip` for itch.io |
| `npm test` | All unit and component tests (Vitest) |
| `npm run test:perf` | Strict performance tests (`PERF_STRICT=1`) |
| `npm run typecheck` | `tsc --noEmit` for the app and for the sim-only config (no DOM or Node globals) |
| `npm run lint` | ESLint, including the determinism and layering rules for `src/sim` and `src/data` |
| `npm run validate:data` | Content integrity checks (tech tree, components, events, rivals, Founder tree, scenarios, achievements) |
| `npm run balance` | Headless bot playthroughs; writes `reports/balance-latest.md` |
| `npm run server:test` | Leaderboard server tests (`server/`) |
| `npm run test:e2e` | Playwright end-to-end tests |
| `npm run test:e2e:live` | Opt-in e2e against a real Worker under `wrangler dev` |
| `npm run test:smoke` | Build, then a smoke test against the production preview |
| `npm run test:smoke:strict` | The same with strict frame-time limits |

`npm run lint` and `npm run server:test` also need the server's dependencies: run `npm ci` in `server/` once.

## Project layout

```
src/
  sim/      Simulation core: pure, deterministic TypeScript (systems/, meta/, rng.ts)
  data/     Game content as typed data; balance.ts holds every tunable number
  ui/       React components and Zustand UI state
tools/
  balance/  Headless bot players and the balance harness
  validate/ Content validator
  release/  itch.io packaging
  og/       Social preview image renderer
server/     Leaderboard: Cloudflare Worker + D1 that verifies runs by replay
e2e/        Playwright tests
docs/       GAME_DESIGN.md, ROADMAP.md, PROGRESS.md, RELEASE.md, specs/ (one spec per system)
```

Architecture rules:

- **Deterministic sim.** `src/sim/` has no React, DOM, `Math.random` or `Date.now`. All randomness goes through the seeded RNG in `src/sim/rng.ts`. Each system is a `(state, ctx) => state` function run once per tick (1 tick = 1 week), so the same seed and the same player actions always give the same game. That is what lets the server verify runs by replay.
- **Data, not logic, in `src/data/`.** Costs, rates and curves live in `src/data/balance.ts`, never inside systems.
- **The UI never mutates sim state.** It reads through selectors and dispatches actions, the same actions the bots use.
- **No backend apart from the leaderboard.** The game itself is static and offline; `server/` only verifies submitted runs and stores scores.

The architecture contract is [docs/specs/architecture.md](docs/specs/architecture.md).

## Testing and balance

- **Unit and component tests:** `npm test`, plus `npm run typecheck`, `npm run lint` and `npm run validate:data`. All must pass before a commit.
- **End-to-end:** `npm run test:e2e` (Playwright; install a browser once with `npx playwright install chromium`, or it falls back to a system Chrome/Chromium).
- **Balance:** `npm run balance -- --runs 200 --difficulty hard` plays random, naive, strategy and exploit-probe bots in parallel and reports win rates, victory paths, causes of defeat and PASS/FAIL against the design's strategy-depth requirements. Options: `--runs`, `--difficulty` (`story`, `normal`, `hard`, `brutal`), `--seed`, `--bots`, `--workers`, `--out`, `--max-ticks`.

Progress and decisions are logged in [docs/PROGRESS.md](docs/PROGRESS.md); milestones are in [docs/ROADMAP.md](docs/ROADMAP.md).

## Deploy

There is no public URL yet. The game (Cloudflare Pages and itch.io) and the leaderboard Worker are deployed by the owner from their own accounts, following the launch checklist in [docs/RELEASE.md](docs/RELEASE.md).

## Licence

UNLICENSED: all rights reserved. See [LICENSE](LICENSE). Third-party licences for shipped dependencies are in [public/THIRD_PARTY_LICENSES.txt](public/THIRD_PARTY_LICENSES.txt).
