import { memo, useRef } from 'react';
import { downloadSave, listSlots, loadFromSlot, parseSave } from '../persistence';
import type { SlotId } from '../persistence';
import { eraName } from '../era';
import { formatDate } from '../format';
import { useGameStore } from '../store';
import { ThemePicker } from './ThemePicker';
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
  return (
    <div className="speed-controls" data-tour="speed" role="group" aria-label="Game speed">
      {SPEEDS.map((s) => (
        <button
          key={s.speed}
          type="button"
          aria-pressed={speed === s.speed}
          title={`${s.label} (${s.key})`}
          onClick={() => setSpeed(s.speed)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
});

const DateEra = memo(function DateEra() {
  const tick = useGameStore((s) => s.game?.tick ?? 0);
  const era = useGameStore((s) => s.game?.world.era ?? 1);
  return (
    <span className="date-era">
      <time className="num" data-plain="">{formatDate(tick)}</time> <span className="era-badge">Era {era}: {eraName(era)}</span>
    </span>
  );
});

const AutosaveNote = memo(function AutosaveNote() {
  const at = useGameStore((s) => s.lastAutosaveTick);
  return (
    <span className="autosave-note muted" role="status" aria-live="polite" data-testid="autosave-note">
      {at === null ? 'Autosaves every quarter' : `Autosaved ${formatDate(at)}`}
    </span>
  );
});

const CompanyName = memo(function CompanyName() {
  const name = useGameStore((s) => s.game?.company.name ?? '');
  return <strong className="company-name">{name}</strong>;
});

export function SaveMenu() {
  const saveSlot = useGameStore((s) => s.saveSlot);
  const loadGame = useGameStore((s) => s.loadGame);
  const pushToast = useGameStore((s) => s.pushToast);
  const quit = useGameStore((s) => s.quitToMenu);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = (slot: SlotId) => {
    const r = loadFromSlot(slot);
    if (r.state) loadGame(r.state);
    else pushToast('error', r.error);
  };
  return (
    <details className="save-menu">
      <summary>Save / Load</summary>
      <div className="save-pop">
        {listSlots().map(({ slot, meta }) => (
          <div className="slot-row" key={String(slot)}>
            <span>{slot === 'auto' ? 'Autosave' : `Slot ${String(slot)}`}</span>
            {slot !== 'auto' && (
              <button type="button" onClick={() => saveSlot(slot)}>Save</button>
            )}
            <button type="button" disabled={!meta} onClick={() => load(slot)}>Load</button>
            <span className="muted">{meta ? `${meta.companyName}, ${formatDate(meta.tick)}` : 'empty'}</span>
          </div>
        ))}
        <button
          type="button"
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

export function TopBar() {
  return (
    <header className="top-bar" data-tour="topbar">
      <CompanyName />
      <DateEra />
      <SpeedControls />
      <AutosaveNote />
      <button type="button" onClick={() => useGameStore.getState().setHelp(true)} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">?</button>
      <ThemePicker />
      <SaveMenu />
    </header>
  );
}
