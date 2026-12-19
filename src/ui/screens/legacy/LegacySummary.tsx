import { useRef, useState } from 'react';
import { gameData } from '../../../data';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { NODE_INDEX, outcomeLabel, scenarioById } from '../../profile/metaFormat';
import { downloadProfile, useProfileStore } from '../../profile/profileStore';
import { PATH_LABEL } from '../../pathLabels';
import { useGameStore } from '../../store';
import { PastWeeks } from './PastWeeks';

const pts = (n: number): string => Math.round(n).toLocaleString('en-US');

export function LegacySummary() {
  const profile = useProfileStore((s) => s.profile);
  const readOnly = useProfileStore((s) => s.readOnly);
  const importJson = useProfileStore((s) => s.importJson);
  const pushToast = useGameStore((s) => s.pushToast);
  const fileRef = useRef<HTMLInputElement>(null);
  /** A file of another profile waiting for the player's confirmation. */
  const [pending, setPending] = useState<{ text: string; message: string } | null>(null);
  const runImport = (text: string, confirmed: boolean): void => {
    const r = importJson(text, confirmed);
    if (r.kind === 'confirm') {
      setPending({ text, message: r.message });
      return;
    }
    setPending(null);
    if (r.kind === 'error') pushToast('error', r.error);
    else pushToast('info', r.backupKey === null ? 'Profile imported.' : `Profile imported. The previous profile was backed up as "${r.backupKey}".`);
  };
  const t = profile.totals;
  const spent = Object.values(profile.spent).reduce((a, b) => a + b, 0);
  const history = [...profile.history].reverse();
  return (
    <div className="legacy">
      <div className="stat-row">
        <section className="stat-card" aria-label="LP balance">
          <h3 className="stat-label">LP balance</h3>
          <Tooltip content={<Breakdown rows={[['Lifetime LP earned', pts(profile.lifetimeLp)], ['Spent', `-${pts(spent)}`]]} total={['Balance', pts(profile.lp)]} />}>
            <span className="stat-value num" data-testid="legacy-lp">{profile.lp}</span>
          </Tooltip>
          <div className="stat-sub">Spend it in the Founder tree</div>
        </section>
        <section className="stat-card" aria-label="Lifetime LP">
          <h3 className="stat-label">Lifetime LP</h3>
          <Tooltip content={<Breakdown rows={[['From run scores', pts(profile.history.reduce((n, h) => n + h.lpFromScore, 0))], ['From achievements', pts(profile.history.reduce((n, h) => n + h.lpFromAchievements, 0))]]} total={['Lifetime (history is capped at the last 50 runs)', pts(profile.lifetimeLp)]} />}>
            <span className="stat-value num">{profile.lifetimeLp}</span>
          </Tooltip>
        </section>
        <section className="stat-card" aria-label="Runs played">
          <h3 className="stat-label">Runs played</h3>
          <Tooltip content={<Breakdown rows={[['Finished', String(t.finished)], ['Won', String(t.wins)], ['Open (started, not finished)', String(profile.openRuns.length)]]} />}>
            <span className="stat-value num" data-testid="legacy-runs">{t.finished}</span>
          </Tooltip>
          <div className="stat-sub">{t.wins} won</div>
        </section>
        <section className="stat-card" aria-label="Best score">
          <h3 className="stat-label">Best score</h3>
          <Tooltip content={<Breakdown rows={[['Highest total score of any finished run', pts(t.bestScore)]]} />}>
            <span className="stat-value num" data-testid="legacy-best">{pts(t.bestScore)}</span>
          </Tooltip>
        </section>
      </div>
      <div className="legacy-cols">
        <section className="panel">
          <h3 className="panel-title">Wins by path</h3>
          {(Object.keys(PATH_LABEL) as (keyof typeof PATH_LABEL)[]).map((k) => (
            <div className="kv" key={k}><span>{PATH_LABEL[k]}</span><span className="num">{t.byPath[k]}</span></div>
          ))}
          <div className="kv"><span>Scenarios won</span><span className="num">{t.scenarioWins.length} of {gameData.scenarios.length}</span></div>
          <h3 className="panel-sub">Profile file</h3>
          <p className="hint">Separate from game saves. Export it to back it up or move it to another browser.</p>
          <div className="action-row">
            <button type="button" onClick={downloadProfile}>Export profile JSON</button>
            <button type="button" onClick={() => fileRef.current?.click()}>Import profile JSON...</button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Import profile file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              void file.text().then((text) => runImport(text, false));
            }}
          />
          {pending !== null && (
            <div className="confirm-box" role="group" aria-label="Confirm profile import">
              <div>{pending.message}</div>
              <div className="action-row">
                <button type="button" className="danger" onClick={() => runImport(pending.text, true)}>
                  Replace my profile
                </button>
                <button type="button" onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {readOnly && <p className="hint is-warn">This profile is read-only (newer version): imports and changes are not saved.</p>}
        </section>
        <section className="panel">
          <h3 className="panel-title">Run history</h3>
          {history.length === 0 ? (
            <p className="muted">No finished runs yet. Finish one to earn legacy points.</p>
          ) : (
            <div className="pr-table-wrap">
              <table className="data-table" aria-label="Run history">
                <thead>
                  <tr><th>Run</th><th>Scenario</th><th>Difficulty</th><th>Trait</th><th>Outcome</th><th className="num">Score</th><th className="num">LP</th></tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.runId}>
                      <td className="num">#{h.runId}</td>
                      <td>{scenarioById(h.scenarioId)?.name ?? h.scenarioId}</td>
                      <td>{h.difficulty}</td>
                      <td>{NODE_INDEX.get(h.traitId)?.name ?? h.traitId}</td>
                      <td>{outcomeLabel(h.outcome)}</td>
                      <td className="num">{pts(h.score)}</td>
                      <td className="num">
                        <Tooltip content={<Breakdown rows={[['From score', String(h.lpFromScore)], [`From ${String(h.newAchievements.length)} new achievements`, String(h.lpFromAchievements)]]} total={['LP', String(h.lpFromScore + h.lpFromAchievements)]} />}>
                          <span>+{h.lpFromScore + h.lpFromAchievements}</span>
                        </Tooltip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      <PastWeeks />
    </div>
  );
}
