# Silicon Ascent leaderboard server (M13)

A Cloudflare Worker with D1 and Queues that verifies ranked runs by replaying them and stores
the scores. The spec, which is the source of truth, is `docs/specs/leaderboard.md`. The game
itself stays fully offline, and submitting a run is opt-in.

```
server/
  wrangler.toml          Worker config: D1, Queues, rate limits, cron, envs (production / dev / loadtest)
  migrations/            D1 schema (0001_init.sql: seasons, runs)
  src/
    index.ts             Worker entry (fetch, queue, scheduled)
    app.ts               router, CORS, queue and cron dispatch (deps injectable for tests)
    runs.ts              POST /runs, GET /runs/:id
    reads.ts             GET /boards/:board, GET /daily, GET /seasons
    consumer.ts          queue consumer: queued -> verifying -> verified | rejected
    verify.ts            THE ONLY FILE THAT IMPORTS THE SIM (see "Switching to the real replay")
    schema.ts            request shape validation and ranked eligibility
    names.ts             display-name rules (pure; the UI can import it)
    body.ts json.ts crypto.ts periods.ts db.ts http.ts env.ts
    config.ts            every server number
  test/                  Vitest: the real app over a node:sqlite D1 stand-in
  scripts/burst.ts       load test (spec §14)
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
- Deterministic replay failures are final: `replay_<code>` or `score_mismatch`.
- Exceptions are retried up to `maxRetries`, then rejected `internal`. Anything that reaches the dead-letter queue (for example repeated CPU-limit kills) is also rejected `internal`.

**Small deviations from the spec, all deliberate:**
- **Per-player daily limit and backlog checks run after the dedupe check.** This keeps a client retry of an already-accepted log an idempotent `200 duplicate:true` instead of a 429. The per-IP limit still runs before dedupe.
- **The per-IP key is `HMAC(DAILY_SECRET, "silicon-ascent:ip:" + date + ip)`.** This is a daily-salted hash as in the spec, but keyed with the secret so it can't be brute-forced from the IPv4 space. It is never stored.
- **`Origin` is checked on every method,** not only POST: a present, non-allowed `Origin` gives 403 `origin_forbidden`. Requests with no `Origin` (curl, scripts) are allowed but get no CORS headers.
- **The daily board is keyed `(date, difficulty)` as in §6,** so `GET /boards/daily` returns `season: null`.
- **Extra reject codes:**
  - `replay_unavailable`: the stub, until the sim lands
  - `not_finished`: the replay ended with the game still running, which `replayRun` should make impossible
- **One sim bundle per deploy.** The spec's `server/bundles/<rulesHash>/sim.js` multi-bundle layout is not built yet: the Worker bundles the current `src/sim`. The `seasons` table decides which rulesHash values are accepted. `replayRun` rejects a log whose rulesHash differs from the bundle's with `replay_version`. Serving an old season during its grace period after a rules change therefore needs the multi-bundle step; it is a follow-up.

## Switching to the real replay (`server/src/verify.ts`)

Until `replayRun` is on release/v1, `verify.ts` uses `replayRunStub`. It checks that action types exist in `ACTION_TYPES` and that ticks are non-decreasing, then refuses with `replay_unavailable`, so nothing can be verified, and no forged score accepted, by accident.

To switch over, change one import and one call:
1. Add `replayRun` to the `import { ACTION_TYPES } from '../../src/sim'` line, and `ReplayOpts, ReplayLog` to the `import type` line below it.
2. In `verifySync`, replace `replayRunStub(log.opts, log, gameData)` with `replayRun(log.opts as ReplayOpts, log as unknown as ReplayLog, gameData)`.

Then delete `replayRunStub`, `StubReplayError` and `ReplayUnavailable`.

What verify.ts needs from the sim (spec §4):
- `replayRun(opts, log, data): GameState`, exported from `src/sim/index.ts`. It must check `log.rulesHash === RULES_HASH` itself.
- It throws an error with `code ∈ version | opts | ineligible | order | action | trailing | runaway`. Any object with a string `code` works, so the class name doesn't matter.
- `ReplayOpts` / `ReplayLog` types exported from `src/sim`.
- The returned state exposes `status`, `outcome` (`{kind, path | reason, tick}`) and `victory.score: ScoreBreakdown`. These already exist.

`rulesHash()` is not needed by the server, because `replayRun` does the check. The deploy steps below use `RULES_HASH` to open a season.

## Local development

```sh
cd server
npm install
cp .dev.vars.example .dev.vars          # DAILY_SECRET for local dev
npm run db:migrate:local                # applies migrations/ to the local D1 (.wrangler/state)
npx wrangler d1 execute DB --local --env dev \
  --command "INSERT INTO seasons (number, rules_hash, started_at) VALUES (1, '<RULES_HASH>', 0)"
npm run dev                             # wrangler dev --local --env dev on http://localhost:8787
```

- The `dev` environment allows CORS from `http://localhost:5173` (the Vite dev server).
- Queue consumers run locally. The cron does not fire on its own locally.

Other commands:
- `npm test`: server tests. From the root, run `npm run server:test`.
- `npm run typecheck`: Worker code (Workers types only), tests, and scripts.
- `node scripts/burst.ts --url http://127.0.0.1:8787 --n 50 --rules-hash <hash>`: load test. Run it against `npx wrangler dev --local --env loadtest`, where the per-IP limits are raised. Pass `--logs <dir>` to send real bot logs once the sim records them.

## Deploying (step by step)

You run these yourself. Nothing here has been deployed.

1. **Cloudflare account and plan.**
   - Create a Cloudflare account and subscribe to the **Workers Paid plan** (about $5/month; check current pricing).
   - A full replay needs about 2–3 s of CPU, which is far over the free plan's 10 ms limit. `wrangler.toml` sets `cpu_ms = 30000`, which only the paid plan allows.
   - Queues and D1 usage at this scale fit the paid plan's included amounts.
2. **Log in:** `cd server && npx wrangler login`.
3. **Create the database:** `npx wrangler d1 create silicon-ascent-leaderboard`.
   - Copy the printed `database_id` into `wrangler.toml`, replacing the zero UUID under the top-level `[[d1_databases]]`.
   - Also fill in `[env.dev]` if you deploy dev, and run a separate `d1 create silicon-ascent-leaderboard-loadtest` for `[env.loadtest]` if you deploy that.
4. **Create the queues:**
   ```sh
   npx wrangler queues create silicon-ascent-runs
   npx wrangler queues create silicon-ascent-runs-dlq
   ```
5. **Set the allowed origin.** Edit `ALLOWED_ORIGINS` in `[vars]` to your production game origin (exact, no trailing slash). Add the itch.io embed origin, comma-separated, if Q6 says yes.
6. **Set the secret.** Run `npx wrangler secret put DAILY_SECRET` and paste a long random string, for example from `openssl rand -base64 48`. Changing it later changes future daily seeds and resets IP rate-limit keys.
7. **Apply migrations:** `npx wrangler d1 migrations apply DB --remote`.
8. **Open the first season** with the game's `RULES_HASH` (16 hex characters from `src/sim`):
   ```sh
   npx wrangler d1 execute DB --remote --command \
     "INSERT INTO seasons (number, rules_hash, started_at) VALUES (1, '<RULES_HASH>', unixepoch()*1000)"
   ```
9. **Deploy:** `npx wrangler deploy`. Note the `*.workers.dev` URL, or add a custom domain route in the dashboard.
10. **Smoke test:**
    - `curl https://<worker>/seasons` lists the season.
    - `curl https://<worker>/daily` returns today's seed.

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

**Notes:**
- The Workers Rate Limiting binding is per Cloudflare location and eventually consistent, so the per-IP limit is approximate by design. The per-player limit (D1) and the backlog cap are exact.
- `wrangler.toml` numbers that Cloudflare reads (rate limits, queue consumer settings, `cpu_ms`) mirror `src/config.ts`. `test/wrangler-config.test.ts` fails if they drift apart.
