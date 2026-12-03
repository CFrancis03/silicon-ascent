# Start here — running the Silicon Ascent build overnight

## 1. Put the kit in a repo
```bash
mkdir silicon-ascent && cd silicon-ascent
git init
# copy everything from this kit in: CLAUDE.md, docs/, .claude/agents/
git add . && git commit -m "Agent kit: design doc, roadmap, subagents"
git checkout -b build/silicon-ascent
```
Push it to a new GitHub repo if you want to run it in the cloud (recommended for overnight).

## 2. Start the lead agent

**Option A — cloud (keeps going with your laptop closed):** open Claude Code on the web, connect the repo, start a session on `build/silicon-ascent`, and paste the kickoff prompt below. Tell it to act as the studio-lead agent defined in `.claude/agents/studio-lead.md`.

**Option B — your machine (must stay awake and plugged in):**
```bash
claude --agent studio-lead
```
Switch to auto mode (Shift+Tab cycles permission modes) so it doesn't stop to ask for approvals, then paste the kickoff prompt.

## 3. Kickoff prompt
```
/goal Build Silicon Ascent by working through docs/ROADMAP.md in order, following CLAUDE.md and docs/GAME_DESIGN.md, delegating to the subagents in .claude/agents/. Done when: every box in docs/ROADMAP.md up to and including M6 is ticked, and in a final turn you have run `npm test`, `npm run typecheck`, `npm run lint`, `npm run validate:data` and `npm run balance -- --runs 200 --difficulty hard` and shown that all pass (balance report shows every requirement PASS). Never push to main. Stop after 150 turns if not done, and write a status summary to docs/PROGRESS.md.
```
M7–M8 (progression and polish) make a good second night: run the same command with "up to and including M8".

## 4. In the morning
- Read `docs/PROGRESS.md` (what got done, blockers) and `reports/balance-latest.md`.
- `npm install && npm run dev` to play it.
- If it stopped early, resume the session (`claude --continue`). An active goal comes back with it.

## Tips
- Usage limits apply. A run this size can hit them; when it does, the goal pauses until your limit resets, then continues.
- To steer the game, edit `docs/GAME_DESIGN.md` and the roadmap, not the code. The agents treat those as the source of truth.
- Want it easier or harder to win? Change the numbers in "Strategy depth requirements".
