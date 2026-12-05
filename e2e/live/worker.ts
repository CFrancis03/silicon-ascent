// Starts the real leaderboard Worker for the live e2e (playwright.live.config.ts): `wrangler dev --local --env dev`
// on a fresh local D1 (its --persist-to directory is wiped first), with the migrations applied and season 1 opened for
// this build's rulesHash(). Run with tsx; it stays in the foreground until Playwright stops it.
import { execFileSync, spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { rulesHash } from '../../src/sim';

const port = process.env['LIVE_WORKER_PORT'] ?? '5600';
const origin = process.env['LIVE_GAME_ORIGIN'] ?? 'http://127.0.0.1:5610';
const server = resolve(import.meta.dirname, '../../server');
const wrangler = join(server, 'node_modules/.bin/wrangler');
// One state directory per port, wiped at start (Playwright may kill this process before it can clean up).
const state = join(tmpdir(), `silicon-ascent-live-${port}`);
rmSync(state, { recursive: true, force: true });
const hash = rulesHash();
if (!/^[0-9a-f]{16}$/.test(hash)) throw new Error(`unexpected rulesHash ${hash}`);

const common = ['--local', '--env', 'dev', '--persist-to', state];
const run = (args: string[]): void => {
  execFileSync(wrangler, args, { cwd: server, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, CI: '1' } });
};
run(['d1', 'migrations', 'apply', 'DB', ...common]);
run(['d1', 'execute', 'DB', ...common, '--command', `INSERT INTO seasons (number, rules_hash, started_at) VALUES (1, '${hash}', 0)`]);
console.log(`[live-worker] season 1 open for rulesHash ${hash}; state in ${state}`);

const child = spawn(
  wrangler,
  [
    'dev', ...common, '--ip', '127.0.0.1', '--port', port,
    // Only the game under test may call it. The secret is a throwaway for this local run (>= 32 bytes).
    '--var', `ALLOWED_ORIGINS:${origin}`,
    '--var', 'DAILY_SECRET:live-e2e-local-secret-0123456789abcdef',
  ],
  { cwd: server, stdio: ['ignore', 'inherit', 'inherit'] },
);
const stop = (): void => {
  child.kill('SIGTERM');
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
child.on('exit', (code) => process.exit(code ?? 0));
