// Load test (docs/specs/leaderboard.md §14): post N distinct runs from N player ids in one burst,
// then poll each until it is final.
//
//   node scripts/burst.ts --url http://127.0.0.1:8787 --rules-hash <16 hex> [--n 50] [--logs dir] [--seed-base N]
//
// Self-contained (no imports from src/) so plain `node` (with built-in type stripping) can run it.
// With --logs it sends real finished ranked bot games, one `{ claim, log }` JSON per file, as written
// by scripts/bot-logs.ts: those should all reach `verified`. Without --logs it sends synthetic
// shape-valid logs (empty action stream) that exercise the pipeline only: expect each to be
// `rejected` with a replay_* or score_mismatch code.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const url = args.get('url') ?? 'http://127.0.0.1:8787';
const n = Number(args.get('n') ?? '50');
const rulesHash = args.get('rules-hash') ?? '0123456789abcdef';
const origin = args.get('origin') ?? 'http://localhost:5173';
const logsDir = args.get('logs');
// Distinct seeds per invocation so reruns against the same database aren't duplicates.
const seedBase = Number(args.get('seed-base') ?? String(1000 + (Date.now() % 1_000_000_000)));

function b64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

async function gzip(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

interface Body {
  /** The player secret the run is bound to (its `opts.playerId` is derived from it). */
  secret: string;
  claim: { total: number; outcome: string; endTick: number };
  log: Record<string, unknown>;
}

/** §7: playerId = base64url(SHA-256(secret)[0..16]). */
async function playerIdOf(secret: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))).subarray(0, 16));
}

async function bodies(): Promise<Body[]> {
  if (logsDir !== undefined) {
    return readdirSync(logsDir)
      .filter((f) => f.endsWith('.json'))
      .slice(0, n)
      .map((f) => JSON.parse(readFileSync(join(logsDir, f), 'utf8')) as Body);
  }
  return Promise.all(
    Array.from({ length: n }, async (_, i) => {
      const secret = b64url(crypto.getRandomValues(new Uint8Array(32)));
      return {
        secret,
        claim: { total: 1000 + i, outcome: 'victory:marketCap', endTick: 2000 + i },
        log: {
          version: 2,
          gameVersion: '1.0.0',
          rulesHash,
          opts: { seed: seedBase + i, difficulty: 'hard', ranked: true, playerId: await playerIdOf(secret) },
          count: 0,
          cursor: { tick: 0, type: 0, emp: 0, sal: 0 },
          actions: '',
        },
      };
    }),
  );
}

async function main(): Promise<void> {
  const list = await bodies();
  const t0 = Date.now();
  const posted = await Promise.all(
    list.map(async (b, i) => {
      const payload = {
        schema: 1,
        playerSecret: b.secret,
        name: `Burst ${i}`,
        claim: b.claim,
        log: b.log,
      };
      const res = await fetch(`${url}/runs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', Origin: origin },
        body: await gzip(JSON.stringify(payload)),
      });
      return { status: res.status, body: (await res.json()) as { id?: string; error?: { code: string } } };
    }),
  );
  const byStatus = new Map<number, number>();
  for (const p of posted) byStatus.set(p.status, (byStatus.get(p.status) ?? 0) + 1);
  console.log('POST statuses:', Object.fromEntries(byStatus));

  const ids = posted.flatMap((p) => (p.body.id ? [p.body.id] : []));
  const final = new Map<string, string>();
  let fivexx = 0;
  while (final.size < ids.length && Date.now() - t0 < 10 * 60_000) {
    await new Promise((r) => setTimeout(r, 1000));
    for (const id of ids) {
      if (final.has(id)) continue;
      const res = await fetch(`${url}/runs/${id}`, { headers: { Origin: origin } });
      if (res.status >= 500) fivexx++;
      const run = (await res.json()) as { status: string; rejectCode: string | null };
      if (run.status === 'verified' || run.status === 'rejected') {
        final.set(id, run.status === 'verified' ? 'verified' : `rejected:${run.rejectCode}`);
      }
    }
  }
  const outcomes = new Map<string, number>();
  for (const v of final.values()) outcomes.set(v, (outcomes.get(v) ?? 0) + 1);
  console.log('final:', Object.fromEntries(outcomes), `pending: ${ids.length - final.size}`, `5xx: ${fivexx}`);
  console.log(`elapsed: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

await main();
