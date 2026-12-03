# Progress log

Append one dated line per completed task, blocker, or notable decision. Newest at the bottom.

- (start)
- 2026-12-03 M0 scaffold: Vite 8 + React 19 + TS 5.9 (strict, noUncheckedIndexedAccess) + Vitest 5 + ESLint 10 flat config. TS pinned to ~5.9.3 because typescript-eslint 8.74 supports TS <6.1 (TS 7 breaks it).
- 2026-12-03 deps beyond stack: `tsx` (run TS tools: validate/balance, no build step); `typescript-eslint`, `@eslint/js`, `globals` (TS-aware flat ESLint config); `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` (hook rules + HMR-safe exports in src/ui); `@testing-library/react` + `@testing-library/dom` (component tests; dom is RTL's peer); `@testing-library/jest-dom` (DOM matchers like toBeInTheDocument); `jsdom` (DOM env for src/ui tests only; sim tests run in node); `@types/node` (types for tools/ and vite config).
