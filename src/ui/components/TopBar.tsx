import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { downloadSave, listSlots, loadFromSlot, parseSave } from '../persistence';
import type { SlotId } from '../persistence';
import { displayNet, displayRunway, eraCostOutlook, eraOutlook, runEndTick, sprintStatus } from '../../sim';
import { BALANCE } from '../../data/balance';
import { RunwayBreakdown } from './MoneyTooltips';
import { revealAnchor } from '../advisor/stage';
import { urgentCount, useAdvice } from '../advisor/useAdvice';
import '../advisor/advisor.css';
import { eraName } from '../era';
import { runEndLabel, runEndText } from '../endDate';
import { fmtMoney, fmtMoneyExact, fmtRunway, formatDate } from '../format';
import { Breakdown, Tooltip } from './Tooltip';
import { useGameStore } from '../store';
import { CountUp } from '../feel/CountUp';
import { usePrefs, soundIsOn } from '../prefs';
import { useReducedMotion } from '../feel/useReducedMotion';
import { ModeToggle } from './ModeToggle';
import { MoodChip } from './MoodChip';
import { ThemePicker } from './ThemePicker';
import { fmtScore, sprintChipText, sprintStartChanges, twistsOf, weeklyNumber } from '../weekly';
import { WHATS_NEW_ID } from '../whatsNew';
import type { Speed } from '../store';

const SPEEDS: { speed: Speed; label: string; key: string }[] = [
  { speed: 0, label: 'Pause', key: 'Space' },
  { speed: 1, label: '1x', key: '1' },
  { speed: 2, label: '2x', key: '2' },
  { speed: 4, label: '4x', key: '3' },
];

const SpeedControls = memo(function SpeedControls() {
  const speed = useGameStore((s) => s.speed);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const over = useGameStore((s) => s.game !== null && s.game.status !== 'running');
  if (over) {
    return (
      <div className="speed-controls is-over" data-tour="speed" role="group" aria-label="Game speed">
        <span className="muted">Run over</span>
      </div>
    );
  }
  return (
    <div className="speed-controls" data-tour="speed" role="group" aria-label="Game speed">
      {SPEEDS.map((s) => (
        <Tooltip key={s.speed} content={`${s.label} (${s.key})`} variant="control">
          <button type="button" aria-pressed={speed === s.speed} aria-label={s.label} onClick={() => setSpeed(s.speed)}>
            {s.speed === 0 ? (
              <>
                <span className="speed-word">{s.label}</span>
                <span className="speed-icon" aria-hidden="true">{'\u275A\u275A'}</span>
              </>
            ) : (
              s.label
            )}
          </button>
        </Tooltip>
      ))}
    </div>
  );
});

/** Era badge; its tooltip says when the next era can arrive. */
const EraBadge = memo(function EraBadge() {
  const era = useGameStore((s) => s.game?.world.era ?? 1);
  const game = useGameStore((s) => s.game);
  const outlook = game ? eraOutlook(game) : null;
  return (
    <Tooltip content={`Era ${era}: ${eraName(era)}. ${outlook?.text ?? ''}`.trim()}>
      <span className="era-badge" tabIndex={0} aria-label={`Era ${era}: ${eraName(era)}`}><i className="era-dot" aria-hidden="true" />Era {era}<span className="era-name">: {eraName(era)}</span></span>
    </Tooltip>
  );
});

const DateEra = memo(function DateEra() {
  const tick = useGameStore((s) => s.game?.tick ?? 0);
  const over = useGameStore((s) => s.game !== null && s.game.status !== 'running');
  // M39 G: a weekly sprint ends at its deadline.
  const end = useGameStore((s) => (s.game ? runEndTick(s.game, BALANCE) : BALANCE.time.endTick));
  return (
    <span className="date-era">
      {over && <span className="muted">Final </span>}
      <Tooltip content={<Breakdown rows={[['Today', formatDate(tick)], ['Run ends', runEndLabel(end)]]} total={['Time left', runEndText(tick, end).replace(/^Run ends [A-Za-z]+ \d+ \(/, '').replace(/\)$/, '')]} />}>
        <time className="num" data-plain="">{formatDate(tick)}</time>
      </Tooltip>{' '}
      <EraBadge />
      <MoodChip />
    </span>
  );
});

const Finances = memo(function Finances() {
  const g = useGameStore((s) => s.game);
  if (!g) return null;
  const rw = displayRunway(g);
  const net = displayNet(g);
  return (
    <div className="top-fin" aria-label="Cash and runway">
      <span className="top-stat">
        <span className="top-stat-label">Cash</span>
        <Tooltip content={<Breakdown rows={[['Exact balance', fmtMoneyExact(g.company.cash)], ['Net per week', fmtMoneyExact(net)]]} />}>
          <span className={`num top-stat-value ${g.company.cash <= 0 ? 'is-bad' : ''}`}><CountUp value={g.company.cash} format={fmtMoney} /></span>
        </Tooltip>
      </span>
      <span className="top-stat">
        <span className="top-stat-label">Runway</span>
        <Tooltip content={<RunwayBreakdown g={g} />}>
          <span className={`num top-stat-value ${eraCostOutlook(g)?.alert ? 'is-warn' : ''}`}>{rw === null ? 'Profitable' : fmtRunway(rw)}</span>
        </Tooltip>
      </span>
    </div>
  );
});

/** M31: how many survival items need attention; opens the Dashboard panel. Hidden with the advisor. */
const AdvisorChip = memo(function AdvisorChip() {
  const items = useAdvice();
  const n = urgentCount(items);
  if (n === 0) return null;
  const bad = items.some((i) => i.severity === 'bad');
  return (
    <Tooltip content="The advisor has survival fixes for you. Click to open them on the Dashboard." variant="control">
      <button
        type="button"
        className={`adv-chip${bad ? ' is-bad' : ''}`}
        onClick={() => {
          useGameStore.getState().setScreen('dashboard');
          revealAnchor('advisor');
        }}
      >
        {n} to fix
      </button>
    </Tooltip>
  );
});

const AutosaveNote = memo(function AutosaveNote() {
  const at = useGameStore((s) => s.lastAutosaveTick);
  const over = useGameStore((s) => s.game !== null && s.game.status !== 'running');
  if (over) return null;
  return (
    <span className="autosave-note muted" role="status" aria-live="polite" data-testid="autosave-note">
      {at === null ? 'Autosaves every quarter' : `Autosaved ${formatDate(at)}`}
    </span>
  );
});

const CompanyName = memo(function CompanyName() {
  const name = useGameStore((s) => s.game?.company.name ?? '');
  const ironman = useGameStore((s) => s.game?.meta.ironman ?? false);
  const broken = useGameStore((s) => s.game?.meta.ironmanBroken ?? false);
  const ranked = useGameStore((s) => s.game?.meta.ranked ?? false);
  const weekly = useGameStore((s) => s.game?.meta.weekly ?? null);
  // M39 G: a sprint's chip shows the sprint year; its tooltip the target and where founder value stands.
  const game = useGameStore((s) => s.game);
  const sprint = useMemo(() => (game && weekly?.sprint ? sprintStatus(game) : null), [game?.tick, game?.status, weekly]); // eslint-disable-line react-hooks/exhaustive-deps
  const startText = sprintStartChanges(game?.meta.scenarioId ?? '', weekly?.sprint ?? null).map((c) => c.text).join(' ');
  return (
    <>
      <strong className="company-name" title={name}>{name}</strong>
      {ranked && (
        <Tooltip content="Ranked run: garage start, no founder bonuses, Ironman. A finished, unbroken run can be submitted to the leaderboard.">
          <span className="tag ranked-badge">Ranked</span>
        </Tooltip>
      )}
      {weekly && (
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Challenge', `Week ${String(weeklyNumber(weekly.weekIndex))}: the same world for everyone`],
                ...(sprint
                  ? ([
                      ['Sprint target', `${fmtMoney(sprint.target)} founder value by ${runEndLabel(sprint.endTick)}`],
                      ['Founder value now', `${fmtMoney(sprint.wealth)} (calm markets), ${fmtScore(sprint.points)} points if it ended today`],
                    ] as [string, string][])
                  : []),
                ...(startText ? ([['Sprint start', startText]] as [string, string][]) : []),
                ...twistsOf(weekly.mutatorIds).map((t): [string, string] => [t.name, t.text]),
              ]}
              total={['Founder loadout', 'standard']}
            />
          }
        >
          <span className="tag weekly-tag" tabIndex={0} data-testid="weekly-tag">
            {sprint ? sprintChipText(sprint) : `Weekly · week ${String(weeklyNumber(weekly.weekIndex))}`}
          </span>
        </Tooltip>
      )}
      {ironman && (
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Saves', 'one autosave slot, every quarter'],
                ['Rollback', broken ? 'happened: this run is marked' : 'marks the run (reduced LP, no Brutal achievements; a ranked run can no longer be submitted)'],
              ]}
            />
          }
        >
          <span className={`tag ironman-badge ${broken ? 'is-broken' : ''}`}>{broken ? <><span className="tag-extra">Ironman broken</span><span className="tag-short" aria-hidden="true">Ironman !</span></> : 'Ironman'}</span>
        </Tooltip>
      )}
    </>
  );
});

export function SaveMenu() {
  const saveSlot = useGameStore((s) => s.saveSlot);
  const loadGame = useGameStore((s) => s.loadGame);
  const pushToast = useGameStore((s) => s.pushToast);
  const quit = useGameStore((s) => s.quitToMenu);
  const ironman = useGameStore((s) => s.game?.meta.ironman ?? false);
  const fileRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  // The menu's place in the top bar changes with the viewport, so keep the popup inside it by measuring on open.
  // Slot metadata means parsing whole saves from localStorage, so it is read only while the menu is open (not every tick).
  const [open, setOpen] = useState(false);
  const [rev, setRev] = useState(0);
  const slots = useMemo(() => (open ? listSlots() : []), [open, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const onToggle = (e: React.SyntheticEvent<HTMLDetailsElement>): void => {
    setOpen(e.currentTarget.open);
    const pop = popRef.current;
    if (!pop || !e.currentTarget.open) return;
    pop.style.translate = '';
    const r = pop.getBoundingClientRect();
    const margin = 8;
    const shift = r.left < margin ? margin - r.left : r.right > window.innerWidth - margin ? window.innerWidth - margin - r.right : 0;
    if (shift !== 0) pop.style.translate = `${String(shift)}px 0`;
  };
  const load = (slot: SlotId) => {
    const r = loadFromSlot(slot);
    if (r.state) loadGame(r.state);
    else pushToast('error', r.error);
  };
  return (
    <details className="save-menu" onToggle={onToggle}>
      <summary>Save / Load</summary>
      <div className="save-pop" ref={popRef}>
        {ironman && (
          <p className="hint is-warn" role="note">
            Ironman: one autosave slot, written every quarter and on quit. Manual saves and export are off; loading an older
            save marks the run as broken (reduced LP, no Brutal achievements; a ranked run can no longer be submitted).
          </p>
        )}
        {slots.filter(({ slot }) => !ironman || slot === 'auto').map(({ slot, meta }) => (
          <div className="slot-row" key={String(slot)}>
            <span>{slot === 'auto' ? 'Autosave' : `Slot ${String(slot)}`}</span>
            {slot !== 'auto' && (
              <button type="button" onClick={() => { saveSlot(slot); setRev((n) => n + 1); }}>Save</button>
            )}
            <button type="button" disabled={!meta} onClick={() => load(slot)}>Load</button>
            <span className="muted">{meta ? `${meta.companyName}, ${formatDate(meta.tick)}` : 'empty'}</span>
          </div>
        ))}
        <button
          type="button"
          disabled={ironman}
          onClick={() => {
            const g = useGameStore.getState().game;
            if (g) downloadSave(g);
          }}
        >
          Export JSON
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>Import JSON</button>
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
              if (r.state) loadGame(r.state);
              else pushToast('error', r.error);
            });
          }}
        />
        <button type="button" onClick={quit}>Quit to menu</button>
      </div>
    </details>
  );
}

const SoundButton = memo(function SoundButton() {
  const sound = usePrefs((s) => s.sound);
  const setSound = usePrefs((s) => s.setSound);
  const reduced = useReducedMotion();
  const on = soundIsOn(sound, reduced);
  return (
    <Tooltip content={on ? 'Sound on. Click to mute.' : 'Sound off. Click to turn on.'} variant="control">
      <button type="button" className="icon-btn" aria-pressed={on} aria-label="Sound" onClick={() => setSound({ on: !on })}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" />
          {on ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9l5 6M21 9l-5 6" />}
        </svg>
      </button>
    </Tooltip>
  );
});

/** M32: Simple | Detailed (hotkey V). Compact: it must not widen the top bar. */
const ViewSwitch = memo(function ViewSwitch() {
  const view = usePrefs((s) => s.view);
  const setView = usePrefs((s) => s.setView);
  return (
    <div className="view-switch" role="group" aria-label="Screen detail">
      {(['simple', 'detailed'] as const).map((v) => (
        <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} aria-label={v === 'simple' ? 'Simple' : 'Detailed'} title={v === 'simple' ? 'Simple view (V)' : 'Detailed view (V)'}>
          {v === 'simple' ? 'S' : 'D'}
        </button>
      ))}
    </div>
  );
});

/** Media-query flag for the header layout. */
function useMedia(query: string): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return narrow;
}

/** Below 1280 px every tool folds into the "more" menu; from 1280 to 1365 px only the theme and dark-mode settings do. */
function useNarrowBar(): boolean {
  return useMedia('(max-width: 1279px)');
}
function useMidBar(): boolean {
  return useMedia('(max-width: 1365px)');
}

/** "?" opens Help. A small dot (no extra width) marks an unseen What's new list; screen readers get it as a description. */
const HelpButton = memo(function HelpButton() {
  const fresh = usePrefs((s) => s.newsSeen !== WHATS_NEW_ID);
  return (
    <>
      <Tooltip content={fresh ? "Help, glossary, keyboard shortcuts (?). New: see What's new." : 'Help, glossary and keyboard shortcuts (?)'} variant="control">
        <button type="button" onClick={() => useGameStore.getState().setHelp(true)} aria-label="Help and shortcuts" aria-describedby={fresh ? 'news-dot-desc' : undefined} className={`icon-btn${fresh ? ' has-news' : ''}`}>
          ?
          {fresh && <span className="news-dot" aria-hidden="true" />}
        </button>
      </Tooltip>
      {fresh && <span id="news-dot-desc" className="sr-only">New: see What's new in Help.</span>}
    </>
  );
});

function OverflowMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && ref.current?.contains(e.target as Node)) return;
      if (ref.current) ref.current.open = false;
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <details className="more-menu" ref={ref} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary aria-label="More tools" title="More tools">{'\u22EF'}</summary>
      {open && (
        <div className="more-pop" role="group" aria-label="More tools">
          {children}
        </div>
      )}
    </details>
  );
}

export function TopBar() {
  const narrow = useNarrowBar();
  const mid = useMidBar();
  return (
    <header className="top-bar" data-tour="topbar">
      <CompanyName />
      <DateEra />
      <Finances />
      <AdvisorChip />
      <SpeedControls />
      <AutosaveNote />
      {narrow ? (
        <OverflowMenu>
          <ViewSwitch />
          <HelpButton />
          <SoundButton />
          <ThemePicker />
          <ModeToggle />
        </OverflowMenu>
      ) : (
        <div className="top-tools">
          <ViewSwitch />
          <HelpButton />
          <SoundButton />
          {mid ? (
            <OverflowMenu>
              <ThemePicker />
              <ModeToggle />
            </OverflowMenu>
          ) : (
            <>
              <ThemePicker />
              <ModeToggle />
            </>
          )}
        </div>
      )}
      <SaveMenu />
    </header>
  );
}
