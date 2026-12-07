# Spec: Online Leaderboard with Verified Scores (M13)

Sources: `docs/RELEASE_PLAN.md` §M13 (Q2–Q5 decided 2026-12-05), `src/sim/score.ts`, `src/sim/save.ts`, `src/sim/meta/profile.ts` (ironman), `docs/specs/progression.md` §5, `docs/specs/victory.md` §3.

## 1. Purpose
- **Pillars:** hard strategy, and long-term progression that comes from skill rather than grind. A verified board gives a skilled player a goal beyond their own best score.
- **Decision for the player:** at new-game time, choose between **Ranked** and **Unranked**. Ranked means no founder-tree bonuses, the garage start only, Ironman (no reloads) and Normal or harder. In return the run gets a verified place on the boards. Unranked keeps the full meta loadout, scenarios and save slots. Ranked always costs something, so it is never a pure upgrade.
- **How verification works:** the sim is deterministic. The client uploads `seed + options + action log`, and the Worker replays the run with the same pure sim bundle and computes the score itself. The score the client claims is only checked against that result and is never stored.
- **Scope:** the sim, UI and saves stay backend-free. The new `server/` package only verifies and stores scores. The game works fully offline, and submitting is opt-in.

## 2. Ranked eligibility (chosen at new game, fixed for the run)

### 2.1 State (save v3 → v4)
```ts
// NewGameOptions (src/sim/create.ts)
ranked?: boolean;                 // default false

// RunMetaState (GameState.meta)
ranked: boolean;                  // set once by createGame; never changes

// GameState
replay: ReplayLog | null;         // §3; null only for migrated v3 saves (unrankable)
```
`migrateV3`: `meta.ranked = false` and `replay = null`. An old save can never become ranked.

### 2.2 Sim enforcement (`createGame`, before any RNG draw)
If `opts.ranked === true`, `createGame` throws `Error('Ranked: …')` unless all of these hold:
1. `difficulty ∈ BALANCE.replay.rankedDifficulties` (`normal | hard | brutal`). Story is rejected.
2. `scenarioId` is absent or equals `BALANCE.meta.defaultScenarioId`.
3. `loadout` is absent or equals `{ traitId: BALANCE.meta.defaultTraitId, passiveIds: [] }`. As a result `meta.bonuses = neutralBonuses()` and `lpMult = 1`.
4. `seed` is a safe integer in `[1, 2^31 − 1]`.

5. `playerId` matches the §7 id shape (22 base64url characters). A ranked run is always bound to a leaderboard player.

It then sets `meta.ranked = true` and `meta.ironman = true` on every ranked difficulty. The current rule, `ironman = (difficulty === 'brutal')`, becomes `ironman = difficulty === 'brutal' || ranked`. `founderRole` and `founderName` (at most 24 characters) stay free, because they are not meta unlocks. The server runs the same `createGame`, so an ineligible log throws there too and is rejected with `ineligible` (§8.1, §10).

**Player-bound randomness (SIM_RULES_REV 2).** A ranked run's randomness depends on its player id, so a log is only valid for the player it was recorded by:
- `createGame` builds the start (steps 1–6: world, research, company with staff names and the candidate pool, products, finance, rivals) from the seed's RNG exactly as before.
- Then, for ranked runs only, the RNG state the run continues with is replaced by `keyedRngState(state, "silicon-ascent:ranked-player:" + playerId)` (`src/sim/rng.ts`): every UTF-16 unit of the key is absorbed into the 128-bit sfc32 state through the sfc32 round function, followed by a warm-up. Every later draw (events, quits, market noise, rival moves, candidate refreshes) comes from that per-player stream.
- Unranked runs, and therefore every balance bot and the balance fingerprint, are unchanged.
- **Why:** before this, `opts.playerId` was only checked for its shape. A thief could take a victim's log, append a harmless recorded action such as `setCompanyName` (a new dedupe hash), put their own id in `opts.playerId`, recompute the claim, and be credited the victim's score. Now the re-bound log replays to a different game: the victim's actions usually fail at their tick (`replay_action`, the result for every bot log tested), and otherwise the score differs (`score_mismatch`). A thief who recomputes the claim from a local replay can at best get a verified run of that *different* game: the victim's actions played blind in another world, never the victim's score. Collisions between two ids' streams need a 128-bit match, and ids are SHA-256 outputs that can't be chosen.

**Daily board decision: "same seed, same opening, personal luck".** Mixing the id into the seed itself would give every daily player a different world, and the daily board would compare unrelated games. Mixing it into the whole RNG from tick 0 has the same effect. Instead, the key only replaces the stream *after* the start is built, so everyone on a daily seed gets the same company, candidates, rivals and market on day one, and the random events after that differ per player. This is the most shared a daily run can be while the binding still holds: anything fully identical across players is by definition a log anyone can replay as their own. The daily-seed tooltip on the Leaderboard screen says so ("the same start for everyone, but the luck after that … is your own").

### 2.3 Profile and Ironman
- `beginRun(p, difficulty, ranked)` sets `profile.ironman[runId] = 0` for Brutal **or ranked** runs. A ranked run must be profile-bound (`runId !== null`), and the UI always binds it.
- `checkIronmanLoad` already breaks the run when a save is loaded behind the autosave mark or the run is no longer open. For ranked runs it also breaks when `meta.profileId !== profile.id`. Today a foreign save is passed through unchanged.
- **A ranked run with `ironmanBroken = true` is no longer submittable.** The client hides the button and shows "Ironman broken: this run can't be ranked". The run is still credited LP under the existing Hard-rate rule. Ironman already disables manual saves and export, so a ranked player cannot load an older state through the normal UI.
- Ranked runs still earn LP and achievements, because giving up bonuses must not also cost progression.

### 2.4 UI (New Game screen)
- A **Ranked** toggle. When it is on:
  - Story is disabled.
  - The scenario and loadout pickers are locked to the defaults and greyed out, with the tooltip "Ranked runs use the garage start and no founder bonuses".
  - The custom seed field is hidden, and the seed comes from `crypto.getRandomValues`.
  - The Ironman warning is shown on every difficulty.
- A **Daily challenge** button calls `GET /daily` (it needs a connection), then starts a ranked run with that seed at the chosen difficulty.
- The top bar shows a `Ranked` badge next to the Ironman badge. The TopBar copy changes from "Ironman (Brutal)" to "Ironman".

## 3. Replay log

### 3.1 Format
```ts
interface ReplayLog {
  version: 1;                         // BALANCE.replay.logVersion; the replay format, not the save version
  gameVersion: string;                // GAME_VERSION when the run was created (informational)
  rulesHash: string;                  // RULES_HASH when the run was created (§5); selects the server bundle
  opts: ReplayOpts;                   // exactly what createGame needs, with no profile binding
  actions: [tick: number, action: Action][];
}
type ReplayOpts = Pick<NewGameOptions, 'seed' | 'difficulty' | 'ranked' | 'founderRole' | 'founderName'>
                & { scenarioId?: string; loadout?: Loadout };   // present only on unranked runs
```
`runId` and `profileId` are left out on purpose. They only bind the run to the local profile and do not affect the score. Test 5 checks this. `playerId` (ranked runs only) is kept: it is the leaderboard binding and keys the run's randomness (§2.2).

### 3.2 What is recorded
- Recording uses one pure helper: `recordAction(state, tickAtDispatch, action): GameState`. Every caller of `applyAction` uses it, including the store's `dispatchQuiet` and `dispatchBatch`, and the balance harness, so bots produce golden logs.
- **Recorded:** every action that `applyAction` returned with `error === null`, as `[state.tick, action]`. Here `state.tick` is the tick *before* the next `step`, which is the same tick `step` would apply it on.
- **Not recorded:**
  - failed actions, since they change neither state nor RNG
  - `{ type: 'noop' }`
  - anything outside the sim `Action` union: speed, pause, screen changes, tooltips, the tutorial, saves, settings and profile/LP spending
  - UI-only state is never an `Action`, so this needs no exclusion list beyond `noop`.
- **Copying:** the action is deep-copied as plain JSON (`structuredClone`), with no UI-only fields. The sim's `isActionLike` already rejects extra shapes.
- **Coalescing (size control):** a new entry replaces the previous one when both have the same tick, the same `type ∈ BALANCE.replay.coalescible`, and the same target key (`productId`, or none). Start list: `setPrice`, `setMarketing`, `setDebtPaydown`, `setRentedCompute`. These handlers are pure overwrites with no RNG, log or side effects. The sim-engineer adds a type to the list only together with a test proving that the coalesced and uncoalesced logs produce the same state.

### 3.3 Ordering within a tick
- Entries are in dispatch order, and ticks are non-decreasing across the array.
- Replay applies every `[t, a]` with `t === state.tick` in array order via `applyAction`, then calls `step(state, [], ctx)`.
- `applyAction` then `step` is defined to equal `step(state, actions)` (`src/sim/actions.ts`), so live play and replay take the same path.

### 3.4 Saves, loads and truncation
- The log lives in `GameState` and is therefore saved with it. Loading a save restores the log exactly as it was at that save. Any later actions never existed in that timeline, so truncation follows from the design.
- As a defensive check, `deserialize` drops entries with `tick > state.tick`. It rejects a save whose log is out of order or whose `opts.seed`/`difficulty` differ from the state's (error: `Corrupt save: replay`).
- **Ranked runs cannot load older saves.** Loading one sets `ironmanBroken` (§2.3), which makes the run unsubmittable. Truncation matters only for unranked runs, and only for exported bug reports.
- If `log.rulesHash !== RULES_HASH` on load (the game updated mid-run), the run stays playable but submission is disabled with "This run started on an older ruleset (Season N)".

### 3.5 Size budget
- **Target:** a full run (3,500 ticks) from the most action-heavy bot in the corpus must be **< 200 KB of JSON and < 50 KB gzipped**. This is a CI test (§10).
- **Hard limits:**
  - `maxActions = 20,000`. At that point recording stops, the run becomes unsubmittable, and a toast explains why.
  - The client also tracks bytes and warns once at 90% of `maxLogBytes`.
- **If the budget test fails:** the sim-engineer adds `encodeLog/decodeLog` (short type codes, ids without the shared prefix) as log version 2, before launch. The wire format is always gzipped, so the 64 KB body limit (§8.1) is the real constraint.

## 4. `replayRun(opts, log, data, balance = BALANCE) → GameState`
A pure function in `src/sim/replay.ts`. It throws `ReplayError { code, index }`.
1. If `log.version !== logVersion` or `log.rulesHash !== RULES_HASH`, throw `version`.
2. If `canonicalJson(opts) !== canonicalJson(log.opts)`, throw `opts`.
3. Run `s = createGame({ ...opts }, data, balance)`. It throws `ineligible` when §2.2 fails.
4. Check that every entry is `[int ≥ s.tick, object]` with non-decreasing ticks. Otherwise throw `order`.
5. Loop while `s.status === 'running'`:
   - Apply this tick's entries in order. Any `error !== null` throws `action` with the entry index.
   - If the game is still running, call `s = step(s, [], ctx)`.
   - The guard `s.tick ≤ endTick + 1` throws `runaway`, which should never happen.
6. If any entries are left after the game ends, throw `trailing`. This covers actions after `acceptBuyout` or after a defeat.
7. Return `s`. `s.victory.score` is the verified `ScoreBreakdown`.

**"The score matches"** means all of these hold:
- `replayed.status !== 'running'`
- `replayed.victory.score.total === claim.total` (an integer)
- `outcomeKey(replayed.outcome) === claim.outcome`, where `outcomeKey` is `victory:<path>` or `defeat:<reason>`
- `replayed.outcome.tick === claim.endTick`

The server stores the **replayed** breakdown, never the claim. The claim exists only so a mismatch can be detected and reported (`score_mismatch`).

**Cross-engine determinism:**
- Players run Chromium, Firefox and WebKit, and the server runs V8. `Math.log10/exp/pow` may differ by one ulp between engines.
- The golden replays must therefore give identical scores under Playwright in all three browsers (test 9).
- Any divergence is fixed by routing the function through `src/sim/math.ts`, never by loosening the comparison.

## 5. Seasons and versioning
**Decision: the season is identified by a rules hash, not by `gameVersion`.**
- `gameVersion` (package.json, injected into `src/sim/version.ts` as `GAME_VERSION`) bumps on every release, including UI-only fixes. Seasons keyed on it would wipe the boards for a tooltip change.
- The score depends only on rules, so the season should change exactly when the rules change.
- A hash is computed rather than bumped by hand, so it cannot be forgotten.
- `RULES_HASH = fnv1a64hex(canonicalJson({ rulesRev: SIM_RULES_REV, balance: BALANCE, difficulty: DIFFICULTY, data: gameData }))` is pure TS with no Web Crypto, computed once at module load, and 16 hex characters long. It is an identity, not a security hash: the server never trusts it and only looks it up.
- `SIM_RULES_REV` (an integer in `src/data/balance.ts`) covers changes to sim *code*. The golden replay test stores `{ rulesHash, score }` per bot run. If a score changes while `RULES_HASH` doesn't, CI fails with "sim behaviour changed: bump SIM_RULES_REV". Code changes therefore cannot leak into a running season.
- **Server:**
  - `server/bundles/<rulesHash>/sim.js` holds one bundle per served hash, so several game versions can share one bundle.
  - The `seasons` table maps hash → human number ("Season 3").
  - When a new hash is deployed, the previous season closes `seasonGraceDays` later. Runs started before the update can finish and still land on their own season's boards, and that season's boards are then frozen.
  - Bundles for seasons that have closed are removed at the next deploy.

## 6. Boards
Every verified run lands on **all-time** and **weekly** for its `(season, difficulty)`. It also lands on **daily** if its seed is a current daily seed. Each player has at most one row per board key: their best run.

| Board | Key | Period rule |
|---|---|---|
| `alltime` | season, difficulty | the whole season |
| `weekly` | season, difficulty, ISO week | the week of the server **receive** time (`created_at`), Monday 00:00:00 UTC up to but excluding the next Monday, labelled `2026-W49`. Using receive time stops queue lag from moving a run across the boundary. |
| `daily` | date, difficulty | the run's `opts.seed === dailySeed(D)` and it was received in `[D 00:00, D + dailyWindowHours)` UTC |

- **Daily seed:**
  - `dailySeed(D) = (u32be(HMAC-SHA256(DAILY_SECRET, "silicon-ascent:daily:" + D)[0..4]) & 0x7fffffff) || 1`, where `D` is a `YYYY-MM-DD` date in UTC.
  - The secret (a Worker secret) keeps future seeds from being scouted. Each seed is revealed by `GET /daily` at 00:00 UTC.
  - The server checks a run against D = today and D = yesterday. The chance of an accidental match is 2⁻³¹.
  - Every player on a daily seed gets the same start; the randomness after it is keyed by their player id (§2.2), so the daily board is "same seed, same opening, personal luck".
- **Tie-breaks**, in order:
  1. higher `total`
  2. lower `end_tick` (finished sooner)
  3. earlier `verified_at`
  4. lower `id`
- **Rows:**
  - `GET /boards` returns at most `boardPageSize = 100` rows, plus the caller's own row and rank (`you`).
  - Storage keeps every player's best verified run for every board key forever.
  - A daily cron deletes:
    - verified runs that are nobody's best on any key and are older than `pruneVerifiedDays`
    - rejected runs older than `pruneRejectedDays`
  - Before that, it rejects as `internal` any run still `queued` or `verifying` more than `stuckRunHours` after it was received (a lost message or a consumer that died mid-run). That clears its `src_key` and releases its dedupe hash (§8.2).

## 7. Player identity (no personal data)
- **Ids:**
  - On first opt-in the client creates `playerSecret`: 32 bytes from `crypto.getRandomValues`, written as 43 base64url characters. It is stored in localStorage `silicon-ascent:player` together with `name`.
  - The public id is `playerId = base64url(SHA-256(secret)[0..16])`, 22 characters. The server derives it, so ids can't be impersonated or used to rate-limit someone else, and no players table is needed.
  - Settings → Leaderboard has *Export/Import identity*, a small JSON file, for moving to another browser.
- **Display name:**
  - NFC-normalised, trimmed, with internal runs of spaces collapsed.
  - Length `3–20`. Allowed characters: `^[A-Za-z0-9 _.\-]+$`. ASCII only, which rules out homoglyphs, RTL tricks and zalgo text.
  - Reserved: `admin`, `moderator`, `silicon ascent`, `system`, case-insensitive.
  - The name is sent with each run and stored on the run row. A name change applies to later submissions.
- **Profanity filter:**
  - `server/src/names.ts` is shared with the UI, so the player gets instant feedback, but the server's check is authoritative.
  - Lowercase, then map leetspeak (`0→o 1→i 3→e 4→a 5→s 7→t @→a $→s`), then strip non-letters.
  - Reject if the result contains any term from a short **substring** list of severe slurs, or if any whitespace token equals a term from a longer **whole-token** list. Using whole tokens avoids the Scunthorpe problem.
  - Rejection returns 422 `bad_name`. Moderation is manual: set `runs.hidden = 1` with a D1 query.
- **Collected:** only `playerId`, the name, and the run fields in §9. There is no email, no account, and no IP or user-agent in D1. IPs are used only as transient rate-limit keys (§8.4), which are pseudonymous: whoever holds `DAILY_SECRET` can brute-force an IPv4 address out of one (§8.4). The privacy note in M14 says this.

## 8. API (`server/`, Cloudflare Worker + D1 + Queues)

### 8.1 `POST /runs`
- **Headers:** `Content-Type: application/json` and `Content-Encoding: gzip` are both required.
- **Size limits:**
  - On the wire: at most `maxBodyGzBytes` (64 KB), checked against `Content-Length` first and then while streaming.
  - Decompressed: at most `maxBodyBytes` (256 KB), counted while streaming through `DecompressionStream`, which stops a decompression bomb.
- **Parsing:** JSON is parsed with a reviver that rejects the keys `__proto__`, `constructor` and `prototype`.

Request:
```json
{ "schema": 1, "playerSecret": "<43 b64url>", "name": "Ada",
  "claim": { "total": 18234, "outcome": "victory:marketCap", "endTick": 2713 },
  "log": { "version": 1, "gameVersion": "1.0.0", "rulesHash": "9f2c…", "opts": { … }, "actions": [[0, { … }], …] } }
```

**Synchronous checks**, which use no replay CPU:
1. Origin, encoding, size and JSON shape.
2. Name filter.
3. Season: `rulesHash` must be served and its season open.
4. Eligibility shape: `opts.ranked === true`, a ranked difficulty, no scenario or loadout, and `actions.length ≤ maxActions`.
5. Rate limits.
6. Dedupe: `logHash = hex(SHA-256(canonicalJson(log)))`, over `{ version, rulesHash, opts, count, actions }` with `opts.founderName` and `opts.founderRole` left out (server/README.md). `opts.playerId` is included, because it decides the game (§2.2): a copy re-bound to another id is a different log, and it can't take the owner's hash first.
7. Insert the row as `queued` and enqueue `{ runId, body }`, where `body` is the gzipped request as base64, about 86 KB, under the 128 KB Queues message limit. The log is never written to D1.

Responses:
- `202 { "id": "01JE…", "status": "queued", "pollAfterMs": 3000 }`
- `200 { "id", "status", "duplicate": true }` when the same player resubmits the same log, which makes retries idempotent.
- Errors use the shape `{ "error": { "code", "message" } }`:

| HTTP | code | when |
|---|---|---|
| 400 | `bad_json` / `bad_shape` | it doesn't parse, or fails the schema (types, lengths, `schema !== 1`) |
| 403 | `origin_forbidden` | an `Origin` header is present and not in the allow-list |
| 409 | `duplicate_log` | the same `logHash` was already submitted by another player |
| 413 | `too_large` | over the body limits, or `actions.length > maxActions` |
| 415 | `bad_encoding` | not gzip JSON |
| 422 | `bad_name` · `ineligible` · `unknown_version` · `season_closed` | the reason is in the code |
| 429 | `rate_limited` | comes with `Retry-After` |
| 503 | `queue_full` | `queued + verifying > maxBacklog`; comes with `Retry-After: 60` |

### 8.2 Queue and async verification
- **Consumer:** batch size 1, `max_concurrency = consumerConcurrency`, CPU limit `cpuLimitMs`.
- **Status values:** `queued → verifying → verified | rejected`. The consumer skips rows that aren't `queued`/`verifying`, which keeps it idempotent across redeliveries.
- **Steps:**
  1. Load the bundle for `rulesHash`.
  2. Run `replayRun(log.opts, log, data)`.
  3. Compare the result with the claim (§4).
  4. Write `total`, `end_tick`, `outcome`, `breakdown` and `verified_at`, or `reject_code`.
- **`reject_code` values:**
  - `replay_<code>`, from `ReplayError`: version, opts, ineligible, order, action, trailing, runaway
  - `score_mismatch`
  - `internal`, after `maxRetries` attempts and the dead-letter queue
- A run whose replay exceeds the CPU limit is retried, then rejected `internal`.
- An `internal` reject says nothing about the log, so it releases the run's dedupe hash (`log_hashes`): the player can submit the same log again, and the new run replaces the rejected row. Other rejects keep the hash.

### 8.3 Reads
- **`GET /runs/:id`** → `{ id, status, rejectCode, name, playerId, difficulty, scenario, seed, season, gameVersion, createdAt, verifiedAt, outcome, endTick, score: ScoreBreakdown | null, ranks: { alltime, weekly, daily | null } | null }`.
  - Returns 404 `not_found`. Hidden runs return 404 to everyone.
  - The client polls it every `pollAfterMs` until the status is final. The UI shows "Verifying…" and then "Verified: #12 on Hard (all-time)".
- **`GET /boards/:board?difficulty=&season=&period=&player=`**
  - `board ∈ alltime|weekly|daily`. `difficulty` is required.
  - `season` defaults to the current season number. `period` defaults to the current week or date. `player` is a public id used to fill `you`.
  - Response: `{ board, season, difficulty, period, rows: [{ rank, playerId, name, total, outcome, endTick, runId, verifiedAt }], you, players }`.
  - Errors: 400 `bad_query`, 404 `unknown_season`.
  - Cached for `boardCacheSeconds` using the Cache API, keyed by URL without `player`. The `you` row is computed separately.
- **`GET /daily`** → `{ date, seed, closesAt }`.
- **`GET /seasons`** → `[{ number, rulesHash, startedAt, closesAt }]`.

### 8.4 Rate limits, CORS
- **Rate limits:**
  - `POST /runs`:
    - `postPerIpPerMin` per IP (IPv4 address or IPv6 /64), using the Workers Rate Limiting binding keyed by `HMAC(HMAC(DAILY_SECRET, date), subject)`. The day key is derived per request and never stored. **This key is pseudonymous, not anonymous:** anyone holding `DAILY_SECRET` can re-derive a day key and brute-force an IPv4 address from it (about 2^32 HMACs). It is stored only as `runs.src_key` while a run is queued or verifying (cleared when final, or by the prune after `stuckRunHours`).
    - `postPerPlayerPerDay` per player, counted in D1 over the last 24 h; it, the per-source queued-run cap and the backlog are enforced atomically inside the insert (server/README.md)
    - the global `maxBacklog`
  - `GET`: `getPerIpPerMin`.
- **CORS:**
  - `Access-Control-Allow-Origin` echoes the origin only when it exactly matches an entry in `ALLOWED_ORIGINS`: the production domain, plus the itch.io embed origin if Q6 says yes. `http://localhost:5173` is allowed only in the `dev` environment.
  - Methods `GET, POST, OPTIONS`; headers `Content-Type, Content-Encoding`; `Max-Age: 86400`; no credentials.
  - CORS only keeps other sites' pages out. Scripts can ignore it, which is why the replay is the real defence.

## 9. D1 schema (`server/migrations/0001_init.sql`)
```sql
CREATE TABLE seasons (
  number INTEGER PRIMARY KEY, rules_hash TEXT NOT NULL UNIQUE,
  started_at INTEGER NOT NULL, closes_at INTEGER            -- epoch ms; NULL = open, no end set
);
CREATE TABLE runs (
  id TEXT PRIMARY KEY,                 -- ULID
  player_id TEXT NOT NULL, name TEXT NOT NULL,
  season INTEGER NOT NULL REFERENCES seasons(number), game_version TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('normal','hard','brutal')),
  scenario TEXT NOT NULL, seed INTEGER NOT NULL,
  log_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('queued','verifying','verified','rejected')),
  reject_code TEXT,
  total INTEGER, end_tick INTEGER, outcome TEXT, breakdown TEXT,   -- breakdown = ScoreBreakdown JSON
  week TEXT NOT NULL, daily TEXT,      -- '2026-W49'; 'YYYY-MM-DD' or NULL
  created_at INTEGER NOT NULL, verified_at INTEGER, hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX runs_alltime ON runs(season, difficulty, status, total DESC, end_tick, verified_at);
CREATE INDEX runs_weekly  ON runs(season, difficulty, week, status, total DESC, end_tick, verified_at);
CREATE INDEX runs_daily   ON runs(daily, difficulty, status, total DESC, end_tick, verified_at);
CREATE INDEX runs_player  ON runs(player_id, created_at);
```
- **Fields:** these are exactly the fields the plan lists (player id, name, breakdown, difficulty, scenario, seed, version, log hash, timestamp), plus the operational fields needed for async status, season, period keys, and sort columns copied out of `breakdown`.
- **Board query:** `ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY total DESC, end_tick, verified_at, id)`, keeping `rn = 1`. It filters `status='verified' AND hidden=0` and orders by the §6 tie-breaks.

## 10. Anti-cheat threat model
| Threat | How it is rejected |
|---|---|
| **Tampered log** (edited actions, inserted or removed entries) | The server replays it. An action invalid in that state gives `replay_action`. Unordered ticks give `replay_order`. Actions after the end give `replay_trailing`. A tampered log that is still valid is just a different game, and its replayed score is checked against the claim. |
| **Forged score** | The score is never read from the client. A claim that differs from the replay gives `score_mismatch`. Only the replayed breakdown is stored. |
| **Wrong version** | An unknown `rulesHash` gives `unknown_version`. A hash whose season is past grace gives `season_closed`. A `log.version` the bundle doesn't know gives `replay_version`. |
| **Non-neutral meta / Story / not ironman** | The request shape check gives `ineligible`. `createGame` in the bundle also throws, giving `replay_ineligible`. Neutral meta is rebuilt by the server and never trusted. |
| **Duplicate submission** | `log_hash UNIQUE`. The same player gets idempotent 200 `duplicate: true`. Another player gets 409 `duplicate_log`. Logs are never served back, so another player's log can only be copied from their machine. |
| **Oversized log** | `Content-Length` over 64 KB, streamed decompression over 256 KB, or `actions > maxActions` gives 413 before anything is queued. Schema limits cap each string at 64 characters and each id array at 400 entries. |
| **Submission flood** | Per-IP and per-player limits (429). `maxBacklog` gives 503. Replays run only in the queue at bounded concurrency, so reads and the API stay fast and cost has a ceiling. |
| **Malicious JSON** (prototype pollution, deep nesting) | The reviver rejects the dangerous keys. The sim's `isActionLike` and handler validation reject unknown shapes. Exceptions become `rejected/internal` and never a 5xx loop. |
| **Copied log** (someone else's log submitted as your own) | Under another secret: 403 `player_mismatch`, because `opts.playerId` must be the submitter's id. Re-bound to the copier's own id (optionally with an extra harmless action for a new hash): the player id keys the run's randomness after the start (§2.2), so the copy replays to a different game, giving `replay_action` or `score_mismatch`, and never the victim's score. The id is part of the dedupe hash, so a copy can't make the owner's honest submission a 409. |
| **Accepted residual risk** | A modified client that reloads saves, seed shopping, and tool-assisted or scripted play are not stopped. They cannot fake a score, only a better game, which the plan accepts. The daily HMAC seed stops anyone scouting a daily seed before its day. |

## 11. Tuning knobs
| Knob | Start | Lives in |
|---|---|---|
| `replay.logVersion` | 1 | `BALANCE.replay` |
| `replay.rankedDifficulties` | `['normal','hard','brutal']` | `BALANCE.replay` |
| `replay.maxActions` | 20,000 | `BALANCE.replay` |
| `replay.maxLogBytes` (client warning base) | 200,000 | `BALANCE.replay` |
| `replay.coalescible` | setPrice, setMarketing, setDebtPaydown, setRentedCompute | `BALANCE.replay` |
| `SIM_RULES_REV` | 3 (2 = player-keyed ranked stream, §2.2; 3 = host families in `choosePlatform`, M16) | `src/data/balance.ts` |
| `maxBodyGzBytes` / `maxBodyBytes` | 65,536 / 262,144 | `server/src/config.ts` |
| `postPerIpPerMin` / `postPerPlayerPerDay` / `getPerIpPerMin` | 5 / 30 / 120 | server config |
| `maxBacklog` | 500 | server config |
| `consumerConcurrency` / `cpuLimitMs` / `maxRetries` | 5 / 30,000 / 3 | `server/wrangler.toml` |
| `pollAfterMs` | 3,000 | server config |
| `boardPageSize` / `boardCacheSeconds` | 100 / 30 | server config |
| `dailyWindowHours` | 48 | server config |
| `seasonGraceDays` | 14 | server config |
| `pruneVerifiedDays` / `pruneRejectedDays` | 30 / 7 | server config |
| `stuckRunHours` | 6 | server config |
| `nameMin` / `nameMax` | 3 / 20 | `server/src/names.ts` (shared with UI) |

**Why some knobs are not in `balance.ts`:** server operations numbers stay out of it on purpose. Everything in `balance.ts` feeds `RULES_HASH`, so changing a rate limit there would start a new season.

## 12. Interactions
- **Reads:**
  - `createGame` and `NewGameOptions`
  - `applyAction` and `step`
  - `state.victory.score` (`score.ts`) and `state.outcome`
  - `meta.ironman`, `ironmanBroken` and `profileId` (`profile.ts`)
  - `BALANCE`, `DIFFICULTY` and `gameData`, for `RULES_HASH`
- **Writes:**
  - `GameState.replay` and `meta.ranked`
  - save v4 migration
  - `beginRun` and `checkIronmanLoad` (the ranked rules in §2.3)
  - store `dispatch*` uses `recordAction`
  - the balance harness records logs for the golden corpus
- **UI:**
  - the New Game toggle and Daily button
  - Score screen: *Submit to leaderboard*, with states verifying → verified with rank, or the rejection reason
  - Leaderboard screen: tabs for board and difficulty, your own row highlighted, a season picker
  - Settings: display name and identity export/import
- **Docs:** `CLAUDE.md`'s "No backend" rule changes to: "the sim and UI stay backend-free; `server/` only verifies and stores scores."

## 13. Test cases (sim-engineer, balance-tester, backend-engineer)
1. **Golden replay:** for every balance bot × {normal, hard, brutal} × 3 seeds, `replayRun(log.opts, log, gameData).victory.score` deep-equals the live run's score, with the same `outcome` and `outcome.tick`. Stored as `{ rulesHash, score }`. A changed score with an unchanged hash fails with "bump SIM_RULES_REV".
2. **Recording:**
   - Failed actions and `noop` are not recorded.
   - Ten `setPrice` calls on the same product in one tick become one entry, with a final state identical to the uncoalesced run.
   - `dispatchBatch` records in dispatch order.
3. **Truncation:**
   - Save at tick 520, play to 700, then load the 520 save. `replay.actions` equals the saved log, and every tick is ≤ 520.
   - Continuing to the end and replaying gives the live score.
   - A save with an out-of-order log fails `deserialize`.
4. **Ranked creation:**
   - These throw: `ranked` plus Story, a non-default scenario, a passive, or a non-default trait.
   - A ranked Normal run has `ironman = true`, `bonuses = neutralBonuses()` and `lpMult = 1`.
   - Loading behind the mark, or with a foreign profile, sets `ironmanBroken`.
5. **Profile independence:** replaying unbound (no `runId`/`profileId`) gives the same `victory.score` as the bound live run.
6. **Tamper:** each of these throws the named `ReplayError`:
   - change one action's argument → `action` or a different score
   - swap two ticks → `order`
   - append an action after `acceptBuyout` → `trailing`
   - change `opts.seed` → `opts`
7. **Size budget:** the largest corpus log is < 200,000 bytes as JSON and < 50,000 bytes gzipped (level 6).
8. **Server (Vitest with Miniflare/`wrangler dev`):**
   - A bot log is verified with a matching score.
   - `claim.total + 1` is rejected with `score_mismatch`.
   - An unknown `rulesHash` gives 422 `unknown_version`.
   - An identical resubmission gives 200 `duplicate: true`, and from another player 409.
   - A 70 KB gzipped body or a 300 KB decompressed body gives 413.
   - A sixth POST from the same IP within a minute gives 429.
   - Name filters: `"a"` (too short) and a leetspeak slur are rejected, and `"Scunthorpe Labs"` is accepted.
9. **Cross-engine:** the golden replays under Playwright Chromium, Firefox and WebKit give the same `score.total` as Node.
10. **Periods:**
    - `created_at` of Sunday 23:59:59.999 UTC falls in week N, and Monday 00:00:00 in N+1.
    - `dailySeed` is stable for a fixed secret and date, and never 0.
    - A run on yesterday's daily seed received at D+2 00:00:01 is not on the daily board.

## 14. Acceptance check (the plan's M13 check)
- The golden replay tests (13.1, 13.5, 13.9) pass.
- Bot runs replayed and verified in the Worker locally (`wrangler dev`) produce matching scores (13.8).
- A **tampered log**, a **forged score** and a **wrong version** are all rejected (13.6, 13.8).
- **Load test** (`server/scripts/burst.ts`): 50 distinct bot logs are posted in one burst from 50 player ids, with the per-IP limit raised in the `loadtest` env. All 50 get 202, all reach `verified` with matching scores within 10 minutes, and there are zero 5xx responses and zero `internal` rejections.
- The size budget (13.7) passes.
- The code-reviewer security pass on `server/` is signed off.
- `npm test && npm run typecheck && npm run lint && npm run validate:data && npm run build` all pass.
