# Silicon Ascent

A browser-based, single-player tycoon game about growing a tech company from a garage in 1978 into a global giant, or a smoking crater, by 2045. You start with $25k and have to out-research, out-ship and out-maneuver rival companies across six eras of computing. It is built around hard strategy, a deep tech tree and long-term progression. Losing is common, so a win has to be earned.

## Status

**Playable end to end, balance in progress.** You can found a company, hire, research, ship products, fight rivals, raise money or IPO, ride out events and era changes, and win or lose a run, which ends on a score screen. The numbers are not tuned yet, so some strategies are much stronger than others.

It is built milestone by milestone, following [docs/ROADMAP.md](docs/ROADMAP.md) (M0 to M8). Going by the roadmap checkboxes:

- **Done (M0–M5):**
  - **M0 Scaffold & sim core:** deterministic seeded simulation (1 tick = 1 week), versioned save/load. Same seed + same actions → identical game.
  - **M1 Economy:** staff with skill/salary/morale/burnout, candidate pool, research points per discipline, burn, runway, bankruptcy. Dashboard with tooltips on every number, speed controls and keyboard shortcuts, 3 save slots + autosave, JSON export/import.
  - **M2 Tech tree:** 202 technologies across 5 disciplines × 6 eras, 14 doctrine groups (mutually exclusive), 5 moonshots, rising research costs, fast-follower discount, breakthroughs. Zoomable tech tree screen with search and path-to-target.
  - **M3 Products & market:** product design from unlocked components, dev time with team overhead and tech debt, rush/polish, lifecycle, business models; 9 market segments with era drift, logit market share, marketing-driven awareness and fulfillment capacity. Products and Market screens.
  - **M4 Rivals:** 4–6 AI companies from 5 archetypes that research, ship, start price wars, poach staff, copy products and make acquisition offers; new entrants each era. Rivals screen.
  - **M5 Finance, events, eras, victory:** funding rounds with dilution and investor targets, board pressure and firing, loans, IPO and stock price, M&A; an events engine running 70 events with choices; era transitions and boom/bust cycles; all four victory paths and all defeat conditions; an end-of-run score screen. Finance and Events screens, event pop-ups and a victory-progress panel.
- **In progress: M6 Balance pass.** Headless bots (random, naive, four strategy bots and five "exploit probe" bots) play hundreds of games, and `src/data/balance.ts` is being tuned until every strategy-depth requirement passes on Hard.
- **Next:** M7 Progression & polish (Founder tree, scenarios, achievements, tutorial), M8 Final.

[docs/PROGRESS.md](docs/PROGRESS.md) has a dated log of completed work, decisions and blockers.

## Screenshots

Era 1 ("Garage") theme. The look changes each era: CRT green → beige PC → web gloss → flat mobile → clean cloud → neon AI.

![Dashboard](docs/screenshots/dashboard.png)

![Tech tree](docs/screenshots/tech-tree.png)

## Game overview

The full design is in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md), which is the source of truth. In brief:

- **Time and eras.** One tick is one week, and a run covers about 3,500 ticks (1978 to 2045). There are six eras: Garage, PC, Web, Mobile & Social, Cloud & Data, and AI & Frontier. Each one shifts market demand and unlocks new tiers of the tree. World tech progress drives era changes, so a leader can pull the world forward early.
- **Resources.** Cash and runway, Research Points in five disciplines (Hardware, Software, Networking, Data/AI, Design), staff, three reputation tracks (Consumer, Enterprise, Investor), tech debt, compute, data and founder equity.
- **Tech tree.** 202 nodes across 5 disciplines and 6 eras, made up of techs, processes, mutually exclusive **doctrines** (Open Source vs Proprietary Moat, Move Fast vs Five Nines, and others) and high-risk **moonshots**. Each tech you own raises the cost of the next, so a run is about specialization rather than owning everything.
- **Products and market.** You design products from unlocked components, pick a quality, price, segment and business model, and manage dev time, tech debt and a product lifecycle. Market share comes from a logit model over segments whose preferences drift by era.
- **Rivals.** Each run has 4 to 6 AI companies drawn from archetypes (Incumbent, Fast Follower, Blitzscaler, Open Collective, Hardware Titan). They react to you with price wars, staff poaching, copycat products and acquisition offers.
- **Finance.** Funding rounds from Angel to IPO, with dilution and investor targets, plus board pressure, loans, a stock price after the IPO, and M&A.
- **Events.** 70 events with choices, some tied to eras (dot-com crash, 2008 credit crunch, antitrust) and some random (outages, breaches, viral hits).
- **Victory.** There are four paths: **Market Cap** (a huge valuation as a public company), **Dominance** (a large share of several segments, held for years), **Moonshot** (AGI, Quantum Supremacy or Fusion-Powered Datacenters) and **Legacy** (your platform hosts most of the products sold). Exact thresholds live in `BALANCE.victory` and are being tuned in M6. Each path is meant to suit a different strategy.
- **Defeat.** Bankruptcy (cash ≤ 0 for 4 weeks), being fired by the board, or reaching 2045 without a victory. Selling the company ends the run with a score, but counts as a loss.
- **Difficulty and meta-progression** *(meta-progression in M7)*. Story, Normal, Hard and Brutal. Across runs you earn Legacy Points for a Founder tree, scenarios and achievements, with meta bonuses capped at 15% so skill matters most.

## Getting started

Requirements: Node.js 22 (`>=22.22.2`, per `package.json` engines) and npm.

```bash
npm install
npm run dev        # open the URL Vite prints
```

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server with hot reload. |
| `npm run build` | Runs the typecheck, then builds a production bundle into `dist/`. |
| `npm test` | Runs all unit and component tests once with Vitest. |
| `npm run typecheck` | Runs `tsc --noEmit` on the app config and on `tsconfig.sim.json` (sim + data compiled with no DOM or Node globals). |
| `npm run lint` | Runs ESLint, including the determinism and layering rules for `src/sim` and `src/data`. |
| `npm run validate:data` | Checks all content: tech tree (no cycles, every node reachable, doctrine exclusivity, ≥ 160 nodes, every discipline × era covered), components, segments, events and rivals. |
| `npm run balance -- --runs N --difficulty D --seed S` | Plays headless bot games in parallel (`D` is `story`, `normal`, `hard` or `brutal`; defaults: 200 runs per bot, `hard`, seed 1; `--bots a,b` and `--workers K` optional) and writes `reports/balance-latest.md` with win rates and PASS/FAIL against the design's strategy-depth requirements. Reports bot win rates, victory paths and causes of defeat. |

## Project structure

```
src/
  sim/      Simulation core: pure, deterministic TypeScript
  data/     Game content as typed data; balance.ts holds every tunable number
  ui/       React components + Zustand UI state
tools/
  validate/ Content validator (npm run validate:data)
  balance/  Headless bot players and balance harness (npm run balance)
reports/    Balance reports (balance-latest.md)
docs/
  GAME_DESIGN.md, ROADMAP.md, PROGRESS.md
  screenshots/
  specs/    One short spec per system, written before the system is built
```

- **`src/sim/`** has no React, DOM, `Math.random` or `Date.now`. All randomness goes through the seeded RNG in `src/sim/rng.ts`, whose state lives in the game state. Each system is a `(state, ctx) => state` function, and the systems run in a fixed order once per tick (1 tick = 1 week). The same seed plus the same player actions always gives identical results. ESLint and the sim-only `tsconfig` enforce these rules.
- **`src/data/`** is content only, with no logic. Numbers such as costs, rates and curves live in `src/data/balance.ts` (`BALANCE` and per-difficulty `DIFFICULTY` modifiers), never inside systems, so the balance harness can tune them.
- **`src/ui/`** reads state through pure selectors and changes it only by dispatching actions. The UI and the bots use the same action types.
- [docs/specs/architecture.md](docs/specs/architecture.md) is the architecture contract: core API, state rules, tick pipeline and performance budget.

## Saves

Saves are versioned JSON: the game state serialized as-is, with defaults filled in for older saves. The game autosaves every in-game quarter, has 3 manual slots in `localStorage`, and supports JSON export/import from the Save / Load menu. There is no backend.

## How it's built

A lead agent coordinates the development, delegating roadmap items to specialist Claude Code subagents defined in [.claude/agents/](.claude/agents/): game designer, sim engineer, content author, UI engineer, balance tester and code reviewer. [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) is the source of truth, and each system gets a short spec in `docs/specs/` before it is built. Work happens on the `build/silicon-ascent` branch in small commits, never directly on `main`. A roadmap box is ticked only after its acceptance check has been run and has passed.

## Contributing and tuning

- **Steering the game:** edit [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) and [docs/ROADMAP.md](docs/ROADMAP.md) rather than the code, because the agents treat them as the source of truth. The "Strategy depth requirements" section sets how hard it is to win.
- **Tuning numbers:** change `src/data/balance.ts`, not the systems.
- **Before committing:** run `npm test`, `npm run typecheck`, `npm run lint` and `npm run validate:data`. All of them must pass.
- **New dependencies** beyond the stack (TypeScript, Vite, React, Vitest, Zustand) need a one-line justification in [docs/PROGRESS.md](docs/PROGRESS.md).
