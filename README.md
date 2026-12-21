# Silicon Ascent

A single-player business strategy game about building a technology company, from a garage in 1978 to 2045. Research is expensive, money runs short and rivals react to what you do, so every run means choosing what your company will be good at.

**[Play it in your browser](https://cfrancis03.github.io/silicon-ascent/)**. Free, no account, built for desktop screens of 1280×720 or larger. Saves stay in your browser.

![The Dashboard in the Mobile era: cash, costs, market cap and revenue, research output by discipline, the team and the next goals](docs/images/dashboard-dark.png)

## What you do

You start with a small team and little cash. Time runs in weeks, and you can pause it or speed it up.

- Research technologies and commit to doctrines that rule out their alternatives.
- Design products from the components you have unlocked, then set their price, quality and marketing.
- Hire and keep a team, and move into bigger offices as it grows.
- Raise money, borrow, go public and buy other companies.
- Respond as rivals copy you and markets change through six eras: Garage, Desktop, Network, Mobile, Cloud and Intelligence.

## Features

### Tech tree

300 nodes across five disciplines (Hardware, Software, Networking, Data/AI and Design): 158 technologies, 95 process improvements, 42 doctrines in 20 mutually exclusive groups and 5 moonshots. Costs rise as your company owns more, so no run takes everything. The tree has search, a research queue, and both tree and list views.

![The Tech Tree in tree view, with discipline columns, eras growing upward and the research queue](docs/images/tech-tree-light.png)

### Products and market

Products cover 27 categories, are built from 154 components and sell to 9 market segments through one-time sales, licensing, subscriptions, freemium, ads or platform fees. Buyers in each segment weigh features, quality, brand and price differently, and what they want shifts over time. Updates keep a product competitive; rushed work adds tech debt.

| [![The Products list with stage, revenue, margin, share, quality and tech debt](docs/images/products-light.png)](docs/images/products-light.png) | [![The Market screen with segment sizes, share history and buyer priorities](docs/images/market-dark.png)](docs/images/market-dark.png) |
|---|---|
| Products, with a countdown when a rival is about to ship a competitor | Market segments, their leaders and your share over time |

### Rivals

Rivals come in five types: Incumbent, Fast Follower, Blitzscaler, Open Collective and Hardware Titan. A game starts with four to six of them, depending on difficulty, and newcomers can appear later. They start price wars, poach staff, file patent suits, make acquisition offers and announce products aimed at your successful ones.

![The Rivals screen comparing company values, with each rival's cash, revenue, threat level and products](docs/images/rivals-dark.png)

### Company, finance and events

- **People:** eight roles, from engineers and researchers to sales, support, managers and operations. Pay, crunch and morale affect output and who stays.
- **Finance:** funding rounds from Angel to Series D, loans, an IPO, earnings calls and acquisitions. Investors set targets, and if you give up control the board can fire you.
- **Events:** 82 events with choices that carry consequences, including outages, lawsuits, recessions and investment bubbles.

### Winning and losing

| Victory path | What it takes |
|---|---|
| Moonshot | Complete AGI, Quantum Supremacy or Fusion-Powered Datacenters. It is costly and can fail. |
| Market Cap | Keep a public company above the valuation target in the final era. |
| Dominance | Hold a commanding share of five market segments at once for a long stretch. |
| Legacy | Own the platforms the rest of the industry builds on. |

You lose if you go bankrupt, the board fires you or 2045 arrives without a victory. You can also sell the company and take a score. The game shows the exact conditions.

### Difficulty and replay

| Difficulty | In the game's words |
|---|---|
| Story | Forgiving: extra cash, gentle rivals. Only milestone achievements count. |
| Normal | The intended experience. |
| Hard | Thin margins, aggressive rivals. |
| Brutal | A gentle opening, then over twenty years rivals get smarter and markets harsher. Ironman: one autosave, no manual saves. |

- **Scenarios:** seven starting points, from the 1978 garage to an AI lab in 2026. Later starts are unlocked with achievements or Legacy Points.
- **Legacy Points:** finished runs earn points to spend on a Founder tree. Founder bonuses are capped at 15%.
- **Achievements:** 49, some of which unlock scenarios.
- **Weekly sprint:** a new ten-year challenge each week, with the same start and twists for everyone. The aim is to beat a target for founder value. It is always Ironman with a standard loadout.

![The New game screen with difficulty levels, scenarios and the card for this week's sprint](docs/images/start-light.png)

## How to play

[Open the game](https://cfrancis03.github.io/silicon-ascent/), pick a difficulty and a scenario, and start. New players can choose a guided tutorial on Story or Normal.

- Tooltips break down derived numbers, and Help explains each screen.
- Press `?` in game for keyboard shortcuts.
- The game autosaves every in-game quarter. It also has three manual save slots, JSON export and import, and dark and light modes.

The screenshots show games played by the project's test bots.

## Run it locally

You need Node.js 22.22.2 or later and npm.

```bash
npm ci
npm run dev        # then open the address Vite prints
```

| Command | What it does |
|---|---|
| `npm run build` | Typecheck and build for production into `dist/` |
| `npm test` | Unit and component tests (Vitest) |
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint, including the determinism and layering rules |
| `npm run validate:data` | Integrity checks on the game content |
| `npm run balance` | Simulated playthroughs by bots; writes `reports/balance-latest.md` |
| `npm run server:test` | Leaderboard server tests |
| `npm run test:e2e` | End-to-end tests (Playwright) |

Before `npm run lint` or `npm run server:test`, run `npm ci` in `server/` once.

## Technology and architecture

TypeScript (strict), React, Zustand and Vite, tested with Vitest and Playwright.

| Path | Contents |
|---|---|
| `src/sim/` | The simulation: pure TypeScript with no React, DOM, clock or unseeded randomness |
| `src/data/` | Game content as typed data; tunable numbers are in `balance.ts` |
| `src/ui/` | The React interface, which reads state and dispatches actions |
| `tools/` | Bot players, the balance harness and the content validator |
| `server/` | Optional leaderboard service (Cloudflare Worker and D1) |

The simulation is deterministic: the same seed and the same actions always produce the same game, at one tick per week. The game needs no backend. The leaderboard service verifies a submitted run by replaying it; it is not enabled in the public build.

## Documentation

- [Game design](docs/GAME_DESIGN.md)
- [Architecture](docs/specs/architecture.md)
- [System specs](docs/specs/)
- [Roadmap](docs/ROADMAP.md) and [progress log](docs/PROGRESS.md)
- [Release checklist](docs/RELEASE.md)
- [Leaderboard server](server/README.md)

## About this project

Silicon Ascent is a hobby project. Its code, content and balancing were written almost entirely by AI agents (Claude Code) under human direction, so expect some rough edges. Bug reports and play feedback are welcome as GitHub issues.

## Licence

All rights reserved; you may play the published game for free. See [LICENSE](LICENSE). Licences for bundled third-party software are in [public/THIRD_PARTY_LICENSES.txt](public/THIRD_PARTY_LICENSES.txt).
