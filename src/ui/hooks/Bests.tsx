// M37 personal bests (hooks-m37.md §4.4): one line for the selected difficulty and scenario on the start screen, and
// the run against its records on the end screen, each with the next founder perk.
import type { ReactNode } from 'react';
import { gameData } from '../../data';
import { DIFFICULTY_LEVELS, bestDeltas, bestsFor, bestsTooShort, deltaText, nextPerk, nextPerkText } from '../../sim';
import type { BestDelta, Difficulty, GameState } from '../../sim';
import { fmtMoney } from '../format';
import { bestsText, bucketName, minYearsText, pts, years } from './hooksText';
import { useProfileStore } from '../profile/profileStore';
import './hooks.css';

function PerkLine() {
  const profile = useProfileStore((s) => s.profile);
  const perk = nextPerk(profile, gameData);
  if (!perk) return null;
  return (
    <p className="bests-line muted" data-testid="next-perk">
      Next perk: {nextPerkText(perk)}
    </p>
  );
}

/** Start screen: the chosen scenario's records for every difficulty (compact, the selected one marked) and the next perk. */
export function StartBests({ difficulty, scenarioId }: { difficulty: Difficulty; scenarioId: string }) {
  const profile = useProfileStore((s) => s.profile);
  return (
    <div className="ng-bests" aria-label="Personal bests">
      <ul className="bests-compact" data-testid="start-bests">
        {DIFFICULTY_LEVELS.map((d) => {
          const text = bestsText(bestsFor(profile, d, scenarioId));
          return (
            <li key={d} className={d === difficulty ? 'is-selected' : undefined} data-testid={`start-best-${d}`} aria-current={d === difficulty ? 'true' : undefined}>
              <strong>{d.charAt(0).toUpperCase() + d.slice(1)}:</strong> {text ?? 'no finished run'}
            </li>
          );
        })}
      </ul>
      <PerkLine />
    </div>
  );
}

function deltaLine(label: string, d: BestDelta, fmt: (n: number) => string, first: string): { text: string; record: boolean } | null {
  if (d.now === null) return null;
  if (d.best === null) return { text: `${label}: ${fmt(d.now)}, ${first}`, record: true };
  const t = deltaText(d, fmt);
  return t === null ? null : { text: `${label}: ${t}`, record: (d.delta ?? 0) > 0 };
}

/** End screen: the run against the records it found, then the LP and the next perk after the credit. */
export function EndBests({ g }: { g: GameState }) {
  const profile = useProfileStore((s) => s.profile);
  const readOnly = useProfileStore((s) => s.readOnly);
  const m = g.meta;
  const mine = m.profileId === profile.id && m.runId !== null;
  const summary = mine ? profile.history.find((h) => h.runId === m.runId) : undefined;
  const bucket = bucketName(g.difficulty, m.scenarioId);
  let body: ReactNode;
  if (m.weekly !== null) {
    body = <p className="bests-line muted">Weekly runs keep their own best for the week (above), not the {bucket} records.</p>;
  } else if (m.ironmanBroken) {
    body = <p className="bests-line muted">Save reloaded: not counted for bests.</p>;
  } else if (bestsTooShort(g)) {
    // M39 A: runs shorter than meta.bestMinWeeks never set a record (and their peak value is not shown against one).
    const lp = summary && !readOnly ? summary.lpFromScore + summary.lpFromAchievements + summary.lpFromWeekly : null;
    body = (
      <>
        <p className="bests-line muted" data-testid="bests-too-short">
          Not counted for bests (under {minYearsText()} played).
        </p>
        {lp !== null && (
          <p className="bests-line">
            LP gained: <strong className="num">+{lp}</strong>
          </p>
        )}
      </>
    );
  } else if (!summary || readOnly) {
    // Not credited here (read-only or unbound profile): the records, without deltas.
    body = (
      <p className="bests-line">
        <strong>{bucket}:</strong> {bestsText(bestsFor(profile, g.difficulty, m.scenarioId)) ?? 'No finished run yet'}
      </p>
    );
  } else {
    const d = bestDeltas(summary, g);
    const won = g.outcome?.kind === 'victory';
    const lines = d
      ? [
          deltaLine('Score', d.score, pts, `first run on ${bucket}: new best`),
          won ? deltaLine('Fastest win', d.winWeeks, years, 'your first win here') : null,
          deltaLine('Peak value', d.peakValue, fmtMoney, 'a first record'),
        ].filter((x) => x !== null)
      : [];
    const lp = summary.lpFromScore + summary.lpFromAchievements + summary.lpFromWeekly;
    body = (
      <>
        <ul className="bests-list" data-testid="end-bests">
          {lines.map((l) => (
            <li key={l.text} className={l.record ? 'is-record' : undefined}>
              {l.text}
            </li>
          ))}
        </ul>
        <p className="bests-line">LP gained: <strong className="num">+{lp}</strong></p>
      </>
    );
  }
  return (
    <section className="panel" aria-label="Personal bests" data-testid="end-bests-panel">
      <h3 className="panel-title">Personal bests</h3>
      {body}
      <PerkLine />
    </section>
  );
}
