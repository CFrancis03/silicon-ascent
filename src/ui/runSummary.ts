import { rulesHash, victoryPaths } from '../sim';
import type { GameState } from '../sim';
import { GAME_VERSION } from '../sim/version';
import { RUN_SUMMARY_MAX_CHARS } from './config';
import { eraName } from './era';
import { fmtMoney, formatMonthYear } from './format';
import { PATH_LABEL } from './pathLabels';

/** Labels a summary line may start with (allowlist: nothing else is ever written). */
export const SUMMARY_LABELS = [
  'Silicon Ascent run summary', 'Version', 'Rules', 'Difficulty', 'Seed', 'Ranked', 'Start', 'Era', 'Date', 'Cash',
  'Outcome', 'Score', 'Path progress', 'Company', 'Founder',
] as const;

/** Plain-text run summary for bug reports. No names unless `opts.names`; never any id, secret or save data. */
export function buildRunSummary(g: GameState, opts: { names: boolean }): string {
  const o = g.outcome;
  const lines: string[] = [
    'Silicon Ascent run summary',
    `Version: ${GAME_VERSION}`,
    `Rules: ${g.replay?.rulesHash ?? rulesHash()}`,
    `Difficulty: ${g.difficulty}`,
    `Seed: ${String(g.seed)}`,
    `Ranked: ${g.meta.ranked ? 'yes' : 'no'}`,
    `Start: ${g.meta.scenarioId}`,
    `Era: ${String(g.world.era)} (${eraName(g.world.era)})`,
    `Date: ${formatMonthYear(g.tick)} (week ${String(g.tick)})`,
    `Cash: ${fmtMoney(g.company.cash)}`,
    `Outcome: ${o === null ? 'running' : o.kind === 'victory' ? `Victory: ${PATH_LABEL[o.path]} (week ${String(o.tick)})` : `Defeat: ${o.reason} (week ${String(o.tick)})`}`,
  ];
  if (o !== null && g.victory.score) lines.push(`Score: ${Math.round(g.victory.score.total).toLocaleString('en-US')}`);
  const paths = victoryPaths(g).map((p) => `${PATH_LABEL[p.path]} ${String(Math.round(p.progress * 100))}%`);
  if (o !== null) paths.push(`best ${String(Math.round(g.victory.stats.peakProgress * 100))}%`);
  lines.push(`Path progress: ${paths.join(', ')}`);
  if (opts.names) {
    lines.push(`Company: ${g.company.name}`);
    const founder = g.company.staff.find((e) => e.isFounder)?.name ?? g.replay?.opts.founderName;
    if (founder) lines.push(`Founder: ${founder}`);
  }
  const text = lines.join('\n');
  return text.length <= RUN_SUMMARY_MAX_CHARS ? text : text.slice(0, RUN_SUMMARY_MAX_CHARS);
}

/** Title for the prefilled issue: version, difficulty and era only. */
export function feedbackTitle(g: GameState | null): string {
  return g ? `[Feedback] v${GAME_VERSION}, ${g.difficulty}, era ${String(g.world.era)}` : `[Feedback] v${GAME_VERSION}`;
}
