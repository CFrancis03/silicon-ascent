import { useRef, useState } from 'react';
import { backupMeta, describeSave, listSlots, loadBackup, loadFromSlot, parseSave } from '../persistence';
import { useReplaceSaveGuard } from '../components/useReplaceSaveGuard';
import type { SlotId } from '../persistence';
import { useGameStore } from '../store';
import { useMenuStore, MENU_TABS } from '../menuStore';
import { useProfileStore } from '../profile/profileStore';
import { formatDate } from '../format';
import { ModeToggle } from '../components/ModeToggle';
import { ThemePicker } from '../components/ThemePicker';
import { StartFooter } from '../components/StartFooter';
import { Tooltip } from '../components/Tooltip';
import { Leaderboard } from '../leaderboard/Leaderboard';
import { leaderboardConfigured } from '../leaderboard/config';
import { NewGame } from './newGame/NewGame';
import { Achievements } from './legacy/Achievements';
import { FounderTree } from './legacy/FounderTree';
import { LegacySummary } from './legacy/LegacySummary';

export function LoadPanel() {
  const loadGame = useGameStore((s) => s.loadGame);
  const pushToast = useGameStore((s) => s.pushToast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(0);
  void version;
  const slots = listSlots().filter((s) => s.meta);
  const backup = backupMeta();
  const guard = useReplaceSaveGuard();
  const load = (slot: SlotId) => {
    const r = loadFromSlot(slot);
    if (r.state) loadGame(r.state);
    else pushToast('error', r.error);
    setVersion((v) => v + 1);
  };
  return (
    <section className="panel">
      <h3 className="panel-title">Continue</h3>
      {slots.length === 0 && !backup && <p className="muted">No saves yet.</p>}
      <ul className="slot-list">
        {slots.map(({ slot, meta }) =>
          meta ? (
            <li key={String(slot)}>
              <button type="button" onClick={() => load(slot)}>
                Load {slot === 'auto' ? 'autosave' : `slot ${String(slot)}`}
              </button>{' '}
              {meta.companyName}, {formatDate(meta.tick)}, {meta.difficulty}
            </li>
          ) : null,
        )}
        {backup && (
          <li>
            <button
              type="button"
              onClick={() => {
                const r = loadBackup();
                if (r.state) loadGame(r.state);
                else pushToast('error', r.error);
              }}
            >
              Load backup autosave
            </button>{' '}
            {describeSave(backup, formatDate)}
          </li>
        )}
      </ul>
      {guard.dialog}
      <button type="button" onClick={() => fileRef.current?.click()}>Import JSON...</button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Import save file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          void file.text().then((text) => {
            const r = parseSave(text);
            if (r.state) {
              const st = r.state;
              guard.request(() => loadGame(st));
            } else pushToast('error', r.error);
          });
        }}
      />
    </section>
  );
}

/** Profile notices: a read-only (newer version) profile, a corrupt backup, refunds. */
function ProfileNotices() {
  const readOnly = useProfileStore((s) => s.readOnly);
  const warnings = useProfileStore((s) => s.warnings);
  const dismiss = useProfileStore((s) => s.dismissWarnings);
  if (!readOnly && warnings.length === 0) return null;
  return (
    <div className="profile-notices">
      {readOnly && (
        <p role="status" className="alert alert-warn" data-testid="profile-readonly">
          <strong>Read-only profile.</strong> It was saved by a newer version of the game. You can browse it and play runs, but nothing is
          written back: no purchases, no legacy points and no achievements are credited.
        </p>
      )}
      {warnings.map((w) => (
        <p key={w} role="status" className="alert alert-warn">{w}</p>
      ))}
      {warnings.length > 0 && <button type="button" className="link" onClick={dismiss}>Dismiss notices</button>}
    </div>
  );
}

function LpBalance() {
  const lp = useProfileStore((s) => s.profile.lp);
  const lifetime = useProfileStore((s) => s.profile.lifetimeLp);
  return (
    <Tooltip content={`Lifetime ${String(lifetime)} LP earned`}>
      <span className="lp-chip">
        <span className="lp-chip-label">Legacy points</span>
        <strong className="num" data-testid="lp-balance">{lp}</strong>
      </span>
    </Tooltip>
  );
}

export function StartScreen() {
  const tab = useMenuStore((s) => s.tab);
  const setTab = useMenuStore((s) => s.setTab);
  return (
    <div className="start-screen">
      <header className="start-head">
        <div>
          <h1>Silicon Ascent</h1>
          <p className="muted">From a garage in 1978 to a global giant, or a smoking crater.</p>
        </div>
        <div className="start-theme">
          <LpBalance />
          <ThemePicker />
          <ModeToggle />
        </div>
      </header>
      <nav className="menu-tabs" aria-label="Menu">
        {MENU_TABS.filter((t) => t.id !== 'leaderboard' || leaderboardConfigured()).map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      <ProfileNotices />
      {tab === 'play' && <NewGame extra={<LoadPanel />} />}
      {tab === 'founder' && <FounderTree />}
      {tab === 'achievements' && <Achievements />}
      {tab === 'legacy' && <LegacySummary />}
      {tab === 'leaderboard' && <Leaderboard />}
      <StartFooter />
    </div>
  );
}
