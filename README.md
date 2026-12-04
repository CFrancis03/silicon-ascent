# Silicon Ascent

A browser-based, single-player tycoon game about growing a tech company from a garage in 1978 into a global giant, or a smoking crater, by 2045. You start with $25k and have to out-research, out-ship and out-maneuver rival companies across six eras of computing. It is built around hard strategy, a deep tech tree and long-term progression across runs. Losing is common, so a win has to be earned.

![Dashboard, dark mode](docs/screenshots/dashboard.png)

## Status

**Feature-complete and balanced on Hard: every roadmap milestone (M0–M8) is done.** You can found a company (or start from one of seven historical scenarios), hire, research, ship products, fight rivals, raise money or IPO, ride out events and era changes, and win or lose a run. Each finished run pays Legacy Points into a profile that carries a Founder tree, scenario unlocks and achievements.

It is built milestone by milestone, following [docs/ROADMAP.md](docs/ROADMAP.md) (M0 to M8). Going by the roadmap checkboxes:

- **Done (M0–M8):**
  - **M0 Scaffold & sim core:** deterministic seeded simulation (1 tick = 1 week), versioned save/load. Same seed + same actions → identical game.
  - **M1 Economy:** staff with skill/salary/morale/burnout, candidate pool, research points per discipline, burn, runway, bankruptcy, office tiers.
  - **M2 Tech tree:** 202 technologies across 5 disciplines × 6 eras, 14 doctrine groups (mutually exclusive), 5 moonshots, rising research costs, fast-follower discount, breakthroughs. Zoomable tech tree screen with search and path-to-target.
  - **M3 Products & market:** product design from unlocked components with a team, dev time with team overhead and tech debt, rush/polish, lifecycle and updates, business models; 9 market segments with era drift, logit market share, marketing-driven awareness and fulfillment capacity.
  - **M4 Rivals:** 4–6 AI companies from 5 archetypes that research, ship, start price wars, poach staff, copy products and make acquisition offers; new entrants each era.
  - **M5 Finance, events, eras, victory:** funding rounds with dilution and investor targets, board pressure and firing, loans, IPO and stock price, M&A; 70 events with choices; era transitions and boom/bust cycles; four victory paths, all defeat conditions and an end-of-run score screen.
  - **M6 Balance pass:** headless bots (random, naive, four strategy bots and exploit probes) play hundreds of games; the latest 200-run Hard report passes every strategy-depth requirement in the design document.
  - **M7 Progression & polish:** Legacy Points, Founder tree (meta bonuses capped at 15%), 7 scenarios, 49 achievements, Brutal ironman; a dark/light dashboard design with an accent colour per era, tooltips on derived numbers, keyboard shortcuts, autosave and a tutorial.
- **M8 Final:** full code review (findings fixed), all checks green (818 tests, typecheck, lint, validate, build, strict perf; 200-run Hard balance 6/6 PASS), this README, and the pull request from `build/silicon-ascent`.

[docs/PROGRESS.md](docs/PROGRESS.md) has a dated log of completed work, decisions and blockers.

## How to play

### The goal

Each run lasts from your start date to January 2045 (about 3,500 weekly ticks from 1978). You win by completing one of four victory paths before then. The Victory paths panel on the dashboard shows progress on each, and its tooltip lists what still blocks you. The current thresholds (`BALANCE.victory` in `src/data/balance.ts`, the same on every difficulty) are:

| Path | What you need |
|---|---|
| **Moonshot** | Complete one of the three victory moonshots in the tech tree: **Artificial General Intelligence**, **Quantum Supremacy** or **Fusion-Powered Datacenters**. They sit in the AI era column, cost 2.5× their base research cost, and their success roll is 15 points lower than other moonshots. A failed attempt keeps part of its progress and goes on cooldown. If a rival completes one first, it no longer counts for you. |
| **Market Cap** | Be a **public company** in the **AI era (era 6)** with a company value of at least **$56 trillion**, and hold it for **13 weeks** in a row. All money in the game is in nominal dollars that grow with each era. |
| **Dominance** | From the **Cloud era (era 5)** on, hold at least **50% market share in 5 segments at once** for **78 weeks** (1.5 years). Only segments worth at least 4% of world spending count. |
| **Legacy** | From the **Cloud era (era 5)** on, become the platform the world builds on, and hold it for **175 weeks**: your platforms carry at least **85%** of the revenue of hosted products (apps that run on a platform), at least **half** of the revenue on your platforms comes from other companies' products, and hosted products make up at least **9%** of all product revenue. |

Victory paths open late on purpose: Market Cap needs era 6, Dominance and Legacy need era 5, and the victory moonshots are era-6 technologies. Winning runs usually last well past 2,000 weeks.

### Defeat

- **Bankruptcy:** cash at or below zero at the end of 4 weeks in a row. The dashboard alerts you as soon as cash runs out.
- **Fired:** board pressure reaches 100 while you own less than 50% of the company. While you keep 50% or more, the board can only complain.
- **Timeout:** reaching 2045 without a victory. You still get a score, but it counts as a loss.
- Some event choices can end the run, for example accepting an offer to sell the company. They are tagged "ends the run" and ask for confirmation. A sale is scored but counts as a loss.

### Your first run

1. **Start.** On the **New game** tab, pick a difficulty, a scenario (only the 1978 garage is unlocked at first) and a founder loadout, then press **Start company**. Or press **New game with tutorial** for the guided start. The game starts paused.
2. **Put the founder to work.** On **Company / People** (`C`), each employee has an assignment: the bench, research in a discipline, or a product team. Engineers research at reduced efficiency, so you choose between building and researching. Designers research Design and raise product quality.
3. **Hire.** The candidate list refreshes over time and varies by era. Each candidate shows a weekly salary and an acceptance chance, and hiring costs a fee of 4 weeks of salary. Salaries are your main burn.
4. **Office.** The garage holds 4 people. When it is full you cannot hire until you move up (Small Office 15, Office Floor 45, HQ Building 130, Campus 400). Each move costs money up front, raises rent and reduces output for 4 weeks.
5. **Research queue.** On the **Tech Tree** (`T`), click an available node to see its effects, cost and ETA, then **Queue** it or **Research now**. The queue runs in order. Each tech you own makes the next one dearer, so specialise. Doctrines lock out their alternatives for the whole run, so the game asks you to confirm them.
6. **Design a product with a team.** On **Products** (`P`), press **New product**. Pick an unlocked category and components, a target segment, business model, price, quality target, weekly marketing budget and dev mode (Rush, Normal or Polish), and tick the staff for the team. You need at least one engineer. The live quote shows dev weeks, launch quality, unit cost and expected revenue against the current competition.
7. **Launch and keep it alive.** The product launches by itself when development finishes, then moves through Growth, Maturity and Decline. A **Release update** restores freshness and adds some quality for team time only. **New version...** rebuilds it with newer components. Tech debt from rushing slows later work.
8. **Marketing and capacity.** Nobody buys what they have never heard of. Awareness grows with your weekly marketing spend and word of mouth and fades when you stop. Every product also sells through a fulfillment channel (ops, sales or support) whose capacity comes from staff in that role. If demand exceeds capacity you lose sales and some reputation. The **Market** screen (`M`) shows capacity use, revenue by product and every segment's preferences.
9. **Funding.** On **Finance** (`F`), request a term sheet (the pitch fee is paid up front), choose how much to raise and accept or decline. Each round dilutes you and promises a revenue target. Missing it adds board pressure. Later rounds need revenue and investor reputation. Loans, an IPO (from era 2, with revenue and reputation requirements), M&A, compute and tech-debt paydown are on the same screen.
10. **Events.** Random and historical events, rival offers and market shifts pause the game and ask you to choose. Each choice shows its effect and any direct cash cost. Each event shows a deadline ("decide within N wk"); if you leave it until then, its first choice is applied. The **Events** screen (`E`) keeps the history.
11. **Eras.** World tech progress, yours and the rivals', moves the world into the next era. A toast announces the change. Segment preferences drift, older components age, new categories and business models open, and the accent colour of the interface changes.

### Controls and keyboard shortcuts

Press `?` in game for the same list (from `src/ui/shortcuts.ts`).

| Keys | Action |
|---|---|
| `Space` | Pause / resume |
| `1` `2` `3` | Speed 1x / 2x / 4x |
| `.` | Advance one week while paused |
| `D` `C` `P` `T` `M` `R` `F` `E` | Dashboard, Company / People, Products, Tech Tree, Market, Rivals, Finance, Events |
| `1` … `9` | Pick the numbered choice in an event or offer window |
| `Esc` | Close help, the product designer or a selection; leave a text field |
| `?` | Show or hide the shortcut help |
| Arrows, `+` `-`, `0` | Tech tree graph (focused): pan, zoom, fit the whole tree |
| `Enter` | Tech tree search: jump to the next match |

Hover any underlined number for a breakdown of where it comes from. The top bar has the speed controls, the theme picker (Auto follows the era; you can preview any era's accent), the dark/light toggle and the **Save / Load** menu.

### Tutorial

**New game with tutorial** starts a garage run on Story difficulty with ten guided steps: the clock, hiring, research, designing a product with a team, launching, marketing, runway, funding, events and the victory paths. Steps tied to an action advance when you do it. Every step can be skipped, and so can the whole tutorial.

### Difficulty

| Level | LP multiplier | What changes |
|---|---|---|
| Story | ×0.5 | 1.6× starting cash, cheaper research, bigger markets, 4 gentler rivals, milder events. Only milestone achievements count. |
| Normal | ×1.0 | The intended experience, 5 rivals. |
| Hard | ×1.6 | Dearer research, smaller markets, more aggressive and competent rivals, harsher events, a touchier board. |
| Brutal | ×2.2 | Less starting cash, 6 rivals and everything above made harsher. **Ironman:** one autosave slot written every quarter and on quit, no manual saves and no export. Loading anything older than your last autosave marks the run as broken: it stays playable but earns LP at Hard's rate and no Brutal-only achievements. |

### Progression across runs

- **Legacy Points (LP).** Every finished run (win or loss) pays LP from its score, scaled by the difficulty and scenario multipliers, plus one-time LP for each new achievement. The score screen shows the arithmetic. Abandoned runs pay nothing, and each run is credited once.
- **Founder tree.** Spend LP on 8 founder **traits** (pick one per run; each has a bonus and a drawback, such as Hacker: +6% Software research, −4% marketing effectiveness), 8 **passives** (small start bonuses), and 2 extra **passive slots** (1 slot to start, up to 3). Meta bonuses are hard-capped at **15% in total** across trait and passives, and the new-game summary shows your current total. Spent LP is never refunded.
- **Scenarios.** Seven starts: Garage 1978 (always open), Beige Box 1986, Struggling Web Co. 1995, After the Crash 2001, Pocket Computing 2007, Cloud Contender 2016 and Last Lab Standing 2026. Each is unlocked by a specific achievement or by paying LP (40 to 200). Later starts earn fewer LP (×0.9 down to ×0.5).
- **Achievements.** 49 achievements (3 hidden), from First Hire to winning on every path. Some unlock scenarios. Progress is on the **Achievements** tab and run history on the **Legacy** tab.

### Saves and your profile

- Game saves live in `localStorage`: one autosave every in-game quarter (13 weeks) and 3 manual slots, from the **Save / Load** menu in game or **Continue** on the start screen. You can export a run as JSON and import it again.
- Your profile (LP, Founder tree, scenarios, achievements, history) is stored separately. Back it up or move it to another browser with **Export profile JSON** / **Import profile JSON...** on the **Legacy** tab. Importing a different profile asks first and keeps a backup of the current one.
- There is no backend: clearing the browser's site data deletes saves and profile.

### Early-game survival tips

- **Watch the runway, not the cash.** Runway is cash divided by net weekly burn. When it gets short, raise money while you still can afford the pitch fee. A late, desperate raise can come too late.
- **Hire slowly.** Every hire adds salary and a 4-week fee. A second product or a bigger office can turn a profitable garage into a bankruptcy within a year.
- **Raise early and small.** An Angel or Seed round in the first months is cheap insurance, but each round dilutes you and adds a revenue promise. Below 50% equity the board can fire you, so count your equity before each round and before event choices that cost equity.
- **Keep some engineers on research.** Product teams produce no research points. A company with every engineer on products stalls in the tech tree and in market appeal.
- **Fund marketing and capacity.** Awareness drives sales, and fulfillment capacity caps them. Check the product's awareness and the Market screen's capacity bars before blaming the design.
- **Refresh fading products.** Updates are free in cash and buy time. Retire products that keep losing money.
- **Read event costs.** The bracketed cash figure on a choice is the direct cost. Choices tagged "ends the run" end the run.

## Screenshots

All from one Normal run played through the UI (1978 to 1985, in the PC era), plus the start menu.

| | |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) **Dashboard (dark).** Cash, burn, runway, valuation and revenue with sparklines, alerts, research points per discipline, team and reputation, and the four victory paths. | ![Dashboard, light mode](docs/screenshots/dashboard-light.png) **Dashboard (light).** The same screen in light mode, from the toggle in the top bar. |
| ![Tech tree](docs/screenshots/tech-tree.png) **Tech tree.** Disciplines as lanes and eras as columns, with the selected node's effects, prerequisites, cost and ETA, and the research queue. | ![Products](docs/screenshots/products.png) **Products.** Product list with stage, version, revenue, margin, share, awareness and quality, and the detail panel with its update progress and team. |
| ![People and office](docs/screenshots/people.png) **Company / People.** The Office panel (headcount cap, rent, move up or down), company settings and the candidate pool. | ![Finance](docs/screenshots/finance.png) **Finance.** Equity and valuation, cap table after Angel, Seed and Series A, board pressure, funding options and loans. |
| ![Event](docs/screenshots/event.png) **Event.** A decision pauses the game. Each choice shows its effect and cash cost, with number keys to pick. | ![Era accent preview](docs/screenshots/era-accent.png) **Later-era accent.** The Market screen with the theme picker previewing the Era 6 (AI) violet accent. |
| ![New game](docs/screenshots/new-game.png) **New game.** Difficulty, scenario picker with unlock costs, founder loadout and the run summary with the LP multiplier. | ![Founder tree](docs/screenshots/founder-tree.png) **Founder tree.** Traits with their bonus and drawback, prerequisites and LP costs. |
| ![Achievements](docs/screenshots/achievements.png) **Achievements.** Earned and locked achievements, their LP rewards and the scenarios they unlock. | |

## Game overview

The full design is in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md), which is the source of truth. In brief:

- **Time and eras.** One tick is one week, and a garage run covers about 3,500 ticks (1978 to 2045). There are six eras: Garage, Personal Computer, Web, Mobile, Cloud and AI. Each one shifts market demand and unlocks new tiers of the tree. World tech progress drives era changes, so a leader can pull the world forward early.
- **Resources.** Cash and runway, Research Points in five disciplines (Hardware, Software, Networking, Data/AI, Design), staff, three reputation tracks (Consumer, Enterprise, Investor), tech debt, compute (from era 4), data and founder equity.
- **Tech tree.** 202 nodes across 5 disciplines and 6 eras: 104 techs, 63 processes, 30 mutually exclusive **doctrines** in 14 groups (Open Source vs Proprietary Moat, Vertical Integration vs Platform Ecosystem, and others) and 5 high-risk **moonshots**. Each tech you own raises the cost of the next, so a run is about specialization.
- **Products and market.** 24 product categories built from 106 components, with quality, price, segment, business model, team, dev time, tech debt and a lifecycle. Market share comes from a logit model over 9 segments whose preferences drift by era, with awareness and fulfillment capacity on top.
- **Rivals.** Each run has 4 to 6 AI companies drawn from five archetypes (Incumbent, Fast Follower, Blitzscaler, Open Collective, Hardware Titan). They react to you with price wars, staff poaching, copycat products and acquisition offers, and new entrants arrive each era.
- **Finance.** Funding rounds from Angel to Series D, then an IPO, with dilution and investor targets, plus board pressure, loans, a stock price and earnings calls after the IPO, and M&A.
- **Events.** 70 events with choices, some tied to history (dot-com crash, 2008 credit crunch, antitrust) and some random (outages, breaches, poached stars, viral hits).
- **Progression.** Legacy Points, a 21-node Founder tree capped at 15% total bonus, 7 scenarios and 49 achievements. See [docs/specs/progression.md](docs/specs/progression.md).

## How to run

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
| `npm run validate:data` | Checks all content: tech tree (no cycles, every node reachable, doctrine exclusivity, ≥ 160 nodes, every discipline × era covered), components, segments, events, rivals, and the Founder tree (15% cap on every legal loadout), scenarios and achievements. |
| `npm run balance -- --runs N --difficulty D --seed S` | Plays headless bot games in parallel (`D` is `story`, `normal`, `hard` or `brutal`; defaults: 200 runs per bot, `hard`, seed 1; `--bots a,b`, `--workers K`, `--out DIR` and `--max-ticks T` optional) and writes `reports/balance-latest.md` with win rates, victory paths, causes of defeat and PASS/FAIL against the design's strategy-depth requirements. |

## Project structure

```
src/
  sim/        Simulation core: pure, deterministic TypeScript
    systems/  One (state, ctx) => state function per system, run once per tick
    meta/     Profile, Founder-tree bonuses, scenarios, achievements (pure)
  data/       Game content as typed data: tech tree, components, categories, segments,
              events, rivals, founder tree, scenarios, achievements; balance.ts holds every tunable number
  ui/         React components + Zustand UI state
    screens/  Dashboard, People, Products, Tech Tree, Market, Rivals, Finance, Events,
              new game, Founder tree, achievements, legacy, score
    tutorial/ Guided first-run steps
tools/
  validate/   Content validator (npm run validate:data)
  balance/    Headless bot players and balance harness (npm run balance)
reports/      Balance reports (balance-latest.md)
docs/
  GAME_DESIGN.md, ROADMAP.md, PROGRESS.md
  screenshots/
  specs/      One short spec per system, written before the system is built
```

- **`src/sim/`** has no React, DOM, `Math.random` or `Date.now`. All randomness goes through the seeded RNG in `src/sim/rng.ts`, whose state lives in the game state. Each system is a `(state, ctx) => state` function, and the systems run in a fixed order once per tick (1 tick = 1 week). The same seed plus the same player actions always gives identical results. ESLint and the sim-only `tsconfig` enforce these rules. The profile is never read during a run: start bonuses are resolved once and stored in the save.
- **`src/data/`** is content only, with no logic. Numbers such as costs, rates and curves live in `src/data/balance.ts` (`BALANCE` and per-difficulty `DIFFICULTY` modifiers), never inside systems, so the balance harness can tune them.
- **`src/ui/`** reads state through pure selectors and changes it only by dispatching actions. The UI and the bots use the same action types.
- [docs/specs/architecture.md](docs/specs/architecture.md) is the architecture contract: core API, state rules, tick pipeline and performance budget.

## How it's built

A lead agent coordinates the development, delegating roadmap items to specialist Claude Code subagents defined in [.claude/agents/](.claude/agents/): game designer, sim engineer, content author, UI engineer, balance tester and code reviewer. [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) is the source of truth, and each system gets a short spec in `docs/specs/` before it is built. Work happens on the `build/silicon-ascent` branch in small commits, never directly on `main`. A roadmap box is ticked only after its acceptance check has been run and has passed.

## Contributing and tuning

- **Steering the game:** edit [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) and [docs/ROADMAP.md](docs/ROADMAP.md) rather than the code, because the agents treat them as the source of truth. The "Strategy depth requirements" section sets how hard it is to win.
- **Tuning numbers:** change `src/data/balance.ts`, not the systems.
- **Before committing:** run `npm test`, `npm run typecheck`, `npm run lint` and `npm run validate:data`. All of them must pass.
- **New dependencies** beyond the stack (TypeScript, Vite, React, Vitest, Zustand) need a one-line justification in [docs/PROGRESS.md](docs/PROGRESS.md).
