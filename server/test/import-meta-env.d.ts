// The client API module (src/ui/leaderboard/config.ts) reads Vite's `import.meta.env`; server/ has no Vite types,
// so the contract test declares the little it needs. Vitest provides `import.meta.env` at run time.
interface ImportMeta {
  readonly env: Record<string, unknown>;
}
