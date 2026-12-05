import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// ---------------------------------------------------------------------------
// Determinism guard for the simulation core (src/sim) and content (src/data).
// See docs/specs/architecture.md: no Math.random / Date / performance, no UI.
// ---------------------------------------------------------------------------
const DETERMINISM_MSG = 'The sim must be deterministic: use ctx.rng (src/sim/rng.ts) and state.tick instead.';

const simRestrictedProperties = [
  { object: 'Math', property: 'random', message: DETERMINISM_MSG },
  { object: 'Date', property: 'now', message: DETERMINISM_MSG },
  { object: 'performance', property: 'now', message: DETERMINISM_MSG },
  { object: 'crypto', property: 'getRandomValues', message: DETERMINISM_MSG },
  { object: 'crypto', property: 'randomUUID', message: DETERMINISM_MSG },
];

const LOCALE_MSG =
  'Sim text must be identical on every machine: no toLocale*/Intl (locale-dependent). Use src/sim/format.ts.';

const simRestrictedSyntax = [
  { selector: "NewExpression[callee.name='Date']", message: DETERMINISM_MSG },
  { selector: "CallExpression[callee.name='Date']", message: DETERMINISM_MSG },
  { selector: 'MemberExpression[property.name=/^toLocale/]', message: LOCALE_MSG },
];

const nonDeterministicGlobals = [
  ...['performance', 'crypto'].map((name) => ({ name, message: DETERMINISM_MSG })),
  { name: 'Intl', message: LOCALE_MSG },
];
const environmentGlobals = ['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'process'].map(
  (name) => ({ name, message: 'src/sim and src/data are pure TypeScript: no DOM or Node globals.' }),
);

const simRestrictedImportPaths = ['react', 'react-dom', 'zustand'].map((name) => ({
  name,
  message: 'src/sim and src/data must not depend on React/Zustand.',
}));
const simRestrictedImportPatterns = [
  { regex: '^(react|react-dom|zustand)/', message: 'src/sim and src/data must not depend on React/Zustand.' },
  { regex: '^((\\.\\./)+|(.*/)?src/)ui(/|$)', message: 'src/sim and src/data must not import from src/ui.' },
];
const systemsRestrictedImportPatterns = [
  ...simRestrictedImportPatterns,
  {
    regex: '^((\\.\\./)+|(.*/)?src/)data(/|$)',
    message: 'Systems read numbers and content from ctx.balance / ctx.diff / ctx.data, never from src/data directly.',
  },
];

export default defineConfig([
  globalIgnores(['dist/', 'coverage/', 'reports/', 'node_modules/', '.claude/', 'server/.wrangler/']),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // UI (React)
  {
    files: ['src/ui/**/*.{ts,tsx}', 'src/main.tsx'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite()],
    languageOptions: { globals: globals.browser },
  },

  // Node tooling
  {
    files: ['tools/**/*.ts', '*.config.ts'],
    languageOptions: { globals: globals.node },
  },

  // Leaderboard Worker (server/): its own tsconfigs (Workers types for src, + Node for tests, Node for scripts).
  {
    files: ['server/**/*.ts'],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: false,
        project: ['./server/tsconfig.json', './server/tsconfig.test.json', './server/tsconfig.scripts.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // Deterministic core
  {
    files: ['src/sim/**/*.ts', 'src/data/**/*.ts'],
    rules: {
      'no-restricted-properties': ['error', ...simRestrictedProperties],
      'no-restricted-syntax': ['error', ...simRestrictedSyntax],
      'no-restricted-globals': ['error', ...nonDeterministicGlobals, ...environmentGlobals],
      'no-restricted-imports': ['error', { paths: simRestrictedImportPaths, patterns: simRestrictedImportPatterns }],
    },
  },
  {
    files: ['src/sim/systems/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: simRestrictedImportPaths, patterns: systemsRestrictedImportPatterns }],
    },
  },
  {
    // Tests may time themselves (perf budget tests); everything else stays banned.
    files: ['src/sim/**/*.test.ts', 'src/data/**/*.test.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...simRestrictedProperties.filter((r) => r.object !== 'performance'),
      ],
      'no-restricted-globals': [
        'error',
        ...nonDeterministicGlobals.filter((g) => g.name !== 'performance'),
        ...environmentGlobals,
      ],
    },
  },
]);
