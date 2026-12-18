# Silicon Ascent: public release plan (M9–M14)

Goal: ship Silicon Ascent publicly as a free browser game with an optional "Buy Me a Coffee" link and an online leaderboard of verified scores. Fix the UX problems found in play-testing first: tooltips, page overflow, staff management, the Market screen and the tutorial.

This plan extends `docs/ROADMAP.md` (M0–M8 are done). Each milestone below has an acceptance check, in the same style as the roadmap.

**Phasing (decided 2026-12-05):** the work is split into two phases.
- **Phase 1, game fixes:** M9 → M10 → M11 → M12. Everything that makes the game itself better, with no hosting, server or money involved.
- **Phase 2, going public:** M13 (leaderboard) and M14 (release). This starts only after Phase 1 is done. Its open questions (Q2–Q7) are deferred until then.

---

## 0. What the code looks like today (from the code survey, 2026-12-03)

| Problem | Root cause in code |
|---|---|
| **Tooltips are hard or impossible to see** | `src/ui/components/Tooltip.tsx` renders the bubble inline (`position:absolute; left:0; top:100%+8px`, styles.css:208). Six causes: (1) `overflow:hidden/auto` parents clip it (`.stat-card`, `.seg-card`, `.pr-table-wrap`, `.sc-card`, `.tt-aside`, `.modal`); (2) it never flips or clamps, so it renders off-screen near the right or bottom edge; (3) the 8px gap plus closing instantly on mouseleave means it vanishes as you move toward it; (4) touch devices get nothing; (5) "why is this disabled" text uses native `title=` (about 23 places), which browsers often don't show on disabled buttons; (6) nested `tabIndex` focus targets. About 145 call sites in 28 files, all through the one component, so a single rewrite fixes most of it. |
| **Page scrolls** | `.app` has `min-height:100vh` and `.main` has no height or overflow, so every screen grows the document. Only the Tech Tree is sized to the viewport. Fixed minimum widths (rivals 300+360, finance 380, segment cards 340, nav 216) can force horizontal scrolling. |
| **Staff management is tedious** | `src/ui/screens/People.tsx` is a flat table in array order with a dropdown on every row and no sorting, filtering or multi-select. Late game is **400 staff** (Campus cap, and the median for competent bots). The sim action `assign` takes one employee. Reassigning costs nothing except a 4-week ramp at 50% output, so bulk moves are a UI and action problem, not a balance one. |
| **Market screen is overwhelming** | `src/ui/screens/Market.tsx` is one 299-line file: capacity panel, revenue panel, then 9 dense segment cards showing about 150–350 numbers late game. There's no hierarchy, no history and no "what should I do". The sim records no share or segment history (only cash and revenue). |
| **Tutorial is thin** | `src/ui/tutorial/` is a 10-step overlay tour, forced to Story difficulty, covering only the basics. Staff focus, research pushes, the Market screen, doctrines, finance rounds, rivals and the victory paths get one line each or nothing. |
| **Leaderboard** | Score is pure and deterministic (`src/sim/score.ts`). Runs depend only on seed, options and actions, but **actions are never recorded**, so a run can't be verified today. The sim runs headless in Node (about 2–3 s for a full game). `tsconfig.sim.json` already guarantees the sim has no DOM or Node globals, so it can run inside a serverless worker. |

---

## 1. Milestones

### M9: Foundation: app shell, tooltips, shared components *(do this first; everything else builds on it)*

1. **Viewport-locked shell.** `html, body, #root` get `height:100%; overflow:hidden`. `.app` becomes a fixed `100dvh` grid (top bar / nav / main). `.main` and every screen fill their area and scroll **inside named panels**, never the page. Remove `min-height:100vh` and the hard-coded `52px`. Screens use CSS grid with `minmax(0,1fr)`, and the fixed minimum widths go away (rivals, finance, segments, tech tree, new game).
   - Supported viewport: **1280×720 and up** at full layout. Between 1024 and 1279 a compact layout collapses the nav to icons. Below 1024 the game shows a "best on a larger screen" notice but still works. *(Open question Q1.)*
2. **Tooltip rewrite**, keeping the same `<Tooltip>` and `<Breakdown>` API so the 145 call sites don't change:
   - render through a **portal** to `document.body`, so no parent can clip it
   - **measure and flip or clamp** to stay inside the viewport, with `max-width` and an internal scroll for long breakdowns
   - **hover intent**: about 120 ms to open, about 200 ms grace to close, and a hit area that bridges the gap so the pointer can move onto the bubble and stay there
   - **click or tap to pin** (works on touch and stays open until you click elsewhere), plus Escape and keyboard focus
   - one tooltip open at a time, managed by a small zustand store
3. **Replace the ~23 native `title=` attributes** with `<Tooltip>`. Disabled buttons get a wrapper that still receives hover and focus, so "why can't I do this" is always readable.
4. **Shared components** for M10 and M11: `DataTable` (sortable on any column, multi-sort with shift-click, filter chips, row multi-select with shift-range and select-all-visible, sticky header, **virtualized** so 400 rows stay fast at 4× speed, keyboard navigation), `Tabs`, `Collapsible`, `BarChart`/`StackedBar`, and `TrendChart` (multi-series sparkline with hover readout).
5. **Automated layout checks.** Add Playwright (dev dependency; justify in PROGRESS.md). A test opens every screen at 1280×720, 1366×768, 1440×900 and 1920×1080 in each era theme, then asserts `scrollHeight <= innerHeight` and `scrollWidth <= innerWidth` on the document. A second test hovers a sample of tooltips near each edge and asserts the bubble is fully inside the viewport.

**Check:** the Playwright overflow and tooltip suites pass; build, test, typecheck and lint all pass; code-reviewer sign-off.

### M10: Staff management

1. **Sim (sim-engineer):** new action `assignMany { employeeIds: string[]; assignment }`. It validates each person with the existing `assignmentError`, skips the ones that fail and returns a per-person result so the UI can say "38 moved, 4 skipped (sales can't do research)". Ramp rules are unchanged. Also add the selector `staffRows(game)` returning every sortable stat, derived ones included: quit risk, pay ratio versus market, tenure, ramp and leave weeks, RP per week contribution. Tests cover determinism and "`assignMany` equals the same `assign` calls in sequence".
2. **People screen (ui-engineer)**, rebuilt on `DataTable`:
   - sort by **every stat**: name, role, specialty, assignment, skill, salary, pay ratio, morale, burnout, loyalty, quit risk, tenure, ramp, crunch
   - filter chips for role, assignment, specialty, "at risk of quitting" and "ramping"
   - **bulk action bar** when rows are selected: *Set focus →* (product, research discipline or company; invalid roles are greyed out with the reason), crunch on/off, set salary to market, fire (with a confirm)
   - **Research push panel**: pick a discipline and see how many eligible people you have, current versus projected RP per week, and the ramp cost (4 weeks at 50%). One click moves the chosen group, and a *Revert push* button restores everyone's previous focus.
   - summary strip: headcount by role, assignment and RP per week by discipline (the same numbers as the Research screen)
   - an *Unassigned / bench* filter, so idle people are obvious
3. The `TeamPanel` on the Products screen switches to the same table component.

**Check:** sim tests for `assignMany`; UI tests for sorting, filtering and bulk-assign. Playwright: select 50 engineers, push to Hardware and get the expected RP per week. A 400-staff save renders and scrolls at under 16 ms per frame.

### M11: Market screen redesign

1. **Spec first (game-designer):** `docs/specs/market-ui.md` defines the **three questions the screen answers, in order**: *Where am I winning or losing? Where is the money (size × growth × my share)? What does each segment want, and how do my products compare?* Every number shown must serve one of those questions. Everything else moves into tooltips or a drill-down view.
2. **Sim (sim-engineer):** a `history.market` slice that records weekly owner share, size and the player's revenue per segment, downsampled (for example weekly for the last 2 years, then monthly) to keep saves small. **Save v3 migration** with tests.
3. **New layout (ui-engineer):**
   - **Top: segment overview table.** One row per segment, sortable: size, growth, *your share*, share trend (sparkline), top rival, your products in it, an opportunity badge. Locked segments are dimmed. This replaces the 9-card wall.
   - **Right: segment detail.** Click a row to see a share-over-time chart (you against rivals), "what buyers want" as a ranked bar chart of feature weights with era drift arrows, and *your products against the best rival product* on those features. That last part answers why you're losing.
   - **Bottom tabs: Capacity · Revenue mix.** Collapsed by default; they show a warning badge when something is wrong (stockouts, compute shortfall).
   - plain-language headline at the top, for example "You lead 2 of 9 segments; Enterprise is growing fastest and you have no product there"
   - a target of **≤ 40 numbers visible** before any drill-down
4. Fits the viewport with internal scrolling only, as M9 requires.

**Check:** the spec's acceptance list passes; save v2 → v3 migration tests; Playwright overflow test passes on the Market screen at all four sizes; code-reviewer sign-off. Play-test: you can say which segment to target within 10 seconds of opening the tab.

### M12: Tutorial, expanded and still optional

1. **Spec (game-designer):** `docs/specs/tutorial.md` adds these pieces, each skippable on its own:
   - **Chapter 1, First steps** (the current 10 steps, tightened, updated for the new layouts)
   - **Chapter 2, Running the company:** sorting staff, research pushes with bulk focus, reading the redesigned Market screen, product lifecycle and tech debt
   - **Chapter 3, Strategy:** doctrines and moonshots, funding rounds and dilution, rivals' reactions, the 4 victory paths and how to track them
   - **Contextual tips:** one-time pop-ups the first time something happens in *any* run (first price war, first funding offer, first era change, staff about to quit), each with "don't show tips" in settings
   - **Help → Learn:** a glossary and a short "How to read this screen" card for every screen, reusing the tooltip content
2. The tutorial is no longer locked to Story: you can pick Story or Normal. A "New game with tutorial" button sits next to "New game" (not a forced flow), and chapters can be replayed from Help at any time.
3. Tutorial anchors use `data-tour` attributes on the *new* layouts, so this milestone runs **after M10 and M11**.

**Check:** UI tests that each chapter starts, advances and can be skipped; edge tests (load another save mid-tutorial, screen too small, game paused by an event), which were listed as follow-ups in PROGRESS.md.

### M13: Online leaderboard with verified scores

**Why replay verification:** the sim is deterministic, so the server can replay the submitted run from its seed, options and action log and compute the score itself. The client can't fake a score. It can only fake a *better game*, which is fine. This is the strongest anti-cheat possible for a client-side game, and the architecture already supports it.

1. **Spec (game-designer):** `docs/specs/leaderboard.md` covers:
   - **Ranked runs:** Ironman is forced (no loading older saves; the existing `ironmanBroken` logic disqualifies a run), on Normal, Hard or Brutal. Story isn't ranked. *(Q3 decided 2026-12-05: yes, Ironman required.)*
   - **Meta bonuses:** they're capped at 15% but still give veterans an edge. Either show the boards with a "meta bonuses" flag or force neutral meta for ranked runs. *(Q4 decided 2026-12-05: neutral meta for ranked runs.)*
   - **Boards:** all-time per difficulty, a weekly board, and an optional **Daily seed** board where everyone plays the same seed. The daily board is cheap to add and keeps players coming back.
   - **Player identity:** an anonymous player id plus a display name, filtered for profanity and limited in length. No accounts, no email, no personal data.
   - **Versioning:** each submission carries the `gameVersion`. The server verifies with the sim bundle for that version. A balance change starts a new **season** so scores stay comparable. *(Q5 decided 2026-12-05: new season per balance update.)*
2. **Sim (sim-engineer):**
   - **Action log:** `state.replay = { version, opts, actions: [tick, action][] }`, written by the store wherever `applyAction` runs, kept in saves, and truncated correctly when an earlier save is loaded.
   - `replayRun(opts, log, data) → GameState`, a pure function.
   - golden tests that replay every balance bot's game and match the score exactly
   - a size budget: a full-length run's log must be under 200 KB of JSON, and under 50 KB gzipped
3. **Server (new `backend-engineer` subagent; see §2):** a `server/` package.
   - **Recommendation:** Cloudflare Workers plus D1 (SQLite). The pure sim bundle runs inside the Worker. Note that a full replay needs about 2–3 s of CPU, so this requires the paid Workers plan (about $5/month; check current pricing). Alternative: a small Node service on Fly.io or Railway. *(Q2 decided 2026-12-05: Cloudflare Workers + D1.)*
   - endpoints: `POST /runs` (validate the shape and size limit, replay, compute the score, store it), `GET /boards/:board?difficulty=&season=`, `GET /runs/:id`
   - rate limiting per IP and per player id, a body size limit, CORS locked to the game's domain, and replays done in a queue so a burst of submissions can't stall the API
   - stores only the player id, name, score breakdown, difficulty, scenario, seed, version, a log hash and the timestamp
4. **UI (ui-engineer):** a *Submit to leaderboard* button on the Score screen that shows verifying → verified with your rank, a Leaderboard screen with board and difficulty tabs (your row highlighted), and display-name settings. All of it is opt-in, and the game works fully offline.
5. **Update `CLAUDE.md`:** the "No backend" rule changes to "the sim and UI stay backend-free; the `server/` package only verifies and stores scores."

**Check:** golden replay tests pass, including bot runs replayed and verified in the Worker locally (`wrangler dev`) with matching scores. A tampered log, a forged score and a wrong version are all rejected. Load test: 50 submissions in a burst are all processed with no errors. Code-reviewer security pass on `server/`.

### M14: Release

1. **Hosting:** the static build on Cloudflare Pages (same account as the Worker) with a custom domain if you want one. Also optionally on itch.io for discovery, since itch embeds HTML5 games. *(Q6 decided 2026-12-05: Cloudflare Pages + itch.io. Revised 2026-12-18: no itch.io; GitHub Pages only, chosen 2026-12-13.)*
2. **Support link:** a small "☕ Support the game" link in the start screen footer, on the Score screen and in Help. It opens your Buy Me a Coffee page in a new tab. No pop-ups and no nagging. The URL is a single setting in config. *(Q7 decided 2026-12-05: build it with an empty URL; the link stays hidden until the user fills it in.)*
3. **CI:** a GitHub Actions workflow runs test, typecheck, lint, validate:data, build and the Playwright suites on every PR. The `main` branch deploys automatically.
4. **Release polish:** a privacy note (the leaderboard stores only a chosen display name and an anonymous id; saves stay in your browser), credits and version number on the start screen, an error boundary with a "copy error report" button, a favicon and social-share image, and a final 200-run Hard balance check.
5. **Pre-launch:** a beta with a few friends using a private link to look for crashes and confusing spots before the public announcement.

**Check:** CI green; production URL loads in Chrome, Firefox and Safari with no console errors; a leaderboard submission works from production; code-reviewer final sign-off.

---

## 2. How subagents are used

The repo already has a team in `.claude/agents/`. The **studio-lead** orchestrates and runs the acceptance checks itself (it never trusts a summary), following its existing loop. This plan uses that team plus one new agent:

| Agent | Model | Owns | Work in this plan |
|---|---|---|---|
| **studio-lead** (main session) | Opus | roadmap, PROGRESS.md, merges | Sequencing, briefs, runs every check, merges branches |
| **game-designer** | Opus | `docs/specs/` | market-ui, tutorial and leaderboard specs (written *before* any code) |
| **sim-engineer** | Opus | `src/sim/` | `assignMany`, `staffRows`, market history plus save v3, action log, `replayRun` |
| **ui-engineer** | Sonnet | `src/ui/`, styles | Shell, tooltips, DataTable, People, Market, tutorial, leaderboard screens |
| **content-author** | Sonnet | `src/data/` | Tutorial text, glossary, tip copy |
| **balance-tester** | Opus | `tools/balance/` | Bots switch to `assignMany`, golden replay corpus, final balance pass |
| **code-reviewer** | Sonnet, read-only | — | End of every milestone, plus a security pass on `server/` |
| **backend-engineer** *(new)* | Opus | `server/` | Worker, D1 schema, replay verification, rate limits, deploy config |

**Keeping parallel agents from colliding.** The studio-lead rule is to never let two agents edit the same folder at once. Agents that share `src/ui/` work in **separate git worktrees** (`isolation: "worktree"`) on separate branches, and the lead merges them one at a time, running the full check suite after each merge.

**Schedule (∥ means run in parallel):**

```
Week 1   M9  ui-engineer: shell + tooltips + shared components  (serial: everything depends on it)
         ∥   game-designer: market-ui.md, tutorial.md, leaderboard.md specs
         ∥   sim-engineer: assignMany + staffRows, then action log + replayRun
Week 2   M10 ui-engineer A (worktree): People screen
         ∥   M11 ui-engineer B (worktree): Market screen   ← after sim-engineer lands market history/save v3
         ∥   M13 backend-engineer: server/ against the replayRun API
         ∥   balance-tester: bots switch to assignMany, golden replay corpus
Week 3   M12 ui-engineer + content-author: tutorial on the new layouts
         ∥   M13 ui-engineer: leaderboard screens; backend-engineer: deploy to staging
Week 4   M14 release: CI, hosting, support link, beta; code-reviewer final pass
```

"Week" means sequence, not calendar time. An agent run can finish several of these in one session. At most about 4 agents run at once, to keep token use and merge conflicts sensible.

**How each brief is written (studio-lead → subagent):** the spec path, the exact files or folders the agent owns, the acceptance check copied from this plan, the files it must *not* touch, and "commit when done, reply with check output". Failures go back to the same agent with the raw output.

**Verification is never delegated.** After each subagent finishes, the lead runs `npm test && npm run typecheck && npm run lint && npm run validate:data && npm run build` plus the Playwright suites itself before merging. The code-reviewer runs at every milestone boundary.

---

## 3. Branching

The old `build/silicon-ascent` branch has been deleted. All of this work happens on `release/v1`, with feature branches or worktrees per milestone merged into it. `main` gets only reviewed PRs. Update `CLAUDE.md`'s "Work on the branch build/silicon-ascent" line to match.

---

## 4. Open questions for the owner

1. **Q1. Screen sizes:** ~~desktop-only from 1280×720 (recommended), or a real mobile and tablet layout?~~ **Decided 2026-12-05: desktop, 1280×720 and up** (compact nav at 1024–1279, notice below 1024). No mobile layout.
2. **Q2. Leaderboard host:** Cloudflare Workers + D1 (recommended; about $5/month on the paid plan, because replay verification needs a few seconds of CPU), or a small Node server (Fly.io or Railway)?
3. **Q3. Ranked rules:** require Ironman (no reloads) for leaderboard runs? (Recommended; otherwise save-scumming wins.)
4. **Q4. Meta bonuses:** allowed on the leaderboard with a flag, or neutral meta for ranked runs?
5. **Q5. Seasons:** reset the boards on each balance update (recommended), or keep one all-time board?
6. **Q6. Distribution:** your own domain only, or also itch.io? *(Decided 2026-12-18: no itch.io.)*
7. **Q7. Buy Me a Coffee:** ~~your page URL.~~ **Decided 2026-12-18: https://buymeacoffee.com/cfrancis03** (`DEFAULT_SUPPORT_URL` in `src/ui/config.ts`; `VITE_SUPPORT_URL` still overrides).
