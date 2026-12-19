// M37 grade-spread check (docs/specs/hooks-m37.md lead decision 6): plays bots headless, grades every year end the
// way the year card does (yearFigures), and reports the share of each letter. The target is no letter above 40%.
// Raw yearly figures are kept in the JSON, so the grade knobs (ALERTS.hooks.year) can be retuned without replaying.
//   npx tsx tools/balance/gradeSpread.ts [--runs N] [--difficulty normal] [--bots strategy] [--seed S] [--workers K] [--out DIR]
// Finished games are appended to <out>/grade-spread-<difficulty>.jsonl as they end, and a rerun with the same
// arguments skips them, so a long check can be stopped and resumed.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { ALERTS } from '../../src/data/balance';
import { gameData } from '../../src/data';
import { applyAction, createGame, createRng, gradeYear, makeContext, seedRngState, step, yearFigures } from '../../src/sim';
import type { Difficulty, GameState } from '../../src/sim';
import { botById, resolveBots } from './bots/registry';
import { deriveSeed } from './seeds';

export interface YearRow {
  bot: string;
  run: number;
  yearNo: number;
  rev: number;
  revPrev: number;
  profit: number;
  share: number;
  sharePrev: number;
  rank: number;
  rankPrev: number;
}

interface Job {
  botId: string;
  runIndex: number;
  baseSeed: number;
  difficulty: Difficulty;
}

/** Plays one game and returns the graded years (years with a grade only). */
export function gradedYears(job: Job): YearRow[] {
  const def = botById(job.botId);
  if (!def) throw new Error(`Unknown bot ${job.botId}`);
  const seed = deriveSeed(job.baseSeed, job.botId, job.runIndex, 'game');
  const botRng = createRng(seedRngState(deriveSeed(job.baseSeed, job.botId, job.runIndex, 'bot')));
  const bot = def.create({});
  let state: GameState = createGame({ seed, difficulty: job.difficulty }, gameData);
  const ctx = makeContext(state);
  const wpy = ctx.balance.time.weeksPerYear;
  const rows: YearRow[] = [];
  while (state.status === 'running') {
    for (const a of bot.act(state, ctx, botRng)) {
      const r = applyAction(state, a, ctx);
      if (r.error === null) state = r.state;
      if (state.status !== 'running') break;
    }
    if (state.status !== 'running') break;
    state = step(state, [], ctx);
    // The card's moment: the step to a year end with the run still going.
    if (state.status !== 'running' || state.tick % wpy !== 0) continue;
    const f = yearFigures(state, ctx);
    if (!f || f.grade === null || f.revenue.prev === null || f.share.prev === null || f.rank.prev === null) continue;
    rows.push({
      bot: job.botId,
      run: job.runIndex,
      yearNo: f.yearNo,
      rev: f.revenue.now,
      revPrev: f.revenue.prev,
      profit: f.profit.now,
      share: f.share.now,
      sharePrev: f.share.prev,
      rank: f.rank.now,
      rankPrev: f.rank.prev,
    });
  }
  return rows;
}

type Letter = 'A' | 'B' | 'C' | 'D' | 'F';
const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D', 'F'];

/** Letter counts and shares of `rows` under the knobs `k`. */
export function spreadOf(rows: readonly YearRow[], k = ALERTS.hooks.year): { n: number; counts: Record<Letter, number>; shares: Record<Letter, number> } {
  const counts: Record<Letter, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const r of rows) counts[gradeYear(r, k).letter] += 1;
  const n = rows.length;
  const shares = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const l of LETTERS) shares[l] = n > 0 ? counts[l] / n : 0;
  return { n, counts, shares };
}

function arg(argv: readonly string[], flag: string, def: string): string {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] !== undefined ? (argv[i + 1] as string) : def;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const runs = Number(arg(argv, '--runs', '200'));
  const difficulty = arg(argv, '--difficulty', 'normal') as Difficulty;
  const baseSeed = Number(arg(argv, '--seed', '1'));
  const workers = Math.max(1, Math.min(2, Number(arg(argv, '--workers', '2'))));
  const out = arg(argv, '--out', 'reports/hooks-m37');
  const bots = resolveBots(arg(argv, '--bots', 'strategy').split(','));
  mkdirSync(out, { recursive: true });
  const log = join(out, `grade-spread-${difficulty}.jsonl`);
  const done = new Map<string, YearRow[]>();
  if (existsSync(log)) {
    for (const line of readFileSync(log, 'utf8').split('\n')) {
      if (line.trim() === '') continue;
      const g = JSON.parse(line) as { key: string; rows: YearRow[] };
      done.set(g.key, g.rows);
    }
  }
  const keyOf = (j: Job): string => `${String(j.baseSeed)}:${j.botId}:${String(j.runIndex)}`;
  const jobs: Job[] = [];
  for (const b of bots) for (let i = 0; i < runs; i++) jobs.push({ botId: b.id, runIndex: i, baseSeed, difficulty });
  const todo = jobs.filter((j) => !done.has(keyOf(j)));
  const t0 = Date.now();
  let finished = jobs.length - todo.length;
  const chunks: Job[][] = Array.from({ length: workers }, () => []);
  todo.forEach((j, i) => chunks[i % workers]?.push(j));
  await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<void>((resolve, reject) => {
          if (chunk.length === 0) return resolve();
          const w = new Worker(new URL(import.meta.url), { workerData: chunk });
          w.on('message', (m: { key: string; rows: YearRow[] }) => {
            done.set(m.key, m.rows);
            appendFileSync(log, `${JSON.stringify(m)}\n`);
            finished += 1;
            if (finished % 20 === 0) console.error(`${String(finished)}/${String(jobs.length)} games, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
          });
          w.on('exit', () => resolve());
          w.on('error', reject);
        }),
    ),
  );
  const parts = jobs.map((j) => done.get(keyOf(j)) ?? []);
  const rows = parts.flat().sort((a, b) => (a.bot < b.bot ? -1 : a.bot > b.bot ? 1 : a.run - b.run || a.yearNo - b.yearNo));
  const all = spreadOf(rows);
  const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
  const lines = [
    `# M37 grade spread (${difficulty}, ${String(runs)} runs per bot, bots ${bots.map((b) => b.id).join(', ')}, seed ${String(baseSeed)})`,
    '',
    `Graded years: ${String(all.n)}. Target: no letter above 40%. Knobs: ALERTS.hooks.year = ${JSON.stringify(ALERTS.hooks.year)}.`,
    '',
    '| Bots | Years | A | B | C | D | F |',
    '|---|---|---|---|---|---|---|',
    `| all | ${String(all.n)} | ${LETTERS.map((l) => pct(all.shares[l])).join(' | ')} |`,
    ...bots.map((b) => {
      const s = spreadOf(rows.filter((r) => r.bot === b.id));
      return `| ${b.id} | ${String(s.n)} | ${LETTERS.map((l) => pct(s.shares[l])).join(' | ')} |`;
    }),
    '',
    `Max letter share: ${pct(Math.max(...LETTERS.map((l) => all.shares[l])))}. Wall time (this pass) ${((Date.now() - t0) / 60000).toFixed(1)} min, ${String(workers)} workers.`,
  ];
  writeFileSync(join(out, `grade-spread-${difficulty}.md`), `${lines.join('\n')}\n`);
  writeFileSync(join(out, `grade-spread-${difficulty}.json`), JSON.stringify({ difficulty, runs, baseSeed, bots: bots.map((b) => b.id), rows }));
  console.log(lines.join('\n'));
}

if (isMainThread) {
  if (process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split('/').pop() ?? '\0')) void main();
} else {
  for (const job of workerData as Job[]) {
    parentPort?.postMessage({ key: `${String(job.baseSeed)}:${job.botId}:${String(job.runIndex)}`, rows: gradedYears(job) });
  }
}
