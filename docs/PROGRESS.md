# Progress log

Append one dated line per completed task, blocker, or notable decision. Newest at the bottom.

- (start)
- 2026-12-03 M0 scaffold: Vite 8 + React 19 + TS 5.9 (strict, noUncheckedIndexedAccess) + Vitest 5 + ESLint 10 flat config. TS pinned to ~5.9.3 because typescript-eslint 8.74 supports TS <6.1 (TS 7 breaks it).
- 2026-12-03 deps beyond stack: `tsx` (run TS tools: validate/balance, no build step); `typescript-eslint`, `@eslint/js`, `globals` (TS-aware flat ESLint config); `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` (hook rules + HMR-safe exports in src/ui); `@testing-library/react` + `@testing-library/dom` (component tests; dom is RTL's peer); `@testing-library/jest-dom` (DOM matchers like toBeInTheDocument); `jsdom` (DOM env for src/ui tests only; sim tests run in node); `@types/node` (types for tools/ and vite config).
- 2026-12-03 M0 core: sfc32 RNG (state in `state.rng`), GameState v1 with placeholder slices, fixed 10-system pipeline (`src/sim/tick.ts`), versioned save/load with migration hook, selectors (integer calendar), BALANCE/DIFFICULTY skeleton, placeholder gameData. Tests: determinism (500 ticks), save→load→save byte-identical, deep-frozen immutability, RNG stats, perf (3,500 ticks ≈ 12 ms). Decisions: `step`/`applyAction` always rebuild the RNG from `state.rng` (ctx is reusable); invalid actions in `step` are skipped silently; `createGame`/`makeContext` accept an optional DIFFICULTY-table override; systems may not import anything from `src/data` (lint); `tsconfig.sim.json` typechecks sim+data with no DOM/Node libs.
