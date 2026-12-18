# M34: Real players, code part ("Send feedback" and "Copy run summary")

Source: `docs/ROADMAP.md` "Plan after M30", M34, first item. The owner's part (finding 5–10 players) and the triage
into `reports/feedback-m34.md` are not code and are not specified here. UI only: no change to `src/sim/`, `gameData`
or the rules hash; no new dependency; no backend (GitHub hosts the issues).

## 1. Purpose
Reviewers said nobody outside has played yet. M34 makes one outside report cost a player under a minute and makes
every report reproducible (version, rules hash, difficulty, seed) without collecting personal data.

## 2. State
```ts
// src/ui/prefs.ts PrefsPersisted (shared with M33's share card checkbox)
shareNames: boolean   // default false: include company and founder names in the run summary
```
Nothing else is stored. No analytics, no network call from the game: the feedback link is a plain `<a>`.

## 3. Run summary: `src/ui/runSummary.ts`
`buildRunSummary(g: GameState, opts: { names: boolean }): string`, pure, plain text, fixed labels in this order:
```
Silicon Ascent run summary
Version: 1.0.0
Rules: 032dcf6109dda957          rulesHash(), or g.replay.rulesHash when it differs (an older season)
Difficulty: hard
Seed: 123456                     g.seed
Ranked: no                       ranked runs mix the player id into the RNG, so the seed alone won't replay them
Start: garage-1978               scenario id (content id, not personal)
Era: 3 (The Network Era)
Date: Mar 1997 (week 990)
Cash: $1.2M                      fmtMoney (en-US, never the browser locale)
Outcome: running | Victory: Market Cap (week 2893) | Defeat: bankruptcy (week 475)
Score: 12,345                    ended runs only
Path progress: Market Cap 42%, Dominance 18%, Moonshot 0%, Legacy 5%
Company: Garage Computing        only when names = true
Founder: Ada                     only when names = true and the run has a founder name
```
- Path progress: `victoryPaths(g)` `progress` rounded to whole %, in `PATH_LABEL` order; on an ended run, the run's
  `victory.stats.peakProgress` is added as "best N%".
- Never included: company or founder names (unless opted in), leaderboard display name, player id or secret,
  profile id, run id, user agent, locale, time zone, real dates, save data, log or event text (log lines can carry
  the company and rival names). Only the labels above can appear (allowlist).
- Length ≤ 1,200 characters, so it fits a prefilled issue URL.

## 4. Send feedback link
- `feedbackUrl(summary?: string): string` in `src/ui/config.ts`, next to `supportUrl()`: base
  `https://github.com/CFrancis03/silicon-ascent/issues/new`, overridable by `VITE_FEEDBACK_URL` through the existing
  `safeUrl` (https only; empty hides the link). Query: `template=feedback.yml`, `labels=feedback`,
  `title=[Feedback] v<version>, <difficulty>, era <n>` (no names), and `run-summary=<summary>` when in a game.
  All values through `URLSearchParams`. Opens with `target="_blank" rel="noopener noreferrer"`.
- The prefilled summary honours the same `shareNames` checkbox as the copy button. The player sees and can edit
  everything on GitHub before submitting; a hint under the link says so ("Opens GitHub; needs a free account").
- `<FeedbackLink />` component, `data-testid="feedback-link"`, like `SupportLink`.

## 5. Issue template: `.github/ISSUE_TEMPLATE/feedback.yml`
```yaml
name: Play feedback
description: Tell us how a run went.
title: "[Feedback] "
labels: ["feedback"]
body:
  - type: markdown
    attributes:
      value: Thanks for playing. Issues are public, so leave out anything personal.
  - type: textarea
    id: what-happened
    attributes: { label: What happened?, description: What you did and what the game did. }
    validations: { required: true }
  - type: textarea
    id: expected
    attributes: { label: What did you expect?, description: What you thought would happen, or what you wanted. }
    validations: { required: true }
  - type: textarea
    id: run-summary
    attributes: { label: Run summary (optional), description: 'Paste from "Copy run summary" in the game.', render: text }
```
The field ids (`what-happened`, `expected`, `run-summary`) are what the link's query prefills; keep them in sync.

## 6. Copy run summary button
`<CopyRunSummary />`: a button "Copy run summary" and a checkbox "Include company and founder names" (`shareNames`).
Copies with `navigator.clipboard.writeText`; toast "Run summary copied". When the clipboard API is missing or
refused, it opens a read-only textarea with the text selected and the hint "Press Ctrl+C". Rendered only in a game.

## 7. Where they appear
| Place | Send feedback | Copy run summary |
|---|---|---|
| Score screen action row (next to New game and SupportLink) | yes, with the summary prefilled | yes |
| Help dialog footer (in game) | yes, prefilled | yes |
| Help dialog footer and `StartFooter` (start menu) | yes, no summary | no (no run) |
| `ErrorBoundary` fallback (next to "Copy error report") | yes, no summary (the player pastes the error report) | no |

## 8. Knobs (UI config, `src/ui/config.ts`)
`DEFAULT_FEEDBACK_URL`, `RUN_SUMMARY_MAX_CHARS 1200`. No balance values.

## 9. Risks
- The repo must be public for players to open issues there (open question for the owner).
- Names leaking: the checkbox defaults off, is one remembered pref (not per run), and tests cover both states. The error report keeps today's content (it already includes the user agent); nothing new is added to it.
- URL length: GitHub accepts about 8 KB; the summary cap keeps the full URL under 2 KB.

## 10. Acceptance
Both controls appear in every place in §7; the template renders on GitHub with the three fields and a link from the
game prefills them; the summary contains no personal data with the checkbox off; unit, e2e, lint, typecheck,
no-green guard pass; rules hash and goldens unchanged.

## 11. Tests
1. `buildRunSummary`, running run: exact line labels and order; values match the fixture (version, rules hash,
   difficulty, seed, era, date, cash, outcome "running", path progress).
2. Ended runs: victory and defeat fixtures add Outcome with week, Score, and "best N%".
3. Privacy: a fixture with company "Zqx Unique Co", founder "Xyzzy Founder", a leaderboard name and a profile id;
   with names off none of these strings, nor the player id, appears; with names on only the company and founder do.
4. Allowlist: every line starts with a known label; the length is ≤ 1,200 characters for the late-game fixture.
5. `feedbackUrl`: https base, `template=feedback.yml`, encoded title without names, `run-summary` present in a game
   and absent on the start menu; `VITE_FEEDBACK_URL` set to `javascript:` → link hidden.
6. Template sync: parse `.github/ISSUE_TEMPLATE/feedback.yml` (simple line scan, no YAML dependency) and check the
   three ids match the ones `feedbackUrl` uses.
7. Copy button: calls `clipboard.writeText` with the summary and toasts; on a rejected promise it shows the
   textarea fallback.
8. Placement: render ScoreScreen, Help (in game and on the menu), StartFooter and the ErrorBoundary fallback and
   check the controls in §7.
9. e2e: finish a seeded run (existing victory fixture), click "Copy run summary" (granting clipboard permission)
   and read the clipboard; the feedback link's href starts with the GitHub base.
