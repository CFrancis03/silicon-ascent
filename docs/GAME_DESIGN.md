# Silicon Ascent — Game Design Document

## Pitch
You are a founder in 1978 with $25k and a garage. Out-research, out-ship and out-maneuver rival companies across six eras of computing, from kit computers to AGI. Every run you can only master a slice of the tech tree, money is always tight, and rivals react to what you do. Losing is common. Winning feels earned.

## Design pillars
1. **Meaningful scarcity.** You can never afford everything. Research costs rise with every tech you own, so a run is about specialization.
2. **Decisions with tradeoffs, not upgrades.** Most choices have a real downside (tech debt, dilution, morale, reputation, lock-in).
3. **A living market.** Rivals, market segments and eras shift under you. A product that dominated in 1995 is dead by 2005.
4. **Readable depth.** Complex underneath, but every number has a tooltip explaining where it came from.

## Time & structure
- 1 tick = 1 week. Game runs 1978 → 2045 (~3,500 ticks). Speeds: pause, 1×, 2×, 4×. Auto-pause on major events.
- **Six eras**, each shifting market demand and unlocking new tree tiers:
  1. Garage (1978–85): kit computers, hobbyist software
  2. PC (1985–95): office software, peripherals, consoles
  3. Web (1995–2005): browsers, e-commerce, search, dot-com bubble
  4. Mobile & Social (2005–15): smartphones, app stores, ad networks
  5. Cloud & Data (2015–25): SaaS, infra, big data, crypto bubble
  6. AI & Frontier (2025–45): foundation models, robotics, quantum, AGI moonshot
- Era transitions are driven by world tech progress (yours + rivals'), so a leader can pull the world into the next era early.

## Resources
| Resource | Notes |
|---|---|
| Cash | Runway = cash / weekly burn, always visible. Zero cash for 4 consecutive weeks = bankruptcy. |
| Research Points (RP) | Five disciplines: Hardware, Software, Networking, Data/AI, Design. Produced by staff. |
| Talent | Employees with role, skill (1–100), salary, morale, burnout, loyalty. |
| Reputation | Three tracks: Consumer, Enterprise, Investor. They affect sales, B2B deals and funding terms. |
| Tech Debt | Builds when you rush or cut QA. Slows development, causes outages, and drags morale. Paying it down costs dev time. |
| Compute | From the Cloud era on: needed for AI research and hosted products. Build it yourself (capex) or rent it (opex). |
| Data | Earned from user-facing products. Feeds Data/AI research and ad revenue. Privacy events can turn it into a liability. |
| Equity | Your ownership %. If it drops below 50% the board can fire you. |

## Tech tree (the heart of the game)
- **Target size: about 300 nodes** across 5 disciplines × 6 eras.
- **Node types:**
  - **Tech:** unlocks product components or features.
  - **Process:** permanent modifiers (e.g., *Continuous Integration*: −15% tech debt build-up).
  - **Doctrine:** mutually exclusive pairs or triples that lock out the alternatives for the run (e.g., *Open Source* vs *Proprietary Moat*; *Move Fast* vs *Five Nines*; *Vertical Integration* vs *Platform Ecosystem*). At least 20 doctrine choices.
  - **Moonshot:** huge cost, uncertain outcome (success roll that improves with related techs), game-changing reward. These are the victory paths.
- **Prerequisites:** AND, OR (any-of), era gate, and "observed" (once a rival ships a tech, it costs you 25% less: fast-follower play).
- **Cost scaling:** `cost = base × eraMult × (1 + 0.04 × techsOwned)`. A run can realistically buy about 65–130 nodes (more in long runs); with ~300 nodes that is roughly a quarter to two fifths of the tree, so every run leaves most branches unexplored.
- **Obsolescence:** components from older eras lose market appeal over time, forcing re-investment.
- **Breakthroughs:** small chance per tick of eureka progress, increased by high-skill researchers and Design synergy.
- **UI:** zoomable, pannable top-down tree (root at the bottom, eras growing upward, one column per discipline) with a List view of the old lane grid, search, path-to-target highlighting ("what do I need for X?"), and cost/ETA preview.

## Products
- Product = platform + chosen components (from unlocked tech) + quality target + price + target segment + marketing budget.
- Development time scales with feature count, team size (with Brooks's-law overhead: more people, less output each), team skill and tech debt.
- Options to **rush** (faster, +tech debt) or **polish** (slower, +quality).
- Lifecycle: Development → Launch → Growth → Maturity → Decline. Releasing updates and new versions extends the lifecycle.
- Business models unlock over time: one-time sale, licensing, subscription, freemium, ads, platform fees (taking a cut of other companies' sales).
- **Market model:** each segment (Hobbyist, Home, SMB, Enterprise, Government, Developers, Gamers, Creators, …) has size, growth, price sensitivity and feature weights that drift by era. Market share comes from a logit over each product's attractiveness (features·weights + quality + brand − price penalty), with network effects for platforms.

## Rivals (AI companies)
4–6 rivals per run, drawn from archetypes, each with its own research priorities, pricing behavior and risk appetite:
- **The Incumbent:** huge cash, slow, buys threats.
- **The Fast Follower:** copies your hits cheaper, six months later.
- **The Blitzscaler:** VC-fueled, sells at a loss, burns out or takes over.
- **The Open Collective:** open source, cheap, eats margins.
- **The Hardware Titan:** vertical integration, premium prices.
Rivals react: price wars, poaching your best staff, patent suits, acquisition offers (to you and from you), and entering your best segment.

## Company & people
- Hire from a candidate pool that refreshes and varies by era. Roles: Engineer, Researcher, Designer, Sales, Marketing, Support, Manager, Ops.
- Morale: pay, crunch, wins/losses, culture doctrines. Low morale means quits and lower output. Crunch boosts output short-term, then causes burnout.
- Org structure: managers reduce coordination overhead. Unmanaged teams over ~8 people lose efficiency.
- Office tiers (garage → office → campus) cap headcount and cost rent.

## Finance
- Funding rounds: Angel, Seed, Series A–D, IPO. Each has valuation based on revenue growth and reputation, dilution, and **investor targets**. Missing targets lowers Investor reputation and raises board pressure.
- Board pressure meter: at max with equity < 50%, you are fired (game over).
- Bank loans with interest, and covenants after IPO.
- After IPO: stock price driven by earnings vs. expectations. Quarterly earnings calls are an event with choices (guide conservatively vs. hype).
- M&A: buy rivals or startups (gain their techs, staff and products) or sell your company (ends the run with a score).

## Events
At least 60 events with 2–3 choices each and real consequences. Era-anchored ones include the dot-com crash, the 2008 credit crunch, privacy regulation and antitrust investigations. Random ones include outages (scaled by tech debt), security breaches, star employee poached, viral hit, patent troll and key supplier shortage.

## Victory & defeat
- **Defeat:** bankruptcy, being fired by the board, or reaching 2045 without a victory (scored but counts as a loss).
- **Victories (pick your path):**
  - **Market Cap:** reach a $2T valuation.
  - **Dominance:** ≥60% share in 5 segments at once for 2 years.
  - **Moonshot:** complete AGI, Quantum Supremacy or Fusion-Powered Datacenters.
  - **Legacy:** your platform hosts 50%+ of all products sold.
- End-of-run score breakdown screen.

## Progression (meta, across runs)
- **Legacy Points** earned per run (more for harder difficulty and better outcomes).
- Spend them on a **Founder tree**: founder traits (e.g., *Hacker*: +Software RP; *Dealmaker*: better funding terms; *Visionary*: cheaper moonshots), starting scenarios (start in 1995 with a struggling web company, etc.) and cosmetic unlocks. Meta bonuses must be modest (≤15% total), so skill still matters most.
- 40+ achievements, some of which unlock scenarios.
- Difficulty: Story, Normal, Hard, Brutal (Brutal = smarter rivals, harsher markets, no save-scumming).

## Strategy depth requirements (testable)
Checked by the balance harness (`npm run balance`) with headless bots:
- On **Hard**, a random-action bot loses ≥ 95% of runs; a naive "research everything, max hiring" bot loses ≥ 80%.
- At least **4 distinct strategy bots** (e.g., hardware vertical, platform/ads, enterprise SaaS, AI moonshot) each win 25–60% on Hard, within 15 percentage points of each other. **No single dominant strategy.**
- Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins.
- Median Hard run that ends in victory lasts ≥ 2,000 ticks.

## UI & feel
- Dashboard: cash, runway, RP rates, reputation, alerts. Big readable numbers with sparklines.
- Screens: Company, Products, Tech Tree, Market, Rivals, Finance, People, Events log.
- Every derived number has a tooltip that breaks it down.
- Sleek, modern dashboard look (dark and light modes, user toggle). Each era shifts the accent colour and a few subtle touches rather than the whole style (user decision 2026-12-03, replacing the original retro per-era themes).
- Keyboard shortcuts, autosave every in-game quarter, 3 manual save slots, JSON export/import.
- Tutorial: optional guided first 2 years on Story difficulty.
