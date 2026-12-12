# Silicon Ascent leaderboard server (M13)

A Cloudflare Worker with D1 and Queues that verifies ranked runs by replaying them and stores
the scores. The spec, which is the source of truth, is `docs/specs/leaderboard.md`. The game
itself stays fully offline, and submitting a run is opt-in.

```
server/
  wrangler.toml          Worker config: D1, Queues, rate limits, cron, envs (production / dev / loadtest)
  migrations/            D1 schema (0001_init.sql: seasons, runs; 0002_security.sql: log_hashes, runs.src_key)
  src/
    index.ts             Worker entry (fetch, queue, scheduled)
    app.ts               router, CORS, queue and cron dispatch (deps injectable for tests)
    runs.ts              POST /runs, GET /runs/:id
    reads.ts             GET /boards/:board, GET /daily, GET /seasons
    consumer.ts          queue consumer: queued -> verifying -> verified | rejected
    verify.ts            THE ONLY FILE THAT IMPORTS THE SIM (see "Verification")
    schema.ts            request shape validation and ranked eligibility
    names.ts             display-name rules (pure; shared with the UI: src/ui/leaderboard/names.ts)
    identity.ts          playerId = base64url(SHA-256(secret)[0..16]) (pure; shared with the UI)
    ip.ts                rate-limit subject: IPv4 address or IPv6 /64
    privacy.ts           admin-only privacy SQL (hide / delete a player's runs)
    body.ts json.ts crypto.ts periods.ts db.ts http.ts env.ts
    config.ts            every server number
  test/                  Vitest: the real app over a node:sqlite D1 stand-in
  scripts/burst.ts       load test (spec §14)
  scripts/bot-logs.ts    writes finished ranked bot games as { secret, claim, log } files for burst.ts
  scripts/privacy.ts     prints the wrangler command for a privacy request (see "Privacy requests")
  scripts/replay-cpu.ts  builds a worst-case log within the limits and times its verification
```

## Dependencies (devDependencies of server/ only; none added to the root)

- `wrangler` 4.171: Cloudflare's CLI. It runs `wrangler dev --local` (workerd with local D1, Queues and rate limits), applies D1 migrations, and deploys. The Workers platform requires it.
- `@cloudflare/workers-types` 5.20261203: type definitions for the Workers runtime (D1Database, Queue, ExportedHandler, Cache API), so server/ typechecks against the real runtime and not the DOM.
- `vitest` 5.1.2: the test runner, at the same version as the root, so server/ is self-contained. `@cloudflare/vitest-pool-workers` was not used because its latest release (0.23) requires vitest ^4, while the root is on vitest 5.
- `typescript` ~5.9.3: the compiler for `npm run typecheck`, at the same version as the root.
- `@types/node` 22.20.7: Node types for the tests (`node:sqlite`, the D1 stand-in) and `scripts/burst.ts` only. The Worker's own tsconfig does not include them, so Worker code can't silently use Node APIs.

The tests need no SQLite package: they use Node's built-in `node:sqlite` (Node ≥ 22.13; the repo needs ≥ 22.22).

## Design choices

**Cloudflare Queues for async verification, not `waitUntil`.** Queues work in `wrangler dev --local`, which was checked in this container: 50 POSTs in one burst all went through the local queue and consumer with zero 5xx. Queues also give the spec's bounded concurrency (`max_concurrency`), retries and a dead-letter queue without extra code, and a replay never runs inside an API request. In tests, the consumer handler is called directly with a fake queue that honours `retry()`.

**Test approach: plain Vitest against the real handler.** The tests use a D1 stand-in on Node's built-in SQLite (`test/d1.ts`), which is the same engine D1 runs, so every query, window function and constraint is exercised for real. Queue, rate-limit bindings, clock and verifier are injected fakes. This runs in about 2 s with no extra dependency. `wrangler dev --local` is used for the end-to-end check (below).

**Statuses and reject codes.**
- A run's status goes `queued → verifying → verified | rejected`. The consumer skips runs that are already final, so redeliveries are idempotent.
- Verification is deterministic, so its result is always final: `replay_<code>` (every `ReplayError` code), `ironman_broken`, `score_mismatch`, or `internal` when the sim throws or the queued job is corrupt. A sim exception is never retried: it would throw again.
- Only infrastructure failures (D1 reads and writes in the consumer) are retried, up to `maxRetries`; after that the message goes to the dead-letter queue, which rejects the run `internal`. A Worker killed by the CPU limit is redelivered by the queue the same way and ends in the dead-letter queue.

**Small deviations from the spec, all deliberate:**
- **The per-IP limit runs first,** before the body is read or decompressed, so a limited source costs only an HMAC.
- **Per-player daily limit, per-source queue cap and backlog checks run after the dedupe check.** This keeps a client retry of an already-accepted log an idempotent `200 duplicate:true` instead of a 429.
- **The per-IP key is `HMAC(dayKey, "silicon-ascent:ip:" + subject)` with `dayKey = HMAC(DAILY_SECRET, "silicon-ascent:ip-day:" + date)`,** where the subject is the IPv4 address or the IPv6 **/64** (`src/ip.ts`; IPv4-mapped IPv6 counts as IPv4). One IPv6 subscriber usually holds a whole /64, so per-address limits would be no limit. The day key is derived per request and never stored or logged, so keys can't be linked across days and a leaked day key exposes only that day. **This is pseudonymous, not anonymous:** anyone who holds `DAILY_SECRET` (the operator, or whoever steals it) can re-derive any day's key and brute-force an IPv4 address out of a key in about 2^32 HMACs (minutes on one machine); IPv6 /64s are harder but their allocated space is far smaller than 2^64. Without the secret the key can't be reversed. The only stored copy is `runs.src_key`, which exists while a run is queued or verifying and is cleared when it becomes final (or by the prune after `stuckRunHours`), so the window to reverse a stored key is minutes, at most hours.
- **Per-source cap on queued runs** (`maxQueuedPerIp` = 10, 429 above it), so one source can't fill the global `maxBacklog`. It needs a count, so the same HMAC key is stored in `runs.src_key` while a run is queued or verifying and set to NULL when it becomes final. That is the only trace of an address in D1: a daily-keyed HMAC (pseudonymous, see above), normally kept for seconds to minutes. The loadtest env raises it with the `MAX_QUEUED_PER_IP` var.
- **The caps are atomic.** The per-player daily limit, the per-source cap and the backlog are counted first (for the specific 429/503 answer), and then enforced again inside the insert itself: `INSERT INTO runs … SELECT … WHERE (count) < cap AND …`, with the `log_hashes` row inserted in the same batch only if the run went in. A concurrent burst can't all pass the counts and then all insert; a request that loses the race gets the same 429 or 503.
- **Stuck runs.** A run still `queued` or `verifying` `stuckRunHours` (6) after it was received (a lost queue message, or a consumer that died between steps) is rejected `internal` by the daily prune, which clears its `src_key` so it stops counting against the caps.
- **An `internal` reject releases the dedupe hash.** `internal` (dead-letter queue, infrastructure error past `maxRetries`, a sim exception, a corrupt job, a stuck run) says nothing about the log, so its `log_hashes` row is deleted and the player can submit the same log again; the new submission replaces the internal-rejected row. Every other reject keeps its hash (the same log is a duplicate).
- **Ranked runs are bound to the player.** `createGame` requires `opts.playerId` for ranked runs and records it in `replay.opts`; POST /runs answers **403 `player_mismatch`** when it differs from the id derived from the submitter's `playerSecret`. The id is `base64url(SHA-256(secret)[0..16])` as in §7, with no server key, so the client computes the same id (`src/identity.ts`, imported by `src/ui/leaderboard/identity.ts`). A shared log can't simply be resubmitted under another secret. The id is also load-bearing in the game itself: for ranked runs, `createGame` keys the RNG stream the run continues with (after the start is built) by the player id (spec §2.2, `SIM_RULES_REV` 2), so a log re-bound to another id replays to a different game and fails (`replay_action`, or `score_mismatch`).
- **Dedupe hash** = `SHA-256(canonicalJson({ version, rulesHash, opts, count, actions }))` where `opts` leaves out `founderName` and `founderRole` (`gameVersion` and `cursor` are left out too). Editing the free-text fields therefore doesn't make a "new" log. `playerId` is included, because it decides the game: a copy re-bound to another id is a different log that fails its replay, and it can't take the owner's hash first and turn the owner's honest submission into a 409.
- **Dedupe hashes outlive the runs.** Accepted hashes go into `log_hashes` (hash and timestamp only, no player data) in the same transaction as the run, and are kept `logHashRetentionDays` (400), longer than both prune windows. A pruned run's log is still a 409 `duplicate_log`.
- **The queue message carries `{ runId, playerId, job }`,** where `job` is the gzipped `{ claim, log }`. The player secret and the name never enter the queue. The consumer re-checks the job's shape and that `log.opts.playerId` equals the message's `playerId`.
- **`gameVersion`** must match `/^[0-9A-Za-z.+-]{1,32}$/`; it is otherwise informational (seasons key on the rules hash) and stored.
- **`Origin` is checked on every method,** not only POST: a present, non-allowed `Origin` gives 403 `origin_forbidden`. Requests with no `Origin` (curl, scripts) are allowed but get no CORS headers.
- **The daily board is keyed `(date, difficulty)` as in §6,** so `GET /boards/daily` returns `season: null`.
- **Extra reject codes:**
  - `ironman_broken`: the replayed state has `meta.ironmanBroken` (the spec doesn't name a code for this)
  - `not_finished`: the replay ended without a score, which `replayRun` should make impossible
- **Response headers.** Every response carries `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'` and `Referrer-Policy: no-referrer`. CORS also sends `Access-Control-Expose-Headers: Retry-After`, so the browser client can read it.
- **Board cache key** is built only from the board, difficulty, season and period (defaults resolved), never from the request URL, so extra query parameters can't bust the cache.
- **Name normalisation.** Reserved names and the whole-token profanity list are compared after lowercasing, mapping leetspeak digits to letters and dropping separators (`Adm1n`, `a.d.m.i.n`, `Silicon_Ascent`, `f.u.c.k` are all caught). Tokens are also split on `_ . -`.
- **`DAILY_SECRET`** must be set and at least 32 bytes; otherwise every request gets a generic 503 (`Service unavailable`) and the Worker logs the detail, `FATAL CONFIG: DAILY_SECRET ...`.
- **Pruning and hidden runs.** A run only counts as "beating" another run when it is visible: hiding a player's best (moderation) never causes their remaining visible runs to be pruned.
- **One sim bundle per deploy.** The spec's `server/bundles/<rulesHash>/sim.js` multi-bundle layout is not built yet: the Worker bundles the current `src/sim`. The `seasons` table decides which rulesHash values are accepted. `replayRun` rejects a log whose rulesHash differs from the bundle's with `replay_version`. Serving an old season during its grace period after a rules change therefore needs the multi-bundle step; it is a follow-up.

## Verification (`server/src/verify.ts`)

`verifyRun(submission)` is the only code that touches the sim. It:
1. checks the log with the sim's `isReplayLog` (`replay_malformed` if not). The consumer has already checked the job shape and that the log is bound to the submitter's player id
2. requires `log.opts.ranked === true` (`replay_ineligible`; POST /runs already refuses unranked logs with 422)
3. runs `replayRun(log.opts, log, gameData)` with no `endTick`, so the game plays to its end. `replayRun` never throws for a bad log, and each `ReplayError` code becomes `replay_<code>`: version (log version or rulesHash), opts, ineligible, malformed, order, action, trailing, endTick, runaway
4. rejects a final state with `meta.ironmanBroken` (`ironman_broken`)
5. returns `scoreClaimOf(state)` and `state.victory.score`

The consumer then compares total, outcome key and end tick with the claim, the same rule as the sim's `claimMatches`.

Limits use the sim's own rules (`BALANCE.replay`): `log.count ≤ maxActions` (413 otherwise), ranked difficulties, seed range and founder-name length. They are re-exported from verify.ts as `REPLAY_RULES`, so no other server file imports the sim.

Replay work is bounded by the log itself: `replayRun` rejects `count > maxActions` before replaying and aborts `replay_malformed` as soon as the stream holds more actions than `count`. Raw actions in the stream are parsed with a reviver that rejects `__proto__`, `constructor` and `prototype` keys.

**Replay CPU time** (busiest ranked bot logs: full length, 3,400–3,500 ticks, 42–48k actions, about 155–175 KB JSON and 35 KB gzipped):

| Where | Full-length replay | Short run (126 ticks) |
|---|---|---|
| Node 22 (`verifyRun`) | 1.8–3.2 s | about 25 ms |
| `wrangler dev --local` (workerd), queue consumer | 2.4 s cold, 0.7–1.5 s warm | 17 ms |

This matches the plan's assumption of about 2–3 s, which is why the paid plan and `cpu_ms = 30000` are needed.

**Worst case within the limits** (`npx tsx server/scripts/replay-cpu.ts`, Node 22): the busiest bot's full game (400 staff, which is the roster cap, and up to 191 products) padded with the most expensive action per encoded character found, `setCrunch` on all staff toggled on and off (about 3 characters and 50 µs each at 400 staff), into every tick from 2000 on. The result is 76,362 actions, a 259,734 B body (cap 262,144) and 36,393 B gzipped. It verifies in **3.1–3.3 s**, against 1.9–2.2 s unpadded. Even if the whole 256 KB body were that padding at 400 staff, the bound is roughly 4.5 s of actions plus about 1 ms per tick for 3,500 ticks, under 10 s. That is about a third of the 30 s `cpu_ms` limit, so no extra per-replay work budget was added. A replay that did hit the limit would be redelivered and end `internal` through the dead-letter queue.

## Local development

```sh
cd server
npm install
cp .dev.vars.example .dev.vars          # DAILY_SECRET for local dev (at least 32 bytes)
npm run db:migrate:local                # applies migrations/ to the local D1 (.wrangler/state)
npx wrangler d1 execute DB --local --env dev \
  --command "INSERT INTO seasons (number, rules_hash, started_at) VALUES (1, '<RULES_HASH>', 0)"
# <RULES_HASH>: the rulesHash field of any log the game writes, or from the repo root:
#   npx tsx -e "import { rulesHash } from './src/sim'; console.log(rulesHash())"
npm run dev                             # wrangler dev --local --env dev on http://localhost:8787
```

- The `dev` environment allows CORS from `http://localhost:5173` (the Vite dev server).
- Queue consumers run locally. The cron does not fire on its own locally.

**Live end-to-end test (opt-in, no mocks).** From the repo root, `npm run test:e2e:live` (with
`PLAYWRIGHT_CHROMIUM=<path>` if Playwright's own Chromium is not installed) runs `e2e/live/leaderboard.live.spec.ts`
via `playwright.live.config.ts`. `e2e/live/worker.ts` wipes a local D1 in `$TMPDIR/silicon-ascent-live-<port>`, applies
the migrations, opens season 1 for the current `rulesHash()`, and starts `wrangler dev --local --env dev` on port 5600
with `ALLOWED_ORIGINS` set to the game's origin and a throwaway `DAILY_SECRET` (no `.dev.vars` needed). Vite serves the
game on port 5610 with `VITE_LEADERBOARD_URL` pointing at the Worker. Ports: `LIVE_WORKER_PORT`, `LIVE_GAME_PORT`. The
test loads a finished ranked bot game (naive bot, seed 4, a Normal victory with about 3,800 actions) bound to the stored
identity, sets a display name, submits from the Score screen, waits for "Verified: #1 …", and finds the highlighted row
on the Leaderboard screen. It then posts tampered submissions straight to the API: an inflated claim for the same log
(200 duplicate of the verified run), the log under another identity (403 `player_mismatch`), a forged score on another
valid log (rejected `score_mismatch`), and the winning log with an edited seed (rejected `replay_action`). It is not part
of `npm run test:e2e`.

Other commands:
- `npm test`: server tests. From the root, run `npm run server:test`.
- `npm run typecheck`: Worker code (Workers types only), tests, and scripts.
- Load test (spec §14), against `npx wrangler dev --local --env loadtest`, where the per-IP limits are raised:
  ```sh
  npx tsx server/scripts/bot-logs.ts --out /tmp/bot-logs --n 50 --bot naive   # from the repo root
  node scripts/burst.ts --url http://127.0.0.1:8787 --logs /tmp/bot-logs --n 50
  ```
  Without `--logs`, burst.ts sends synthetic logs that only exercise the pipeline; they end `rejected`.

  Last local result: 50 distinct ranked naive-bot logs (126 to 3,495 ticks), one burst, 50 × 202, all 50 `verified` in 14 s, zero 5xx, zero `internal`. Consumer time was 12.1 s in total (median 74 ms, max 1.8 s). The local queue runs the consumer about one message at a time.

## Deploying (step by step)

You run these yourself. Nothing here has been deployed.

1. **Cloudflare account and plan.**
   - Create a Cloudflare account and subscribe to the **Workers Paid plan** (about $5/month; check current pricing).
   - A full replay needs about 2–3 s of CPU, which is far over the free plan's 10 ms limit. `wrangler.toml` sets `cpu_ms = 30000`, which only the paid plan allows.
   - Queues and D1 usage at this scale fit the paid plan's included amounts.
2. **Log in:** `cd server && npx wrangler login`.
3. **Create the database:** `npx wrangler d1 create silicon-ascent-leaderboard`.
   - Copy the printed `database_id` into `wrangler.toml`, replacing the zero UUID under the top-level `[[d1_databases]]`.
   - If you deploy dev, run `npx wrangler d1 create silicon-ascent-leaderboard-dev` and put its id under `[env.dev]`. Dev has its own database and queues, so it can never touch production data.
   - **Never deploy the `loadtest` env.** It raises the per-IP limits and the queued-run cap to 1,000 and exists only for `wrangler dev --local --env loadtest`.
4. **Create the queues:**
   ```sh
   npx wrangler queues create silicon-ascent-runs
   npx wrangler queues create silicon-ascent-runs-dlq
   # only if you deploy dev:
   npx wrangler queues create silicon-ascent-runs-dev
   npx wrangler queues create silicon-ascent-runs-dev-dlq
   ```
5. **Set the allowed origins.** Edit `ALLOWED_ORIGINS` in `[vars]` (exact origins, comma-separated, no trailing slash, no wildcards). See "CORS origins for Pages and itch.io" below for the full list. Commit the change: the deploy workflow (`.github/workflows/deploy.yml`) refuses to deploy while it still says `example.com`.
6. **Set the secret.** Run `npx wrangler secret put DAILY_SECRET` and paste a long random string, for example from `openssl rand -base64 48`. It must be at least 32 bytes: with no secret or a shorter one, the Worker answers every request with 503 and logs `FATAL CONFIG: DAILY_SECRET ...`. Changing it later changes future daily seeds and resets IP rate-limit keys.
7. **Apply migrations:** `npx wrangler d1 migrations apply DB --remote` (0001 and 0002).
8. **Open the first season** with the game's `RULES_HASH` (16 hex characters from `src/sim`):
   ```sh
   npx wrangler d1 execute DB --remote --command \
     "INSERT INTO seasons (number, rules_hash, started_at) VALUES (1, '<RULES_HASH>', unixepoch()*1000)"
   ```
9. **Deploy:** `npx wrangler deploy`. Production is served on `https://silicon-ascent-leaderboard.<your-subdomain>.workers.dev` (`workers_dev = true`, no custom domain); point the game's `VITE_LEADERBOARD_URL` at it. If you add a custom domain (or a `routes` entry) later, set `workers_dev = false`.
10. **Smoke test:**
    - `curl https://<worker>/seasons` lists the season.
    - `curl https://<worker>/daily` returns today's seed.

**Deploying from GitHub Actions.** Steps 1–8 are one-time. After that, `.github/workflows/deploy.yml` applies new
migrations (`wrangler d1 migrations apply DB --remote`) and runs `wrangler deploy` on every push to `main`, using the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets. It only ever deploys the top-level
(production) config, never `--env dev` or `--env loadtest`. `DAILY_SECRET` is not in the workflow: set it once with
`wrangler secret put` (step 6); deploys keep it. The full launch checklist is `docs/RELEASE.md`.

### CORS origins for Pages and itch.io

The Worker matches the request's `Origin` header exactly against `ALLOWED_ORIGINS` (`src/http.ts`): no wildcards, no
trailing slash, scheme included. A non-matching `Origin` gets 403 `origin_forbidden`. The production list is:

```toml
ALLOWED_ORIGINS = "https://<project>.pages.dev,https://<your-domain>,https://html-classic.itch.zone"
```

- **Cloudflare Pages:** `https://<project>.pages.dev`, where `<project>` is the Pages project name (Pages may add a
  suffix if the name is taken: copy the exact URL from the Pages dashboard). Add your custom domain too if you attach
  one (`https://silicon-ascent.example.com`, and the `www.` variant if you serve both). Preview deployments
  (`https://<hash>.<project>.pages.dev`) are deliberately not allowed: the leaderboard fails there with
  `origin_forbidden`, which is fine for previews.
- **itch.io:** an HTML5 game on itch runs in an iframe whose page is served from **`https://html-classic.itch.zone`**
  (`/html/<upload-id>/index.html`), so that is the `Origin` the game's requests carry. The game page itself,
  `https://<user>.itch.io/<game>`, is only the parent frame and is **not** the origin of the game's requests, so it
  doesn't need to be listed.
  - **Verify** after the first itch upload: this comes from itch.io community and staff forum posts, not from the
    official docs (itch.io was unreachable from the environment this was written in). Open the game on itch, open
    DevTools, Network, and read the `Origin` request header of a call to the Worker (e.g. `GET /seasons`). If it
    differs (itch staff have said HTML5 hosting may eventually move to a different `itch.zone` host, with notice),
    add that exact origin and redeploy.
  - If the header reads `Origin: null`, the iframe is sandboxed without `allow-same-origin`. Don't add `null` to the
    list (any sandboxed page anywhere sends it); report it instead.
  - `html-classic.itch.zone` is shared by every HTML5 game on itch, so any itch game could call the Worker from a
    browser. That's acceptable: CORS is not authentication here, and the rate limits and replay verification apply
    to every caller.
- For local development, `[env.dev]` already allows `http://localhost:5173`.

**When the rules change (a new season):** deploy the new bundle, then close the old season after the grace period (`seasonGraceDays` = 14) and open the new one:
```sh
npx wrangler d1 execute DB --remote --command \
  "UPDATE seasons SET closes_at = unixepoch()*1000 + 14*86400000 WHERE closes_at IS NULL; \
   INSERT INTO seasons (number, rules_hash, started_at) \
   VALUES ((SELECT MAX(number)+1 FROM seasons), '<NEW_RULES_HASH>', unixepoch()*1000)"
```

**Moderation** (spec §7) hides a run from every board and from `GET /runs/:id`:
```sh
npx wrangler d1 execute DB --remote --command "UPDATE runs SET hidden = 1 WHERE id = '<runId>'"
```

**Privacy requests** (admin only; there is no API for this). A player finds their public id in Settings, Leaderboard (or on any of their board rows). To hide all their runs (reversible with `hidden = 0`) or delete them for good:
```sh
npx tsx server/scripts/privacy.ts --player <playerId> --mode hide --remote     # from the repo root
npx tsx server/scripts/privacy.ts --player <playerId> --mode delete --remote
```
The script only validates the id (exactly 22 base64url characters, so nothing can be injected) and prints the command to run from `server/`, for example:
```sh
npx wrangler d1 execute DB --remote --command "DELETE FROM runs WHERE player_id = '<playerId>'"
```
`log_hashes` holds no player data (a hash of the log without the player id, and a timestamp), so it is kept and the deleted runs can't be posted again. The daily prune ignores hidden runs when it decides whether another run of the same player is beaten.

**Notes:**
- The Workers Rate Limiting binding is per Cloudflare location and eventually consistent, so the per-IP limit is approximate by design. The per-player limit, the per-source queued-run cap and the backlog cap are enforced atomically in D1 at insert time.
- The `dev` environment has its own rate-limit `namespace_id`s (7305, 7306), so dev traffic never shares counters with production (7301, 7302) or loadtest (7303, 7304).
- `wrangler.toml` numbers that Cloudflare reads (rate limits, queue consumer settings, `cpu_ms`) mirror `src/config.ts`. `test/wrangler-config.test.ts` fails if they drift apart.

## Recommended follow-up: Turnstile for new player ids

Player ids cost nothing to make, so the per-player daily limit only slows down someone who uses one id. A flood
from many fresh ids is still limited per source (per-IP rate, the per-source queued-run cap and the global
backlog), but a botnet or a large IPv6 allocation spread over many /64s gets around those too. The recommended
next step is **Cloudflare Turnstile on a player id's first submission**: the client shows the Turnstile widget
when an id submits for the first time, sends the token with the run, and the Worker checks it with the siteverify
API before accepting a run from an id it has not seen. Known ids skip the challenge, so regular players see it once
per browser. This is not implemented: it needs a Turnstile site key and secret from your Cloudflare account, the
production domain, and a small client change (the widget on the Score screen).

## Accepted residual risks (security review M13)

- **Rate-limit and cap bypasses we accept** (second review):
  - **IPv6 /48 rotation.** The per-IP limit and the per-source cap count per IPv6 /64. Many ISPs and hosting
    providers hand out a /48 or /56, which holds 65,536 or 256 /64s, so one holder can rotate keys. Folding to /48
    would put unrelated subscribers of some ISPs behind one key. The per-player limit and the global backlog still
    apply; Turnstile (below) is the real fix.
  - **Salt rotation at midnight UTC.** The source key changes with the date, so a source's per-IP window and its
    queued-run count start fresh at 00:00 UTC. At most one extra burst of `postPerIpPerMin` and `maxQueuedPerIp` per
    day.
  - **Eventual consistency of the Rate Limiting binding.** It counts per Cloudflare location and is eventually
    consistent, so a burst spread over locations (or within the propagation delay) can exceed `postPerIpPerMin`. The
    D1-backed caps (per player, per source, backlog) are exact.
- **`src_key` is pseudonymous** (see "The per-IP key" above): the operator can reverse a stored key while it exists.
  - **Stream grinding.** Ranked randomness after the opening is keyed by the player id, so a player can mint many secrets, pre-simulate each id's stream offline and keep the luckiest. This cannot copy another player's log, and every submission still pays the per-IP and per-player limits; it is inherent to per-player streams.

- **Copied inputs (fixed in the second review).** A ranked run's randomness after the start is keyed by its player
  id (spec §2.2), so someone holding another player's log can no longer re-bind it to their own id, with or without
  an extra harmless action: it replays to a different game and is rejected (`replay_action` for every bot log
  tested, else `score_mismatch`). What remains is the same class as the spec's accepted "tool-assisted play": a
  copier can replay the victim's *decisions* in their own (different) game, which at best verifies a different,
  usually far worse score. The daily board keeps the same opening for everyone on the seed; only the luck after it
  is personal (spec §2.2, "Daily board decision").
