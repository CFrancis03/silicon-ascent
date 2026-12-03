// Renders reports/balance-latest.md and the JSON payload. Everything above the "Timing" section is a pure
// function of the run records, so the same args give the same report regardless of worker count.
import { formatMoney, tickToDate } from '../../src/sim';
import type { Difficulty } from '../../src/sim';
import { allPass } from './requirements';
import type { RequirementResult } from './requirements';
import { median, pct } from './stats';
import type { BotSummary, MilestoneStat } from './summary';
import type { RunRecord } from './types';

export interface DoctrineGroupInfo {
  id: string;
  name: string;
  options: { id: string; name: string }[];
}

export interface ReportMeta {
  command: string;
  runsPerBot: number;
  difficulty: Difficulty;
  seed: number;
  maxTicks: number | null;
  commit: string | null;
  dirty: boolean;
  fingerprint: string;
  doctrineGroups: DoctrineGroupInfo[];
}

export interface ReportTiming {
  workers: number;
  wallMs: number;
  games: number;
  ticks: number;
}

export interface ReportInput {
  meta: ReportMeta;
  bots: BotSummary[];
  requirements: RequirementResult[];
  runs: RunRecord[];
  timing: ReportTiming;
}

const DASH = '—';

function esc(text: string): string {
  return text.replace(/\|/g, '\\|');
}

function row(cells: readonly (string | number)[]): string {
  return `| ${cells.map((c) => esc(String(c))).join(' | ')} |`;
}

function table(header: readonly string[], rows: readonly (readonly (string | number)[])[], align?: readonly ('l' | 'r')[]): string[] {
  const sep = header.map((_, i) => ((align?.[i] ?? 'l') === 'r' ? '---:' : '---'));
  return [row(header), `| ${sep.join(' | ')} |`, ...rows.map(row)];
}

/** `2104` → `2104 (2018)`. */
export function fmtTick(t: number | null): string {
  if (t === null) return DASH;
  const tick = Math.round(t);
  return `${tick} (${tickToDate(tick).year})`;
}

function fmtCounts(rec: Record<string, number>): string {
  const entries = Object.entries(rec).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return entries.length === 0 ? DASH : entries.map(([k, v]) => `${k} ${v}`).join(', ');
}

function fmtMilestone(m: MilestoneStat, runs: number): string {
  if (m.reached === 0) return DASH;
  return `${fmtTick(m.medianTick)} · ${pct(m.reached / Math.max(1, runs), 0)}`;
}

function fmtMoneyOrDash(v: number | null): string {
  return v === null ? DASH : formatMoney(v);
}

function statusCell(r: RequirementResult): string {
  return r.marginal ? `${r.status} (marginal)` : r.status;
}

export function renderMarkdown(input: ReportInput): string {
  const { meta, bots, requirements, runs, timing } = input;
  const out: string[] = [];
  const passCount = requirements.filter((r) => r.status === 'PASS').length;
  out.push('# Balance report', '');
  out.push(`Command: \`${meta.command}\``);
  out.push(
    `Commit: ${meta.commit ?? 'unknown'}${meta.dirty ? ' (working tree has uncommitted changes)' : ''} · ` +
      `difficulty **${meta.difficulty}** · ${meta.runsPerBot} runs per bot · base seed ${meta.seed}` +
      (meta.maxTicks !== null ? ` · **max ${meta.maxTicks} ticks per game (debug cut-off)**` : ''),
  );
  out.push(`Results fingerprint: \`${meta.fingerprint}\` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)`);
  out.push('');
  if (meta.difficulty !== 'hard') {
    out.push(`> The requirements are defined on **Hard**; this run used **${meta.difficulty}**, so the table below is indicative only.`, '');
  }
  const scaffolds = bots.filter((b) => b.status === 'scaffold');
  if (scaffolds.length > 0) {
    out.push(
      `> **Scaffold bots:** ${scaffolds.map((b) => b.id).join(', ')} only play the systems that exist so far (staffing + research). ` +
        'Their results say nothing about their strategy yet.',
      '',
    );
  }

  out.push('## Strategy depth requirements (docs/GAME_DESIGN.md)', '');
  out.push(
    ...table(
      ['#', 'Requirement', 'Target', 'Measured', 'Status', 'Notes'],
      requirements.map((r, i) => [i + 1, r.requirement, r.target, r.measured, `**${statusCell(r)}**`, r.notes || DASH]),
    ),
  );
  out.push('', `**Overall: ${allPass(requirements) ? 'PASS' : 'FAIL'}** (${passCount}/${requirements.length} pass)`, '');
  out.push('Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.', '');

  out.push('## Bots', '');
  out.push(
    ...table(
      ['Bot', 'Kind', 'Runs', 'Win rate (95% CI)', 'W / L', 'Median end tick', 'Median win tick', 'Victory types', 'Defeat causes'],
      bots.map((b) => [
        `${b.id}${b.status === 'scaffold' ? ' (scaffold)' : ''}`,
        b.kind,
        b.runs + (b.unfinished + b.errors > 0 ? ` (${b.unfinished} unfinished, ${b.errors} errors)` : ''),
        `${pct(b.winRate)} (${pct(b.winCI.lo)}–${pct(b.winCI.hi)})`,
        `${b.wins} / ${b.losses}`,
        fmtTick(b.medianEndTick),
        fmtTick(b.medianWinTick),
        fmtCounts(b.victories),
        fmtCounts(b.defeats),
      ]),
      ['l', 'l', 'r', 'r', 'r', 'r', 'r', 'l', 'l'],
    ),
  );
  out.push('');
  for (const b of bots) out.push(`- **${b.id}** — ${b.name}: ${b.description}`);
  out.push('');

  // Victory paths across bots.
  const won = runs.filter((r) => r.outcome === 'won');
  const paths = [...new Set(won.map((r) => r.reason))].sort();
  out.push('## Victory paths', '');
  if (paths.length === 0) out.push('No victories.', '');
  else {
    out.push(
      ...table(
        ['Path', 'Wins', 'Median win tick', 'Winning bots'],
        paths.map((p) => {
          const ofPath = won.filter((r) => r.reason === p);
          const byBot: Record<string, number> = {};
          for (const r of ofPath) byBot[r.bot] = (byBot[r.bot] ?? 0) + 1;
          return [p, ofPath.length, fmtTick(median(ofPath.map((r) => r.endTick))), fmtCounts(byBot)];
        }),
        ['l', 'r', 'r', 'l'],
      ),
      '',
    );
  }

  // Defeat causes matrix.
  const reasons = [...new Set(bots.flatMap((b) => Object.keys(b.defeats)))].sort();
  out.push('## Causes of defeat', '');
  if (reasons.length === 0) out.push('No defeats.', '');
  else {
    out.push(
      ...table(
        ['Bot', ...reasons],
        bots.map((b) => [b.id, ...reasons.map((r) => (b.defeats[r] ? `${b.defeats[r]} (${pct(b.defeats[r] / Math.max(1, b.losses), 0)})` : DASH))]),
        ['l', ...reasons.map(() => 'r' as const)],
      ),
      '',
    );
  }

  // Doctrine pick rates.
  out.push('## Doctrine picks', '');
  out.push(
    "Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). " +
      'Requirement: some winning strategy bot ≥ 10% for every doctrine.',
    '',
  );
  out.push(
    ...table(
      ['Group', 'Doctrine', ...bots.map((b) => b.id)],
      meta.doctrineGroups.flatMap((g) =>
        g.options.map((o) => [
          g.name,
          `${o.name} (\`${o.id}\`)`,
          ...bots.map((b) => {
            const all = b.runs - b.errors > 0 ? pct((b.doctrineRuns[o.id] ?? 0) / (b.runs - b.errors), 0) : DASH;
            const wins = b.wins > 0 ? pct((b.doctrineWins[o.id] ?? 0) / b.wins, 0) : DASH;
            return `${wins} (${all})`;
          }),
        ]),
      ),
      ['l', 'l', ...bots.map(() => 'r' as const)],
    ),
    '',
  );

  // Strategy variants.
  const tagRows = bots.flatMap((b) =>
    Object.entries(b.tags).flatMap(([k, byValue]) =>
      Object.entries(byValue)
        .sort((x, y) => (x[0] < y[0] ? -1 : 1))
        .map(([v, t]) => [b.id, k, v, t.runs, t.wins, t.runs > 0 ? pct(t.wins / t.runs) : DASH]),
    ),
  );
  if (tagRows.length > 0) {
    out.push('## Strategy variants', '');
    out.push(...table(['Bot', 'Tag', 'Value', 'Runs', 'Wins', 'Win rate'], tagRows, ['l', 'l', 'l', 'r', 'r', 'r']), '');
  }

  // Milestones.
  const eraKeys = [...new Set(bots.flatMap((b) => Object.keys(b.milestones.era)))].filter((k) => k !== '1').sort();
  out.push('## Milestones', '');
  out.push('Median tick (year) among runs that reached it · share of runs that did.', '');
  out.push(
    ...table(
      ['Bot', 'First hire', 'First product', 'First $1M revenue', ...eraKeys.map((k) => `Era ${k}`), 'Peak staff', 'Peak annual revenue', 'Peak valuation', 'Final cash'],
      bots.map((b) => {
        const n = b.runs - b.errors;
        return [
          b.id,
          fmtMilestone(b.milestones.firstHire, n),
          fmtMilestone(b.milestones.firstProduct, n),
          fmtMilestone(b.milestones.firstMillionRevenue, n),
          ...eraKeys.map((k) => fmtMilestone(b.milestones.era[k] ?? { reached: 0, medianTick: null }, n)),
          b.medianPeakStaff === null ? DASH : String(Math.round(b.medianPeakStaff)),
          fmtMoneyOrDash(b.medianPeakAnnualRevenue),
          fmtMoneyOrDash(b.medianPeakValuation),
          fmtMoneyOrDash(b.medianFinalCash),
        ];
      }),
    ),
    '',
  );
  out.push('Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.', '');

  // Action hygiene.
  out.push('## Bot action hygiene', '');
  out.push('Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).', '');
  out.push(
    ...table(
      ['Bot', 'Dispatched', 'Rejected', 'Rejected by type'],
      bots.map((b) => [b.id, b.actions.dispatched, b.actions.rejected, fmtCounts(b.actions.rejectedByType)]),
      ['l', 'r', 'r', 'l'],
    ),
    '',
  );

  const errors = bots.flatMap((b) => b.errorSamples.map((e) => `- ${b.id}: ${e}`));
  if (errors.length > 0) out.push('## Errors', '', ...errors, '');

  out.push('## Timing (wall clock; varies between machines and runs)', '');
  const perGame = timing.games > 0 ? timing.wallMs / timing.games : 0;
  out.push(
    `${timing.games} games, ${timing.ticks} ticks in ${(timing.wallMs / 1000).toFixed(1)} s on ${timing.workers} worker(s)` +
      ` → ${perGame.toFixed(1)} ms of wall time per game, ${Math.round(timing.ticks / Math.max(0.001, timing.wallMs / 1000))} ticks/s overall.`,
    '',
  );
  out.push(
    ...table(
      ['Bot', 'Mean ms/game', 'Median', 'p95', 'ms per 1k ticks'],
      bots.map((b) => [
        b.id,
        b.timing.meanMs === null ? DASH : b.timing.meanMs.toFixed(1),
        b.timing.medianMs === null ? DASH : b.timing.medianMs.toFixed(1),
        b.timing.p95Ms === null ? DASH : b.timing.p95Ms.toFixed(1),
        b.timing.ticks > 0 ? ((b.timing.totalMs / b.timing.ticks) * 1000).toFixed(1) : DASH,
      ]),
      ['l', 'r', 'r', 'r', 'r'],
    ),
    '',
  );
  return out.join('\n');
}

/** JSON payload: meta, requirement table, per-bot summaries (minus bulky arrays) and every run record. */
export function buildJson(input: ReportInput): { runs: RunRecord[] } & Record<string, unknown> {
  return {
    meta: input.meta,
    overall: allPass(input.requirements) ? 'PASS' : 'FAIL',
    requirements: input.requirements,
    bots: input.bots.map(({ winTicks: _w, ...rest }) => rest),
    timing: input.timing,
    runs: input.runs,
  };
}

/** Pretty-prints the payload but keeps one run record per line (compact, still diffable). */
export function stringifyJson(payload: { runs: RunRecord[] } & Record<string, unknown>): string {
  const { runs, ...head } = payload;
  const headText = JSON.stringify(head, null, 1);
  const runLines = runs.map((r) => `  ${JSON.stringify(r)}`).join(',\n');
  return `${headText.slice(0, headText.lastIndexOf('}')).trimEnd()},\n "runs": [\n${runLines}\n ]\n}\n`;
}
