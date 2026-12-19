// Renders reports/balance-latest.md and the JSON payload. Everything above the "Timing" section is a pure
// function of the run records, so the same args give the same report regardless of worker count.
import { formatMoney, tickToDate } from '../../src/sim';
import type { Difficulty } from '../../src/sim';
import { allPass } from './requirements';
import type { RequirementResult } from './requirements';
import { median, pct, quantile } from './stats';
import { BALANCE, DIFFICULTY } from '../../src/data/balance';
import { EARLY_BANKRUPTCY_TICK, EVENT_SHARE_MIN, SCHEDULED_EVENTS, summarizeEvents } from './summary';
import type { BotSummary, EventSummary, MilestoneStat } from './summary';
import { MATERIAL_SHARE } from './types';
import type { RunRecord } from './types';
import { PATTERNS, WATCH } from './watch';
import type { DegenerateWatch, DifficultyRates, DoctrineLiftRow, WeakBotRow } from './watch';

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
  watch: DegenerateWatch;
  weak: WeakBotRow[];
  lift: DoctrineLiftRow[];
  /** Per-bot rates of this run (saved as balance-<difficulty>.json for the weak-bot alarm). */
  rates: DifficultyRates;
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
function fmtMedian(x: number | null): string {
  return x === null ? DASH : Number.isInteger(x) ? String(x) : x.toFixed(1);
}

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

/** Groups split in the "Doctrine splits" table: the first alone, then the first × the second. */
export const SPLIT_GROUPS = ['integration', 'governance'] as const;

function optionOf(group: DoctrineGroupInfo | undefined, doctrines: readonly string[]): string {
  const o = group?.options.find((x) => doctrines.includes(x.id));
  return o ? o.name : 'none';
}

/** Rows of the "Doctrine splits" table (pure; strategy bots with runs only). */
export function doctrineSplitRows(groups: readonly DoctrineGroupInfo[], bots: readonly BotSummary[], runs: readonly RunRecord[]): (string | number)[][] {
  const [ga, gb] = SPLIT_GROUPS.map((id) => groups.find((g) => g.id === id));
  if (!ga) return [];
  const rows: (string | number)[][] = [];
  for (const b of bots) {
    if (b.kind !== 'strategy') continue;
    const mine = runs.filter((r) => r.bot === b.id && (r.outcome === 'won' || r.outcome === 'lost'));
    if (mine.length === 0) continue;
    const keys = new Map<string, RunRecord[]>();
    const add = (k: string, r: RunRecord): void => {
      const list = keys.get(k);
      if (list) list.push(r);
      else keys.set(k, [r]);
    };
    for (const r of mine) add(optionOf(ga, r.doctrines), r);
    if (gb) for (const r of mine) add(`${optionOf(ga, r.doctrines)} × ${optionOf(gb, r.doctrines)}`, r);
    for (const [k, rs] of [...keys.entries()].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0))) {
      const w = rs.filter((r) => r.outcome === 'won');
      const types: Record<string, number> = {};
      for (const r of w) types[r.reason] = (types[r.reason] ?? 0) + 1;
      rows.push([b.id, k, rs.length, w.length, pct(w.length / rs.length), fmtCounts(types), fmtTick(median(w.map((r) => r.endTick)))]);
    }
  }
  return rows;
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

  // Market cap held 13 weeks (M27 §2 pass 0): how high each bot's public value stayed for a full Market Cap hold.
  const capBots = bots.filter((b) => runs.some((r) => r.bot === b.id && r.marketCapHeld13 !== null));
  if (capBots.length > 0) {
    const V = BALANCE.victory.marketCap;
    out.push(
      '## Market cap held for a Market Cap hold',
      '',
      `Per run, the highest company value held for ${V.holdWeeks} consecutive public weeks in era ${V.minEra}+ (\`marketCapHeld13\`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's ${formatMoney(V.threshold)} × this difficulty's marketCapBarMult ${String(DIFFICULTY[meta.difficulty].marketCapBarMult)}, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).`,
      '',
      ...table(
        ['Bot', 'Runs with a hold', 'Median', 'p25', 'p75', '≥ threshold'],
        capBots.map((b) => {
          const mine = runs.filter((r) => r.bot === b.id && r.outcome !== 'error' && r.outcome !== 'unfinished');
          const xs = mine.map((r) => r.marketCapHeld13).filter((x): x is number => x !== null);
          const over = mine.filter((r) => r.marketCapHeld13 !== null && r.marketCapHeld13 >= marketCapBarOf(r)).length;
          return [b.id, xs.length, fmtMoneyOrDash(median(xs)), fmtMoneyOrDash(quantile(xs, 0.25)), fmtMoneyOrDash(quantile(xs, 0.75)), `${over} (${pct(mine.length > 0 ? over / mine.length : 0, 1)})`];
        }),
        ['l', 'r', 'r', 'r', 'r', 'r'],
      ),
      '',
    );
  }

  out.push(...labsAndDominance(runs, bots.filter((b) => b.kind === 'strategy').map((b) => b.id)));

  out.push(...milestoneCalibration(runs, bots.map((b) => b.id), input.meta.command.includes('--shadow-milestones')));

  // Legacy ecosystem at the win (M18): how many rival products the winner's platforms host.
  const legacyWins = won.filter((r) => r.reason === 'legacy' && r.victory?.thirdPartyAtWin);
  if (legacyWins.length > 0) {
    const legacyBots = [...new Set(legacyWins.map((r) => r.bot))].sort();
    out.push(
      '## Legacy ecosystem at the win',
      '',
      `Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least ${pct(MATERIAL_SHARE, 0)} of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is ${String(legacyHoldOf(meta.difficulty))} weeks (victory.legacy.holdWeeks ${String(BALANCE.victory.legacy.holdWeeks)} × legacyBarMult ${String(DIFFICULTY[meta.difficulty].legacyBarMult)}), before banked Legacy milestones (victoryBars); its third-party bars are ${pct(BALANCE.victory.legacy.minThirdParty * DIFFICULTY[meta.difficulty].legacyThirdPartyMult, 1)} (integrated ${pct(BALANCE.victory.legacy.integrated.minThirdParty * DIFFICULTY[meta.difficulty].legacyThirdPartyMult, 1)}; minThirdParty × legacyThirdPartyMult ${String(DIFFICULTY[meta.difficulty].legacyThirdPartyMult)}).`,
      '',
      ...table(
        ['Bot', 'Legacy wins', 'Median products', 'Wins with ≥ 2 products', 'Median material', 'Wins with ≥ 2 material', 'Median top share', 'Wins with ≥ 2 owners'],
        legacyBots.map((b) => {
          const xs = legacyWins.filter((r) => r.bot === b).map((r) => r.victory?.thirdPartyAtWin ?? { products: 0, material: 0, topShare: 0, owners: 0 });
          const twoO = xs.filter((x) => x.owners >= 2).length;
          const two = xs.filter((x) => x.products >= 2).length;
          const twoM = xs.filter((x) => x.material >= 2).length;
          return [
            b,
            xs.length,
            fmtMedian(median(xs.map((x) => x.products))),
            `${two} (${pct(two / xs.length, 0)})`,
            fmtMedian(median(xs.map((x) => x.material))),
            `${twoM} (${pct(twoM / xs.length, 0)})`,
            pct(median(xs.map((x) => x.topShare)) ?? 0, 0),
            `${twoO} (${pct(twoO / xs.length, 0)})`,
          ];
        }),
        ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r'],
      ),
      '',
    );
  }

  // Doctrine splits (M19): win rate per Integration option (and Integration × Governance) for each strategy bot, so a
  // doctrine that only wins through one bot's other draws shows up (victory.md §13).
  const splitRows = doctrineSplitRows(meta.doctrineGroups, bots, runs);
  if (splitRows.length > 0) {
    out.push(
      '## Doctrine splits (strategy bots)',
      '',
      'Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".',
      '',
      ...table(['Bot', 'Doctrines', 'Runs', 'Wins', 'Win rate', 'Victory types', 'Median win tick'], splitRows, ['l', 'l', 'r', 'r', 'r', 'l', 'r']),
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
        ['Bot', ...reasons, `Bankrupt before tick ${EARLY_BANKRUPTCY_TICK} (share of finished runs, median tick)`, 'Of those, hosted fill < 0.5 in the last 26 wk', 'Top bankruptcy causes'],
        bots.map((b) => [
          b.id,
          ...reasons.map((r) => (b.defeats[r] ? `${b.defeats[r]} (${pct(b.defeats[r] / Math.max(1, b.losses), 0)})` : DASH)),
          b.earlyBankruptcies > 0 ? `${b.earlyBankruptcies} (${pct(b.earlyBankruptcies / Math.max(1, b.finished))}, ${fmtTick(b.medianEarlyBankruptcyTick)})` : DASH,
          b.earlyBankruptcies > 0 ? `${b.earlyBankruptLowFill} (${pct(b.earlyBankruptLowFill / b.earlyBankruptcies, 0)})` : DASH,
          fmtCounts(b.bankruptcyCauses ?? {}),
        ]),
        ['l', ...reasons.map(() => 'r' as const), 'r', 'r', 'l'],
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

  // Doctrine lift (bots.md §7): pick rate in all runs vs in wins, for each doctrine's carrier bot.
  out.push('## Doctrine lift (carrier bots)', '');
  out.push(
    "Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it " +
      '(< 1: the doctrine costs wins; the tuning lever is the doctrine\'s own modifiers).',
    '',
  );
  const nameOf = new Map(meta.doctrineGroups.flatMap((g) => g.options.map((o) => [o.id, o.name] as const)));
  out.push(
    ...table(
      ['Doctrine', 'Carrier (draw p)', 'Runs that own it', 'Wins that own it', 'Lift'],
      input.lift.map((l) => [
        `${nameOf.get(l.doctrine) ?? l.doctrine} (\`${l.doctrine}\`)`,
        l.carrier === null ? DASH : `${l.carrier} (${(l.drawP ?? 0).toFixed(2)})`,
        l.runShare === null ? DASH : pct(l.runShare, 0),
        l.winShare === null ? DASH : pct(l.winShare, 0),
        l.lift === null ? DASH : l.lift.toFixed(2),
      ]),
      ['l', 'l', 'r', 'r', 'r'],
    ),
    '',
  );

  // Degenerate-play watch (bots.md §7).
  const w = input.watch;
  out.push('## Degenerate-play watch', '');
  out.push(
    `Flagged **winning** runs per pattern (WARN at ≥ ${pct(WATCH.flaggedWinShare, 0)} of a bot's wins). ` +
      `Any probe winning ≥ ${pct(WATCH.probeWinMax, 0)} on Hard fails "No single dominant strategy".`,
    '',
  );
  out.push(
    ...table(
      ['Pattern', 'Flag a winning run when', 'Probe', ...w.rows.map((r) => r.bot)],
      PATTERNS.map((p) => [
        p.name,
        p.rule,
        p.probe ?? DASH,
        ...w.rows.map((r) => {
          const c = r.patterns[p.id];
          if (!c || r.wins === 0) return DASH;
          return `${c.flagged}/${r.wins}${c.warn ? ' **WARN**' : ''}`;
        }),
      ]),
      ['l', 'l', 'l', ...w.rows.map(() => 'r' as const)],
    ),
    '',
  );
  if (w.probes.length > 0) {
    out.push(
      ...table(
        ['Probe', 'Finished runs', 'Wins', 'Win rate', 'Parent bot (win rate)', 'Status'],
        w.probes.map((p) => [
          p.bot,
          p.runs,
          p.wins,
          pct(p.winRate),
          p.parent !== null && p.parentWinRate !== null ? `${p.parent} (${pct(p.parentWinRate)}; ${((p.parentWinRate - p.winRate) * 100).toFixed(1)} pp above)` : DASH,
          p.runs === 0 ? 'NO DATA' : !p.ok ? (meta.difficulty === 'hard' ? '**FAIL**' : '**WARN** (Hard decides)') : 'OK',
        ]),
        ['l', 'r', 'r', 'r', 'l', 'l'],
      ),
      '',
    );
  } else out.push('No probes in this run (add `--bots probes` or `--bots all`).', '');
  if (w.warnings.length > 0) out.push(...w.warnings.map((x) => `- WARN ${x}`), '');

  // Weak-bot alarm (bots.md §7): Normal vs Hard.
  out.push('## Weak-bot alarm (Normal vs Hard)', '');
  out.push(
    `WARN when a strategy bot wins < ${pct(WATCH.weakNormalMin, 0)} on Normal or not ≥ its Hard rate + ${WATCH.weakNormalOverHard * 100} pp: ` +
      'inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).',
    '',
  );
  if (input.weak.length === 0) out.push('No strategy-bot rates saved yet.', '');
  else {
    out.push(
      ...table(
        ['Bot', 'Normal', 'Hard', 'Status', 'Note'],
        input.weak.map((x) => [x.bot, x.normal === null ? DASH : pct(x.normal), x.hard === null ? DASH : pct(x.hard), x.status === 'WARN' ? '**WARN**' : x.status, x.note || DASH]),
        ['l', 'r', 'r', 'l', 'l'],
      ),
      '',
    );
  }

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

  // Event frequency.
  out.push('## Events', '');
  out.push(
    'Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). ' +
      `Scheduled = ${[...SCHEDULED_EVENTS].join(', ')} (quarterly while public); every column after it excludes them. ` +
      `"Max share" is the largest single event's share of a run's other events (runs with ≥ ${EVENT_SHARE_MIN}): median run / worst run. ` +
      'Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.',
    '',
  );
  const evRow = (id: string, e: EventSummary): (string | number)[] => [
    id,
    e.allPerYear.toFixed(2),
    e.scheduledPerYear.toFixed(2),
    e.perYear.toFixed(2),
    e.medianPerYear === null ? DASH : e.medianPerYear.toFixed(2),
    e.medianMaxShare === null ? DASH : `${pct(e.medianMaxShare, 0)} / ${pct(e.worstMaxShare ?? 0, 0)}`,
    e.patentSuitPerYear.toFixed(2),
    e.poachPerYear.toFixed(2),
    e.top.length === 0 ? DASH : e.top.map((t) => `${t.id} ${pct(t.share, 0)} (${t.perYear.toFixed(2)}/yr)`).join(', '),
  ];
  out.push(
    ...table(
      ['Bot', 'All events/yr', 'Scheduled/yr', 'Other events/yr', 'Other, median run /yr', 'Max share (median / worst)', 'patent_suit/yr', 'star_poached/yr', 'Top 5 other (share, per year)'],
      [...bots.map((b) => evRow(b.id, b.events)), evRow('all bots', summarizeEvents(runs))],
      ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'l'],
    ),
    '',
  );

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
    watch: input.watch,
    weakBotAlarm: input.weak,
    doctrineLift: input.lift,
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

// --- M27 chunk 3 pass 0: era milestone calibration (midlate-game.md §1.6 "Calibrating the targets") -------------

/** The bot whose end-of-era median sets each path's targets (§1.6). */
/**
 * The Market Cap bar a run faced: the threshold × (1 − its banked Market Cap fraction), as victoryBars computes it
 * (claims close before the Market Cap path opens, so the end-of-run bank is the bank during the hold).
 */
export function marketCapBarOf(r: Pick<RunRecord, 'eraGoals'> & Partial<Pick<RunRecord, 'difficulty'>>): number {
  const bank = r.eraGoals?.bank.marketCap ?? 0;
  const mult = r.difficulty !== undefined ? DIFFICULTY[r.difficulty].marketCapBarMult : 1;
  return BALANCE.victory.marketCap.threshold * mult * (1 - Math.min(1, Math.max(0, bank)));
}

/** The Legacy hold a difficulty sets before banking (victoryBars legacyHoldBase; M28 chunk D round 3). */
export function legacyHoldOf(difficulty: keyof typeof DIFFICULTY): number {
  return Math.round(BALANCE.victory.legacy.holdWeeks * DIFFICULTY[difficulty].legacyBarMult);
}

export const MILESTONE_CALIBRATION_BOT: Readonly<Record<string, string>> = {
  marketCap: 'saas',
  dominance: 'hardware',
  legacy: 'platform',
  moonshot: 'moonshot',
};

const MILESTONE_PATHS = ['marketCap', 'dominance', 'legacy', 'moonshot'] as const;

function fmtMetric(x: number | null): string {
  if (x === null) return DASH;
  return Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(3);
}

/**
 * M35 (m35-leftovers.md acceptance): per strategy bot, Σ contract research spend ÷ Σ revenue over all finished runs'
 * weeks in era 4+ and in eras 5–6, the same over the runs that used labs in eras 5–6, and the Dominance pass-0 figures:
 * the median era-6 margin x (5th-best qualifying share ÷ bar) and the median longest run of weeks at x ≥ 1.
 */
export function labsAndDominance(runs: readonly RunRecord[], botIds: readonly string[]): string[] {
  const rows: (string | number)[][] = [];
  const share = (spend: number, rev: number): string => (rev > 0 ? pct(spend / rev, 2) : DASH);
  for (const bot of botIds) {
    const mine = runs.filter((r) => r.bot === bot && r.outcome !== 'error' && r.labs);
    if (mine.length === 0) continue;
    let s4 = 0;
    let r4 = 0;
    let s56 = 0;
    let r56 = 0;
    let us = 0;
    let ur = 0;
    let using = 0;
    for (const r of mine) {
      const l = r.labs;
      if (!l) continue;
      s4 += l.spend4;
      r4 += l.revenue4;
      s56 += l.spend56;
      r56 += l.revenue56;
      if (l.spend56 > 0) {
        using += 1;
        us += l.spend56;
        ur += l.revenue56;
      }
    }
    const xs = mine.map((r) => r.dominance?.era6MedianX).filter((x): x is number => typeof x === 'number');
    const longest = mine.map((r) => r.dominance?.longestAtBar).filter((x): x is number => typeof x === 'number');
    const domWins = mine.filter((r) => r.outcome === 'won' && r.reason === 'dominance').length;
    rows.push([
      bot,
      mine.length,
      share(s4, r4),
      share(s56, r56),
      `${String(using)} · ${share(us, ur)}`,
      xs.length > 0 ? `${fmtX(median(xs))} (n ${String(xs.length)}; ${fmtX(quantile(xs, 0.25))}–${fmtX(quantile(xs, 0.75))})` : DASH,
      longest.length > 0 ? String(median(longest)) : DASH,
      domWins,
    ]);
  }
  if (rows.length === 0) return [];
  return [
    '## Contract research and the Dominance clock (M35)',
    '',
    'Labs: Σ contract research spend ÷ Σ revenue over every finished run\'s weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, ' +
      'and their share. Dominance: the median over runs of each run\'s era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).',
    '',
    ...table(['Bot', 'Runs', 'Labs ÷ revenue, era 4+', 'Era 5–6', 'Using labs (era 5–6) · share', 'Era-6 median x', 'Longest at bar (wk)', 'Dominance wins'], rows, ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r']),
    '',
  ];
}

function fmtX(x: number | null): string {
  return x === null ? DASH : x.toFixed(2);
}

/**
 * Per path, a table of every bot with milestone data: for each milestone era, the median end-of-era metric (n runs
 * that finished the era; p25–p75), the median best value held holdWeeks in a row, and the runs whose milestone was
 * met (met or claimed by the end). Then the suggested targets: the calibration bot's end-of-era medians.
 */
export function milestoneCalibration(runs: readonly RunRecord[], botIds: readonly string[], shadow: boolean): string[] {
  const M = BALANCE.victory.milestones;
  const eras: number[] = [];
  for (let e = M.fromEra; e <= M.toEra; e++) eras.push(e);
  const withData = runs.filter((r) => r.eraGoals !== null && r.outcome !== 'error');
  if (withData.length === 0) return [];
  const out: string[] = [
    '## Milestone calibration (M27 §1 pass 0)',
    '',
    `Era milestone metrics per bot${shadow ? ' (shadow mode: tracked, never claimed, nothing banked)' : ' (claims on: re-run with `--shadow-milestones` to calibrate)'}. ` +
      `"End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held ${String(M.holdWeeks)} weeks in a row within the era; ` +
      `"met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.`,
    '',
  ];
  const suggested: (string | number)[][] = [];
  for (const path of MILESTONE_PATHS) {
    const calib = MILESTONE_CALIBRATION_BOT[path] ?? '';
    const rows: (string | number)[][] = [];
    const suggestion: string[] = [];
    for (const bot of botIds) {
      const mine = withData.filter((r) => r.bot === bot);
      if (mine.length === 0) continue;
      const cells: (string | number)[] = [bot === calib ? `**${bot}** (calibrates)` : bot];
      for (const e of eras) {
        const ends = mine.map((r) => r.eraGoals?.endOfEra[path]?.[String(e)]).filter((x): x is number => x !== undefined);
        const helds = mine.map((r) => r.eraGoals?.held[path]?.[String(e)]).filter((x): x is number => x !== undefined);
        const met = mine.filter((r) => {
          const st = r.eraGoals?.status[path]?.[e - M.fromEra];
          return st === 'met' || st === 'claimed';
        }).length;
        const med = median(ends);
        cells.push(
          ends.length === 0 ? DASH : `${fmtMetric(med)} (n ${String(ends.length)}; ${fmtMetric(quantile(ends, 0.25))}–${fmtMetric(quantile(ends, 0.75))})`,
          fmtMetric(median(helds)),
          `${String(met)} (${pct(met / mine.length, 0)})`,
        );
        if (bot === calib) suggestion.push(fmtMetric(med));
      }
      rows.push(cells);
    }
    if (rows.length === 0) continue;
    const header = ['Bot', ...eras.flatMap((e) => [`Era ${String(e)} end`, `Era ${String(e)} held`, `Era ${String(e)} met`])];
    out.push(
      `### ${path} (target now ${eras.map((e) => fmtMetric(M.targets[path][e - M.fromEra] ?? null)).join(' / ')})`,
      '',
      ...table(header, rows, header.map((_, i) => (i === 0 ? 'l' : 'r'))),
      '',
    );
    suggested.push([path, calib, ...(suggestion.length > 0 ? suggestion : eras.map(() => DASH)), eras.map((e) => fmtMetric(M.targets[path][e - M.fromEra] ?? null)).join(' / ')]);
  }
  out.push(
    '### Suggested targets (calibration bot medians)',
    '',
    ...table(['Path', 'Bot', ...eras.map((e) => `Era ${String(e)}`), 'Current targets'], suggested, ['l', 'l', ...eras.map(() => 'r' as const), 'l']),
    '',
  );
  return out;
}
