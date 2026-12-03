# Silicon Ascent

A browser-based, single-player tycoon game about growing a tech company from a garage in 1978 into a global giant, or a smoking crater, by 2045. You start with $25k and have to out-research, out-ship and out-maneuver rival companies across six eras of computing. It is built around hard strategy, a deep tech tree and long-term progression. Losing is common, so a win has to be earned.

## Status

**Work in progress. The game is not playable end-to-end yet.**

It is built milestone by milestone, following [docs/ROADMAP.md](docs/ROADMAP.md) (M0 to M8). Going by the roadmap checkboxes:

- **Done:** M0, Scaffold. This covers the Vite/React/TypeScript/Vitest/ESLint project and the deterministic sim core: a seeded RNG, the weekly tick pipeline, the game state type and versioned save/load. Tests prove that the same seed and the same actions give an identical state after 500 ticks, and that save, load, save again produces byte-identical output.
- **Not started or in progress:** M1 Economy core, M2 Tech tree, M3 Products & market, M4 Rivals, M5 Finance/events/eras, M6 Balance pass, M7 Progression & polish, M8 Final.

For now the UI is a placeholder shell and the gameplay systems are stubs wired into the tick pipeline. Everything in the overview below is **planned design**, not shipped features. [docs/PROGRESS.md](docs/PROGRESS.md) has a dated log of completed work, decisions and blockers.

## Game overview (planned)

The full design is in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md), which is the source of truth. In brief:

- **Time and eras.** One tick is one week, and a run covers about 3,500 ticks (1978 to 2045). There are six eras: Garage, PC, Web, Mobile & Social, Cloud & Data, and AI & Frontier. Each one shifts market demand and unlocks new tiers of the tree. World tech progress drives era changes, so a leader can pull the world forward early.
- **Resources.** Cash and runway, Research Points in five disciplines (Hardware, Software, Networking, Data/AI, Design), staff, three reputation tracks (Consumer, Enterprise, Investor), tech debt, compute, data and founder equity.
- **Tech tree.** 160+ nodes across 5 disciplines and 6 eras, made up of techs, processes, mutually exclusive **doctrines** (Open Source vs Proprietary Moat, Move Fast vs Five Nines, and others) and high-risk **moonshots**. Each tech you own raises the cost of the next, so a run is about specialization rather than owning everything.
- **Products and market.** You design products from unlocked components, pick a quality, price, segment and business model, and manage dev time, tech debt and a product lifecycle. Market share comes from a logit model over segments whose preferences drift by era.
- **Rivals.** Each run has 4 to 6 AI companies drawn from archetypes (Incumbent, Fast Follower, Blitzscaler, Open Collective, Hardware Titan). They react to you with price wars, staff poaching, copycat products and acquisition offers.
- **Finance.** Funding rounds from Angel to IPO, with dilution and investor targets, plus board pressure, loans, a stock price after the IPO, and M&A.
- **Events.** 60+ events with choices, some tied to eras (dot-com crash, 2008 credit crunch, antitrust) and some random (outages, breaches, viral hits).
- **Victory.** There are four paths: **Market Cap** (a $2T valuation), **Dominance** (≥60% share in 5 segments for 2 years), **Moonshot** (AGI, Quantum Supremacy or Fusion-Powered Datacenters) and **Legacy** (your platform hosts 50%+ of products sold).
- **Defeat.** Bankruptcy, being fired by the board, or reaching 2045 without a victory.
- **Difficulty and meta-progression.** Story, Normal, Hard and Brutal. Across runs you earn Legacy Points for a Founder tree, scenarios and achievements, with meta bonuses capped at 15% so skill matters most.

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
| `npm run validate:data` | Runs the tech tree and content integrity checks (a stub until the content schema lands in M2). |
| `npm run balance -- --runs N --difficulty D --seed S` | Plays headless games. `D` is `story`, `normal`, `hard` or `brutal`. Defaults: 200 runs, `hard`, seed 1. It is a timing stub for now; bots and `reports/balance-latest.md` come in M6. |

## Project structure

```
src/
  sim/      Simulation core: pure, deterministic TypeScript
  data/     Game content as typed data; balance.ts holds every tunable number
  ui/       React components + Zustand UI state
tools/
  validate/ Content validator (npm run validate:data)
  balance/  Headless bot players and balance harness (npm run balance)
docs/
  GAME_DESIGN.md, ROADMAP.md, PROGRESS.md
  specs/    One short spec per system, written before the system is built
```

- **`src/sim/`** has no React, DOM, `Math.random` or `Date.now`. All randomness goes through the seeded RNG in `src/sim/rng.ts`, whose state lives in the game state. Each system is a `(state, ctx) => state` function, and the systems run in a fixed order once per tick (1 tick = 1 week). The same seed plus the same player actions always gives identical results. ESLint and the sim-only `tsconfig` enforce these rules.
- **`src/data/`** is content only, with no logic. Numbers such as costs, rates and curves live in `src/data/balance.ts` (`BALANCE` and per-difficulty `DIFFICULTY` modifiers), never inside systems, so the balance harness can tune them.
- **`src/ui/`** reads state through pure selectors and changes it only by dispatching actions. The UI and the bots use the same action types.
- [docs/specs/architecture.md](docs/specs/architecture.md) is the architecture contract: core API, state rules, tick pipeline and performance budget.

## Saves

Saves are versioned JSON: the game state serialized as-is, with a migration hook for future shape changes. The save/load round-trip exists in the sim core today. The design plans browser storage in `localStorage` (autosave every in-game quarter, 3 manual slots) plus JSON export/import. There is no backend.

## How it's built

A lead agent coordinates the development, delegating roadmap items to specialist Claude Code subagents defined in [.claude/agents/](.claude/agents/): game designer, sim engineer, content author, UI engineer, balance tester and code reviewer. [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) is the source of truth, and each system gets a short spec in `docs/specs/` before it is built. Work happens on the `build/silicon-ascent` branch in small commits, never directly on `main`. A roadmap box is ticked only after its acceptance check has been run and has passed.

## Contributing and tuning

- **Steering the game:** edit [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) and [docs/ROADMAP.md](docs/ROADMAP.md) rather than the code, because the agents treat them as the source of truth. The "Strategy depth requirements" section sets how hard it is to win.
- **Tuning numbers:** change `src/data/balance.ts`, not the systems.
- **Before committing:** run `npm test`, `npm run typecheck`, `npm run lint` and `npm run validate:data`. All of them must pass.
- **New dependencies** beyond the stack (TypeScript, Vite, React, Vitest, Zustand) need a one-line justification in [docs/PROGRESS.md](docs/PROGRESS.md).
