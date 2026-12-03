# Roadmap

Tick a box only after its **Check** has been run and passed. Work top to bottom; items marked (∥) inside a milestone can run in parallel subagents because they touch different folders.

## M0 — Scaffold
- [x] Vite + React + TS strict + Vitest + ESLint project; scripts from CLAUDE.md exist (balance/validate may be stubs). **Check:** `npm test && npm run typecheck && npm run lint` pass.
- [x] Seeded RNG, tick loop, game state type, save/load (JSON round-trip). **Check:** test proving same seed + same actions → identical state after 500 ticks; save→load→save is byte-identical.

## M1 — Economy core
- [x] Spec: `docs/specs/economy.md` (cash, burn, staff salaries, revenue, bankruptcy).
- [x] Staff hiring/firing, salaries, morale basics, RP production per discipline. **Check:** unit tests.
- [x] Minimal UI: dashboard with cash, runway, RP; pause/speed controls. **Check:** `npm run build` passes; dashboard renders in a component test.

## M2 — Tech tree
- [x] (∥) Tech tree data schema + `npm run validate:data` (no cycles, all prereqs exist, every node reachable, doctrine groups exclusive, ≥ 160 nodes, all 5 disciplines × 6 eras covered). **Check:** validator passes and has its own tests that catch a deliberately broken tree.
- [x] (∥) Research system: costs with scaling, AND/OR/era/observed prereqs, doctrines lock-out, breakthroughs. **Check:** unit tests.
- [x] (∥) Tech tree UI: zoom/pan graph, lanes, search, path-to-target highlighting, cost/ETA. **Check:** build passes + component tests.

## M3 — Products & market
- [ ] Spec: `docs/specs/market.md`.
- [ ] Product design, dev time (Brooks overhead, tech debt), lifecycle, business models. **Check:** unit tests.
- [ ] Segments + logit market share + era drift + obsolescence. **Check:** unit tests incl. a test that a better/cheaper product gains share.
- [ ] Products & Market UI. **Check:** build + component tests.

## M4 — Rivals
- [ ] 5 rival archetypes with research, product, pricing and reactive behaviors (price war, poaching, copying, acquisition offers). **Check:** unit tests; a 1,000-tick sim with only rivals shows each archetype shipping products.

## M5 — Finance, events, eras
- [ ] Funding rounds, dilution, investor targets, board pressure, loans, IPO, stock price, M&A. **Check:** unit tests.
- [ ] ≥ 60 events with choices; era transitions. **Check:** validator covers events; unit tests.
- [ ] Victory/defeat conditions + end-of-run score screen. **Check:** tests for each condition.

## M6 — Balance pass (the big one)
- [ ] `tools/balance/`: random bot, naive bot, and ≥ 4 strategy bots; harness writes `reports/balance-latest.md`.
- [ ] Iterate on `src/data/balance.ts` until all "Strategy depth requirements" in GAME_DESIGN.md pass. **Check:** `npm run balance -- --runs 200 --difficulty hard` report shows every requirement PASS.

## M7 — Progression & polish
- [ ] Legacy points, Founder tree, scenarios, 40+ achievements, difficulty levels. **Check:** unit tests; meta bonus total ≤ 15%.
- [ ] Era-themed visuals, tooltips on every derived number, keyboard shortcuts, autosave, tutorial. **Check:** build passes; reviewer agent sign-off.

## M8 — Final
- [ ] Full review by code-reviewer; all tests, typecheck, lint, validate, balance pass; README with how to play and run. **Check:** all commands green; PR opened from `build/silicon-ascent`.
