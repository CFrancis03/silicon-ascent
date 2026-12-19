// Help (docs/specs/tutorial.md §7): a modal with three tabs. Learn (glossary and "How to read this screen" cards),
// Tutorial (chapters, tips settings) and Shortcuts. Esc closes it; it remembers its last tab for the session.
import { useEffect, useMemo, useRef, useState } from 'react';
import { glossary, screenGuides } from '../../data';
import type { GlossaryEntry, ScreenGuide } from '../../data';
import { SHORTCUT_GROUPS } from '../shortcuts';
import { useGameStore } from '../store';
import { CHAPTERS } from '../tutorial/steps';
import { useNewGameChoice } from '../tutorial/newGameChoice';
import { usePrefs, soundIsOn } from '../prefs';
import type { YearCardMode } from '../prefs';
import { useReducedMotion } from '../feel/useReducedMotion';
import { useProfileStore } from '../profile/profileStore';
import { ALERTS } from '../../data/balance';
import { useTipsStore } from '../tutorial/tipsStore';
import { useTutorialStore } from '../tutorial/tutorialStore';
import { ConfirmButton } from './Confirm';
import { useHelpUi } from '../tutorial/helpUi';
import type { HelpTab } from '../tutorial/helpUi';
import { Tabs } from './Tabs';
import { fillLearn } from '../learnText';
import { PrivacyNote } from './PrivacyNote';
import { SupportLink } from './SupportLink';
import { FeedbackLink } from './FeedbackLink';
import { CopyRunSummary } from './CopyRunSummary';
import { WHATS_NEW, WHATS_NEW_ID } from '../whatsNew';

const SORTED_GLOSSARY: readonly GlossaryEntry[] = [...glossary].sort((a, b) => a.term.localeCompare(b.term));
const TERM_BY_ID = new Map(glossary.map((g) => [g.id, g]));

const guideText = (g: ScreenGuide): string => [g.title, g.purpose, ...g.read, g.watchOut].map(fillLearn).join(' ').toLowerCase();
const entryText = (e: GlossaryEntry): string => [e.term, ...(e.aliases ?? []), fillLearn(e.text)].join(' ').toLowerCase();

function GuideCard({ guide, onTerm }: { guide: ScreenGuide; onTerm: (id: string) => void }) {
  return (
    <div className="learn-guide">
      <p>{fillLearn(guide.purpose)}</p>
      <ol>
        {guide.read.map((l) => (
          <li key={l}>{fillLearn(l)}</li>
        ))}
      </ol>
      <p className="hint is-warn">Watch out: {fillLearn(guide.watchOut)}</p>
      <p className="hint">
        Words:{' '}
        {guide.terms.map((id, i) => (
          <span key={id}>
            {i > 0 && ', '}
            <button type="button" className="link" onClick={() => onTerm(id)}>{TERM_BY_ID.get(id)?.term ?? id}</button>
          </span>
        ))}
      </p>
    </div>
  );
}

function LearnTab() {
  const screen = useGameStore((s) => s.screen);
  const [query, setQuery] = useState('');
  const [focusId, setFocusId] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const guides = useMemo(() => screenGuides.filter((g) => q === '' || guideText(g).includes(q)), [q]);
  const entries = useMemo(() => SORTED_GLOSSARY.filter((e) => q === '' || entryText(e).includes(q)), [q]);
  const current = guides.find((g) => g.id === screen);
  const others = guides.filter((g) => g.id !== screen);
  useEffect(() => {
    if (focusId) document.getElementById(`gl-${focusId}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [focusId]);
  const jump = (id: string): void => {
    setQuery('');
    setFocusId(id);
  };
  return (
    <div className="learn" data-tour="help-learn-panel">
      <label className="field">
        <span>Search</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Words and screens" aria-label="Search Learn" />
      </label>
      {current && (
        <section className="panel learn-current" aria-label={`How to read ${current.title}`}>
          <h3 className="panel-title">How to read this screen: {current.title}</h3>
          <GuideCard guide={current} onTerm={jump} />
        </section>
      )}
      {others.length > 0 && (
        <div className="learn-others">
          {others.map((g) => (
            <details key={g.id} className="learn-fold" open={q !== ''}>
              <summary>{g.title}</summary>
              <GuideCard guide={g} onTerm={jump} />
            </details>
          ))}
        </div>
      )}
      <h3 className="panel-title">Glossary</h3>
      {entries.length === 0 && <p className="muted">Nothing matches.</p>}
      <dl className="learn-glossary">
        {entries.map((e) => (
          <div key={e.id} id={`gl-${e.id}`} className={`learn-entry${focusId === e.id ? ' is-focus' : ''}`}>
            <dt>{e.term}</dt>
            <dd>
              {fillLearn(e.text)}
              {e.seeAlso && e.seeAlso.length > 0 && (
                <span className="hint">
                  {' '}
                  See also:{' '}
                  {e.seeAlso.map((id, i) => (
                    <span key={id}>
                      {i > 0 && ', '}
                      <button type="button" className="link" onClick={() => jump(id)}>{TERM_BY_ID.get(id)?.term ?? id}</button>
                    </span>
                  ))}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function SoundSettings() {
  const sound = usePrefs((s) => s.sound);
  const setSound = usePrefs((s) => s.setSound);
  const reduced = useReducedMotion();
  return (
    <>
      <h3 className="panel-title">Sound</h3>
      <label className="check-row">
        <input type="checkbox" checked={soundIsOn(sound, reduced)} onChange={(e) => setSound({ on: e.target.checked })} /> Sound effects
      </label>
      <label className="check-row">
        Volume{' '}
        <input type="range" min={0} max={100} value={Math.round(sound.volume * 100)} aria-label="Volume" onChange={(e) => setSound({ volume: Number(e.target.value) / 100 })} />{' '}
        <span className="num">{Math.round(sound.volume * 100)}%</span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={sound.clicks} onChange={(e) => setSound({ clicks: e.target.checked })} /> Interface clicks
      </label>
      <p className="hint">Off by default if your system asks for reduced motion. Nothing plays before your first click or key press.</p>
    </>
  );
}

function TutorialTab() {
  const inGame = useGameStore((s) => s.game !== null);
  const completed = useTutorialStore((s) => s.completed);
  const begin = useTutorialStore((s) => s.begin);
  const enabled = useTipsStore((s) => s.enabled);
  const setEnabled = useTipsStore((s) => s.setEnabled);
  const resetSeen = useTipsStore((s) => s.resetSeen);
  const pauseOnMoney = usePrefs((s) => s.pauseOnMoney);
  const setPauseOnMoney = usePrefs((s) => s.setPauseOnMoney);
  const view = usePrefs((s) => s.view);
  const setView = usePrefs((s) => s.setView);
  const showAdvisor = usePrefs((s) => s.showAdvisor);
  const setShowAdvisor = usePrefs((s) => s.setShowAdvisor);
  const goalsPref = usePrefs((s) => s.showGoals);
  const setShowGoals = usePrefs((s) => s.setShowGoals);
  const finishedRuns = useProfileStore((s) => s.profile.totals.finished);
  const yearCard = usePrefs((s) => s.yearCard);
  const setYearCard = usePrefs((s) => s.setYearCard);
  const showGoalBar = usePrefs((s) => s.showGoalBar);
  const setShowGoalBar = usePrefs((s) => s.setShowGoalBar);
  const setHelp = useGameStore((s) => s.setHelp);
  return (
    <div className="learn-tutorial">
      <ul className="chapter-list">
        {CHAPTERS.map((c) => (
          <li key={c.id} className="chapter-row">
            <span>
              <strong>Chapter {c.id}: {c.name}</strong>{' '}
              <span className="muted">{c.steps.length} steps</span>{' '}
              {completed.includes(c.id) && <span className="tag is-good" aria-label={`Chapter ${String(c.id)} done`}>Done</span>}
            </span>
            {inGame ? (
              <button
                type="button"
                onClick={() => {
                  begin(c.id);
                  setHelp(false);
                }}
              >
                Start chapter {c.id}
              </button>
            ) : (
              <span className="hint">Start a game first</span>
            )}
          </li>
        ))}
      </ul>
      <h3 className="panel-title">Settings</h3>
      <label className="check-row">
        <input type="checkbox" checked={view === 'simple'} onChange={(e) => setView(e.target.checked ? 'simple' : 'detailed')} /> Simple view (fewer numbers per screen, V)
      </label>
      <label className="check-row">
        <input type="checkbox" checked={pauseOnMoney} onChange={(e) => setPauseOnMoney(e.target.checked)} /> Pause when money gets tight or research sits idle
      </label>
      <p className="hint">Stops the clock the first week cash reaches zero and the first week runway falls under the alert level, with a note saying why.</p>
      <SoundSettings />
      <label className="check-row">
        <input type="checkbox" checked={showAdvisor} onChange={(e) => setShowAdvisor(e.target.checked)} /> Show advisor
      </label>
      <p className="hint">Up to three survival fixes on the Dashboard, each with a Go button. Off brings the plain alerts back.</p>
      <label className="check-row">
        <input type="checkbox" checked={goalsPref ?? finishedRuns < ALERTS.checklist.showUntilRuns} onChange={(e) => setShowGoals(e.target.checked)} /> Show garage goals
      </label>
      <label className="check-row">
        <input type="checkbox" checked={showGoalBar} onChange={(e) => setShowGoalBar(e.target.checked)} /> Show the next goal bar
      </label>
      <label className="field">
        <span>Year-end report</span>
        <select value={yearCard} onChange={(e) => setYearCard(e.target.value as YearCardMode)} aria-label="Year-end report">
          <option value="yearly">Every year</option>
          <option value="every5">Every 5 years</option>
          <option value="off">Off</option>
        </select>
      </label>
      <p className="hint">A report card at the year end pauses the clock. Off never pauses; Finance still has it under Last year.</p>
      <h3 className="panel-title">Tips</h3>
      <label className="check-row">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Show tips
      </label>
      <p className="hint">Tips are one-time cards the first time something happens.</p>
      <div className="action-row">
        <ConfirmButton label="Reset tips" cost="Every tip can show again." onConfirm={resetSeen} />
        <ConfirmButton
          label="New game with tutorial"
          cost={inGame ? 'This leaves your current run. Save first if you want to keep it.' : 'Opens the New game screen.'}
          onConfirm={() => {
            useNewGameChoice.getState().setOpen(true);
            if (inGame) useGameStore.getState().quitToMenu();
            setHelp(false);
          }}
        />
      </div>
    </div>
  );
}

function ShortcutsTab() {
  return (
    <div className="help-groups">
      {SHORTCUT_GROUPS.map((g) => (
        <section key={g.title}>
          <h3 className="panel-title">{g.title}</h3>
          <dl className="help-list">
            {g.items.map((it) => (
              <div className="help-row" key={it.label}>
                <dt>
                  {it.keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </dt>
                <dd>{it.label}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]';

/** Recent player-facing changes. Opening it marks the list as seen, which clears the dot on the Help button. */
function NewsTab() {
  const setNewsSeen = usePrefs((s) => s.setNewsSeen);
  useEffect(() => setNewsSeen(WHATS_NEW_ID), [setNewsSeen]);
  return (
    <div className="news" data-testid="whats-new">
      <p className="hint">Recent changes, newest first.</p>
      <ul className="news-list">
        {WHATS_NEW.map((n) => (
          <li key={n.tag}>
            <h3><span className="tag">{n.tag}</span> {n.title}</h3>
            <p>{n.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "?" opens Help. Esc or the Close button dismisses it. */
export function Help() {
  const open = useGameStore((s) => s.helpOpen);
  const setHelp = useGameStore((s) => s.setHelp);
  const tab = useHelpUi((s) => s.tab);
  const setTab = useHelpUi((s) => s.setTab);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      const el = returnTo.current;
      returnTo.current = null;
      if (el?.isConnected) el.focus();
    };
  }, [open]);
  /** Keeps Tab and Shift+Tab inside the dialog. */
  const trapTab = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== 'Tab') return;
    const root = dialogRef.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getAttribute('aria-hidden') !== 'true' && el.tabIndex >= 0);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (!root.contains(active)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };
  if (!open) return null;
  return (
    <div className="modal-backdrop help-backdrop" onClick={() => setHelp(false)}>
      <div ref={dialogRef} className="modal panel help-overlay" role="dialog" aria-modal="true" aria-label="Help" onKeyDown={trapTab} onClick={(e) => e.stopPropagation()}>
        <h2>Help</h2>
        <Tabs
          label="Help sections"
          value={tab}
          onChange={(id) => setTab(id as HelpTab)}
          items={[
            { id: 'learn', label: 'Learn', tour: 'help-learn', content: <LearnTab /> },
            { id: 'tutorial', label: 'Tutorial', tour: 'help-tutorial', content: <TutorialTab /> },
            { id: 'shortcuts', label: 'Shortcuts', content: <ShortcutsTab /> },
            { id: 'news', label: "What's new", content: <NewsTab /> },
            { id: 'privacy', label: 'Privacy', content: <PrivacyNote /> },
          ]}
        />
        <div className="action-row">
          <button type="button" ref={closeRef} className="primary" onClick={() => setHelp(false)}>Close (Esc)</button>
          <SupportLink />
          <FeedbackLink />
          <CopyRunSummary />
        </div>
      </div>
    </div>
  );
}
