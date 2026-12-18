# Launch checklist (M14)

## Chosen setup (2026-12-13): GitHub Pages, free

The game is published from this repository with GitHub Pages at **https://cfrancis03.github.io/silicon-ascent/**
by `.github/workflows/github-pages.yml` (on every push to `main`, or Actions → GitHub Pages → Run workflow). No
Cloudflare account and no cost. The online leaderboard stays hidden (no `VITE_LEADERBOARD_URL`); everything else,
saves included, works in the browser. One-time steps:

- [ ] Make the repository public (Settings → General → Danger Zone → Change visibility). Commit authors and
      e-mail addresses in the history become public too.
- [ ] Settings → Pages → Build and deployment → Source: **GitHub Actions**.
- [ ] Actions → GitHub Pages → Run workflow (or push to `main`), then open the URL above. The `github-pages`
      environment on the repo page links to it.
- [ ] Smoke test it in Chrome, Firefox and Safari (section 9 below, minus the leaderboard items).
- Optional later: the leaderboard can still be added with the Cloudflare Worker (sections 1–3, 5 and 10 below);
  `https://cfrancis03.github.io` is already in `ALLOWED_ORIGINS`. Set the `VITE_LEADERBOARD_URL` variable and re-run
  the GitHub Pages workflow. The Cloudflare `Deploy` workflow keeps skipping itself until its secrets exist.

The rest of this file is the original Cloudflare Pages + Worker + itch.io plan. **No itch.io page (decided 2026-12-18):**
skip the itch steps; `npm run build:itch` and the itch deploy job stay in the repo, unused.

What you do, in order, to put Silicon Ascent online: the static game on **Cloudflare Pages**, the leaderboard
**Worker + D1** on the same Cloudflare account, and an **itch.io** HTML5 page. Nothing has been deployed by the
agents; every step below runs from your own accounts.

Pieces in the repo:

| What | Where |
|---|---|
| CI (tests, typecheck, lint, data checks, build, server tests, Playwright) on every PR and on pushes to `main` / `release/v1` | `.github/workflows/ci.yml` |
| Deploy on push to `main` (Worker + D1 migrations, then Pages), plus a manual itch.io upload | `.github/workflows/deploy.yml` |
| itch.io package (`dist-itch.zip`, index.html at the root, relative asset paths) | `npm run build:itch` |
| Worker deploy details, CORS origins | `server/README.md` ("Deploying", "CORS origins for Pages and itch.io") |

The deploy workflow is green and does nothing until the secrets below exist: each job is skipped with a notice that
says what is missing.

---

## 1. Cloudflare account and plan

- [ ] Create a Cloudflare account (or use your existing one).
- [ ] Subscribe to the **Workers Paid** plan (about $5/month; check current pricing). Replay verification needs 2–3 s
      of CPU per run and `server/wrangler.toml` sets `cpu_ms = 30000`, which the free plan doesn't allow.
- [ ] Note your **Account ID** (dashboard, Workers & Pages, right-hand side).
- [ ] Locally: `cd server && npm ci && npx wrangler login`.

## 2. D1 database, queues, secret (one-time, from your machine)

Full detail in `server/README.md`, "Deploying", steps 3–8. In short, from `server/`:

- [ ] `npx wrangler d1 create silicon-ascent-leaderboard`, then paste the printed `database_id` into the **top-level**
      `[[d1_databases]]` of `server/wrangler.toml`, replacing the zero UUID. (The id isn't secret; commit it. The
      deploy workflow refuses to deploy the Worker while the zero UUID is still there.)
- [ ] `npx wrangler queues create silicon-ascent-runs` and `npx wrangler queues create silicon-ascent-runs-dlq`.
- [ ] Decide the production origins and set `ALLOWED_ORIGINS` in `[vars]` (see section 4 for the Pages name):
      `https://<project>.pages.dev`, your custom domain if any, and `https://html-classic.itch.zone` for itch.io.
      Commit it. The deploy workflow refuses to deploy while it still says `example.com`.
- [ ] `npx wrangler secret put DAILY_SECRET` with a long random value (`openssl rand -base64 48`; at least 32 bytes).
      Keep a copy in your password manager. Deploys never touch it.
- [ ] `npx wrangler d1 migrations apply DB --remote`.
- [ ] Open season 1 with the game's rules hash (from the repo root:
      `npx tsx -e "import { rulesHash } from './src/sim'; console.log(rulesHash())"`), then from `server/`:
      `npx wrangler d1 execute DB --remote --command "INSERT INTO seasons (number, rules_hash, started_at) VALUES (1, '<RULES_HASH>', unixepoch()*1000)"`.
- [ ] **Never** deploy `--env loadtest` (it removes the flood protection). The workflow never passes `--env`.

## 3. The Worker's URL

**Chosen setup: no custom domain.** `server/wrangler.toml` already has `workers_dev = true` (dev and loadtest opt
out) and `ALLOWED_ORIGINS` (GitHub Pages, Cloudflare Pages and itch.io origins). After the first
`wrangler deploy`, the Worker's URL is `https://silicon-ascent-leaderboard.<your-subdomain>.workers.dev` (wrangler
prints it; the subdomain is under Workers & Pages, Account details). Use that as `VITE_LEADERBOARD_URL` and skip the
items below. Running cost: Workers Paid only (about $5/month).

The alternatives, if you add a domain later (then set `workers_dev = false`):

- [ ] Either add a **custom domain** for the Worker in the dashboard (Workers & Pages, the Worker, Settings, Domains &
      Routes), e.g. `api.your-domain.com` (needs the domain on Cloudflare), or add a `routes` entry to
      `server/wrangler.toml`.
- [ ] This URL (no trailing slash) is `VITE_LEADERBOARD_URL` below.

## 4. Cloudflare Pages project

- [ ] Create the project once, as a **Direct Upload** project (GitHub Actions uploads the build; don't connect the Git
      integration, or Cloudflare builds it a second time):
      `npx wrangler pages project create <project> --production-branch main` (from `server/`, where wrangler is
      installed), or in the dashboard: Workers & Pages, Create, Pages, Upload assets.
- [ ] Note the exact `https://<project>.pages.dev` URL Cloudflare gives you and make sure it is in `ALLOWED_ORIGINS`.
- [ ] Optional: attach a custom domain (Pages project, Custom domains), and add it to `ALLOWED_ORIGINS` too.
- The build uses relative asset paths (`base: './'`), so it works at the domain root and under any subpath.

## 5. GitHub secrets and variables

Repository, Settings, Secrets and variables, Actions.

- [ ] Create a Cloudflare **API token** (My Profile, API Tokens, Create token). Start from the "Edit Cloudflare
      Workers" template and add **D1: Edit**, **Cloudflare Pages: Edit** and **Queues: Edit** (account level).
      Limit it to your account. *(Verify: if the first deploy fails with an authentication error, the log names the
      missing permission.)*
- [ ] **Secrets:**
  - `CLOUDFLARE_API_TOKEN`: the token above
  - `CLOUDFLARE_ACCOUNT_ID`: your account id
  - `BUTLER_API_KEY` *(optional, itch upload from CI; section 8)*
- [ ] **Variables:**
  - `CF_PAGES_PROJECT`: the Pages project name
  - `VITE_LEADERBOARD_URL`: the Worker URL from section 3, no trailing slash. Without it the game ships with the
    leaderboard hidden.
  - `VITE_SUPPORT_URL`: leave unset for now (section 11)
  - `SITE_URL`: your Pages URL (e.g. `https://<project>.pages.dev` or your custom domain). **Set it for Pages**: without it link previews (Twitter/X, Facebook, Slack) show no image, and the Deploy run warns. It must be a plain `https://` URL. When set, the Pages build uses an absolute `og:image`; itch keeps the relative one.
  - `VITE_CONTACT_URL`: optional https or mailto link shown in Help → Privacy for deletion requests (otherwise it says "see the game's page").
  - `ITCH_TARGET` *(optional)*: `<itch-user>/<game-slug>:html5`

## 6. First deploy

- [ ] Merge `release/v1` into `main` through a PR, with CI green. (Never push straight to `main`.)
- [ ] The push to `main` runs **Deploy**: `gate` (checks configuration), then `worker` (server tests, typecheck,
      `wrangler d1 migrations apply DB --remote`, `wrangler deploy`), then `pages` (tests, build with
      `VITE_LEADERBOARD_URL`, `wrangler pages deploy dist --branch main`).
- [ ] If a job shows as skipped, open the `gate` job's log: it says which secret, variable or placeholder is missing.
- [ ] Re-run any time from Actions, Deploy, Run workflow (tick or untick Worker / Pages / itch). Run it **from
      `main`**: from any other branch the Worker and itch jobs are skipped and Pages makes only a preview deployment.
- [ ] `VITE_LEADERBOARD_URL`, `VITE_SUPPORT_URL`, `VITE_CONTACT_URL` are baked in at build time: after changing one,
      re-run Deploy (and rebuild the itch zip, section 7).
- [ ] Worker smoke check: `curl https://<worker>/seasons` lists season 1; `curl https://<worker>/daily` returns a seed.
- [ ] CORS check: `curl -si -H "Origin: https://<project>.pages.dev" https://<worker>/seasons | grep -i access-control-allow-origin`
      echoes the origin.

## 7. itch.io page

- [ ] Build the package locally: `VITE_LEADERBOARD_URL=https://<worker> npm run build:itch`. It writes
      `dist-itch.zip` (about 540 KB) with `index.html` at the root. (Or use the manual CI upload, section 8.)
- [ ] On itch.io: Dashboard, Create new project.
  - Kind of project: **HTML**.
  - Uploads: upload `dist-itch.zip` and tick **"This file will be played in the browser"**.
  - Embed options:
    - Viewport dimensions: **1280 × 720** (the game is designed for 1280×720 and up; below 1024 px wide it shows a
      notice instead of the game).
    - **Fullscreen button**: on, so players on smaller screens can get the full window.
    - Mobile friendly: off (desktop only).
    - Automatically start on page load: your choice. Click to launch in fullscreen: off, unless the 1280 × 720 embed
      looks cramped on the page.
    - Enable scrollbars: off. SharedArrayBuffer support: off (not needed).
  - Pricing: free / "No payments" or "Donate" as you prefer.
  - Visibility: **Restricted** (or Draft) until launch day; restricted pages can be shared with a secret URL for the
    beta.
- [ ] Open the game on itch, DevTools, Network: check the `Origin` header on a request to the Worker. It should be
      `https://html-classic.itch.zone`; if it's something else, put that exact origin in `ALLOWED_ORIGINS`, commit and
      redeploy (`server/README.md`, CORS section).
- [ ] Saves live in the browser per site: a save made on Pages is not visible on itch and vice versa. Players can
      move a save with Export / Import (JSON).

## 8. Optional: itch.io uploads from CI

- [ ] Get a butler API key: `butler login` locally prints where it's stored, or create one at itch.io, Settings,
      API keys. Save it as the `BUTLER_API_KEY` secret and set the `ITCH_TARGET` variable.
- [ ] Actions, Deploy, Run workflow, tick **itch** (untick the others if you only want itch). It builds
      `dist-itch.zip` and runs `butler push dist-itch.zip $ITCH_TARGET`. The first butler push creates the `html5`
      channel; tick "This file will be played in the browser" on that upload once on the itch dashboard.

## 9. Smoke-test production

For the Pages URL (and the custom domain if any) and the itch page, in **Chrome, Firefox and Safari** (desktop):

- [ ] The start screen loads; the DevTools console shows **no errors**; Network shows no 404s.
- [ ] Start a new game, play a few weeks, save, reload the page, continue the save.
- [ ] Export a save and import it again.
- [ ] Leaderboard screen loads the boards (no CORS / `origin_forbidden` errors in the console).
- [ ] The tutorial opens; Help opens.
- [ ] Safari: check that saves survive a browser restart (Safari can evict site storage of sites you rarely visit).

## 10. Test leaderboard submission

- [ ] On production, start a **ranked** game (Normal is the easiest ranked difficulty) and play it to its end, set a
      display name, and submit from the Score screen.
- [ ] It should go `queued` → `Verified: #N`. If it says rejected, check the Worker logs (`npx wrangler tail` from
      `server/`, or the dashboard's Logs tab).
- [ ] The run shows on the Leaderboard screen, highlighted.
- [ ] If it was only a test you don't want on the public board, hide it:
      `npx wrangler d1 execute DB --remote --command "UPDATE runs SET hidden = 1 WHERE id = '<runId>'"`.

## 11. Beta with friends

- [ ] Share the Pages URL (or the restricted itch link) with a few friends before announcing. Ask them to note
      crashes, confusing screens, and where they gave up.
- [ ] Ask for the browser, the console errors (DevTools, Console) and, if the crash screen appeared, its
      "Copy error report" text.
- [ ] Fix, merge to `main` (auto-deploys), repeat. If the sim rules change (the rules hash changes), open a new season
      (`server/README.md`, "When the rules change").

## 12. Later: the support link

- [x] Buy Me a Coffee page set as the default support URL in `src/ui/config.ts` (2026-12-18); the `VITE_SUPPORT_URL` repository variable still overrides it
      and re-run Deploy (and the itch upload). The build reads it at build time; with it unset the link stays hidden.
