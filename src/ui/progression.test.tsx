import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { PROFILE_STORAGE_KEY, PROFILE_VERSION, createGame, exportProfile, newProfile } from '../sim';
import type { GameState, MetaProfile } from '../sim';
import { App } from './App';
import { useMenuStore } from './menuStore';
import { useProfileStore } from './profile/profileStore';
import { useTreeUi } from './screens/techTree/uiStore';
import { useGameStore } from './store';
import { useTutorialStore } from './tutorial/tutorialStore';

const KEY = PROFILE_STORAGE_KEY;
const prof = (): MetaProfile => useProfileStore.getState().profile;
const stored = (): MetaProfile => JSON.parse(localStorage.getItem(KEY) ?? '{}') as MetaProfile;

/** Writes a profile to storage and reloads the store from it (the real load path). */
function setProfile(over: Partial<MetaProfile>): void {
  const p: MetaProfile = { ...newProfile('test-profile'), ...over };
  localStorage.setItem(KEY, exportProfile(p));
  act(() => useProfileStore.getState().reload());
}

const ALL_PASSIVES = ['seed-money', 'old-network', 'brand-heritage', 'talent-scout', 'lean-ops', 'clean-code', 'loyal-crew', 'keen-eye'];
const RICH: Partial<MetaProfile> = {
  lp: 500,
  lifetimeLp: 700,
  owned: ['generalist', 'hacker', 'tinkerer', 'dealmaker', 'visionary', 'second-slot', 'third-slot', ...ALL_PASSIVES],
  scenarios: ['garage-1978', 'beige-box-1986'],
};

beforeEach(() => {
  act(() => {
    useGameStore.getState().quitToMenu();
    localStorage.clear();
    useTutorialStore.getState().reset();
    useMenuStore.setState({ tab: 'play' });
    useProfileStore.getState().reload();
  });
});

function game(): GameState {
  return useGameStore.getState().game as GameState;
}

describe('profile persistence', () => {
  it('creates a fresh profile under its own key and keeps it across reloads', () => {
    const id = prof().id;
    expect(stored()).toMatchObject({ kind: 'silicon-ascent-profile', id, lp: 0 });
    act(() => useProfileStore.getState().reload());
    expect(prof().id).toBe(id);
  });

  it('keeps a corrupt profile as a backup, starts a new one and says so', () => {
    localStorage.setItem(KEY, '{definitely not json');
    act(() => useProfileStore.getState().reload());
    expect(localStorage.getItem(`${KEY}.corrupt-1`)).toBe('{definitely not json');
    expect(stored().kind).toBe('silicon-ascent-profile');
    expect(useProfileStore.getState().warnings.join(' ')).toMatch(/corrupt-1/);
    render(<App />);
    expect(screen.getByText(/kept as/)).toBeInTheDocument();
    // A second corrupt profile gets its own backup; the first is never overwritten.
    localStorage.setItem(KEY, '[]');
    act(() => useProfileStore.getState().reload());
    expect(localStorage.getItem(`${KEY}.corrupt-1`)).toBe('{definitely not json');
    expect(localStorage.getItem(`${KEY}.corrupt-2`)).toBe('[]');
  });

  it('shows a newer-version profile read-only with a notice and never writes to it', () => {
    const raw = JSON.stringify({ ...newProfile('future'), version: PROFILE_VERSION + 1, lp: 99, lifetimeLp: 99, futureField: true });
    localStorage.setItem(KEY, raw);
    act(() => useProfileStore.getState().reload());
    expect(useProfileStore.getState().readOnly).toBe(true);
    expect(prof().lp).toBe(99);
    render(<App />);
    expect(screen.getByTestId('profile-readonly')).toHaveTextContent(/newer version/);
    expect(useProfileStore.getState().buyNode('hacker')).toMatch(/read-only/);
    expect(useProfileStore.getState().creditRun(createGame({ seed: 1, difficulty: 'normal' }))).toBe(false);
    expect(localStorage.getItem(KEY)).toBe(raw);
  });

  it('exports and imports the profile as JSON, separately from saves', () => {
    setProfile({ ...RICH, lp: 42 });
    const json = useProfileStore.getState().exportJson();
    setProfile({ lp: 0 });
    // Same profile id: imported without a confirmation or a backup.
    expect(useProfileStore.getState().importJson(json)).toEqual({ kind: 'imported', backupKey: null });
    expect(prof().lp).toBe(42);
    expect(stored().lp).toBe(42);
    const bad = useProfileStore.getState().importJson('nope');
    expect(bad.kind === 'error' && bad.error).toMatch(/not valid JSON/);
    expect(prof().lp).toBe(42);
    expect(localStorage.getItem('silicon-ascent.save.auto')).toBeNull();
    expect(Object.keys(localStorage).filter((k) => k.includes('.backup-'))).toEqual([]);
  });

  it('importing another profile needs a confirmation and backs up the current one first', () => {
    setProfile({ ...RICH, lp: 42 });
    const mine = localStorage.getItem(KEY);
    const theirs = exportProfile({ ...newProfile('someone-else'), lp: 7 });
    const asked = useProfileStore.getState().importJson(theirs);
    expect(asked.kind).toBe('confirm');
    expect(asked.kind === 'confirm' && asked.message).toMatch(/different profile \(7 LP.*current profile \(42 LP/);
    // Nothing changed yet.
    expect(prof().id).toBe('test-profile');
    expect(localStorage.getItem(KEY)).toBe(mine);
    localStorage.setItem(`${KEY}.backup-1`, 'older backup');
    const done = useProfileStore.getState().importJson(theirs, true);
    expect(done).toEqual({ kind: 'imported', backupKey: `${KEY}.backup-2` });
    expect(localStorage.getItem(`${KEY}.backup-1`)).toBe('older backup'); // never overwritten
    expect(localStorage.getItem(`${KEY}.backup-2`)).toBe(mine);
    expect(prof()).toMatchObject({ id: 'someone-else', lp: 7 });
    expect(stored().id).toBe('someone-else');
  });

  it('the Legacy screen asks before replacing the profile with another one', async () => {
    setProfile({ ...RICH, lp: 42 });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Legacy' }));
    const file = new File([exportProfile({ ...newProfile('someone-else'), lp: 7 })], 'p.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText('Import profile file'), { target: { files: [file] } });
    const box = await screen.findByRole('group', { name: 'Confirm profile import' });
    expect(box).toHaveTextContent(/different profile/);
    fireEvent.click(within(box).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Confirm profile import' })).toBeNull();
    expect(prof().id).toBe('test-profile');
    fireEvent.change(screen.getByLabelText('Import profile file'), { target: { files: [file] } });
    fireEvent.click(within(await screen.findByRole('group', { name: 'Confirm profile import' })).getByRole('button', { name: 'Replace my profile' }));
    expect(prof().id).toBe('someone-else');
    expect(localStorage.getItem(`${KEY}.backup-1`)).not.toBeNull();
  });
});

describe('new game flow', () => {
  it('passes difficulty, scenario, loadout, run id and profile id into createGame', () => {
    setProfile(RICH);
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^hard/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Scenario Beige Box, 1986' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Trait Hacker' }));
    fireEvent.click(screen.getByRole('button', { name: 'Passive Seed Money' }));
    fireEvent.click(screen.getByRole('button', { name: 'Passive Old Network' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(game().difficulty).toBe('hard');
    expect(game().meta).toMatchObject({
      scenarioId: 'beige-box-1986',
      traitId: 'hacker',
      passiveIds: ['seed-money', 'old-network'],
      runId: 1,
      profileId: 'test-profile',
      ironman: false,
    });
    expect(prof().openRuns).toEqual([1]);
    expect(prof().nextRunId).toBe(2);
    expect(prof().loadout).toEqual({ traitId: 'hacker', passiveIds: ['seed-money', 'old-network'] });
    expect(stored().openRuns).toEqual([1]);
  });

  it('"New game with tutorial" runs in the garage on Normal (the chooser has no Hard), whatever else was picked', () => {
    setProfile(RICH);
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^hard/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Scenario Beige Box, 1986' }));
    fireEvent.click(screen.getByRole('button', { name: 'New game with tutorial' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start with tutorial' }));
    // E11: Hard is not offered, so the chooser opens on Normal (it used to open on Story).
    expect(game().difficulty).toBe('normal');
    expect(game().meta.scenarioId).toBe('garage-1978');
    expect(useTutorialStore.getState()).toMatchObject({ mode: 'active', chapter: 1 });
  });

  it('a read-only profile still starts a run, unbound', () => {
    localStorage.setItem(KEY, JSON.stringify({ ...newProfile('future'), version: PROFILE_VERSION + 1 }));
    act(() => useProfileStore.getState().reload());
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(game().meta.runId).toBeNull();
    expect(game().meta.profileId).toBeNull();
  });

  it('only owned traits and passives can be picked; slots limit the passives', () => {
    setProfile({ owned: ['generalist', 'hacker', 'seed-money', 'old-network'], lp: 0 });
    render(<App />);
    expect(screen.getByRole('radio', { name: 'Trait Tinkerer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Passive Talent Scout' })).toBeDisabled();
    // One base slot: the second owned passive is blocked until the first is removed.
    fireEvent.click(screen.getByRole('button', { name: 'Passive Seed Money' }));
    expect(screen.getByRole('button', { name: 'Passive Old Network' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Passive Seed Money' }));
    expect(screen.getByRole('button', { name: 'Passive Old Network' })).toBeEnabled();
  });

  it('shows the active bonuses, drawbacks and the total against the 15% cap', () => {
    setProfile(RICH);
    render(<App />);
    expect(screen.getByTestId('loadout-total')).toHaveTextContent('0.0%');
    fireEvent.click(screen.getByRole('radio', { name: 'Trait Visionary' }));
    const summary = screen.getByLabelText('Loadout summary');
    expect(within(summary).getByTestId('loadout-total')).toHaveTextContent('6.0%');
    expect(within(summary).getByText(/Moonshot cost -6%/)).toBeInTheDocument();
    expect(within(summary).getByText(/Burnout gain \+6%/)).toBeInTheDocument();
    for (const n of ['Seed Money', 'Old Network', 'Talent Scout']) fireEvent.click(screen.getByRole('button', { name: `Passive ${n}` }));
    expect(within(summary).getByTestId('loadout-total')).toHaveTextContent('15.0%');
    expect(summary).toHaveTextContent('of 15% cap');
    // A drawback is listed under Drawbacks, not Bonuses.
    expect(within(summary).getByText('Drawbacks').parentElement).toHaveTextContent('Burnout gain +6%');
  });
});

describe('scenario picker', () => {
  it('locked scenarios show their unlock condition and cannot be picked; unlocked ones can', () => {
    setProfile({ lp: 10 });
    render(<App />);
    const beige = screen.getByRole('radio', { name: 'Scenario Beige Box, 1986' });
    expect(beige).toBeDisabled();
    const card = beige.closest('.sc-card') as HTMLElement;
    expect(card).toHaveTextContent(/Locked/);
    expect(card).toHaveTextContent(/Earn "PC Revolution"/i);
    expect(card).toHaveTextContent(/pay 40 LP/);
    expect(card).toHaveTextContent('LP x0.90');
    expect(within(card).getByRole('button', { name: /^Unlock for 40 LP/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Scenario Garage, 1978' })).toBeEnabled();
  });

  it('buying a scenario with LP unlocks it after confirmation', () => {
    setProfile({ lp: 50 });
    render(<App />);
    const card = screen.getByRole('radio', { name: 'Scenario Beige Box, 1986' }).closest('.sc-card') as HTMLElement;
    fireEvent.click(within(card).getByRole('button', { name: /^Unlock for 40 LP/ }));
    expect(prof().scenarios).not.toContain('beige-box-1986');
    fireEvent.click(within(card).getByRole('button', { name: /Confirm/ }));
    expect(prof().scenarios).toContain('beige-box-1986');
    expect(prof().lp).toBe(10);
    expect(screen.getByRole('radio', { name: 'Scenario Beige Box, 1986' })).toBeEnabled();
  });
});

describe('founder tree', () => {
  function openTree(): void {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Founder tree' }));
  }

  it('shows owned, available, need-LP and locked states with the LP balance', () => {
    setProfile({ lp: 25, owned: ['generalist'] });
    openTree();
    expect(screen.getByTestId('founder-lp')).toHaveTextContent('25');
    expect(screen.getByText(/capped at 15% in total/)).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Generalist, Owned' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Hacker, Available' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Dealmaker, Need more LP' })).toBeInTheDocument();
    const locked = screen.getByRole('article', { name: 'Data Whisperer, Locked' });
    expect(locked).toHaveTextContent('Requires Hacker');
    expect(within(locked).getByRole('button', { name: 'Buy Data Whisperer' })).toBeDisabled();
  });

  it('buying a node asks for confirmation, spends the LP and persists', () => {
    setProfile({ lp: 25, owned: ['generalist'] });
    openTree();
    const card = screen.getByRole('article', { name: 'Hacker, Available' });
    fireEvent.click(within(card).getByRole('button', { name: 'Buy Hacker' }));
    expect(card).toHaveTextContent(/Spend 20 LP/);
    expect(prof().owned).not.toContain('hacker');
    fireEvent.click(within(card).getByRole('button', { name: /Confirm: Buy Hacker/ }));
    expect(prof().owned).toContain('hacker');
    expect(prof().lp).toBe(5);
    expect(stored().owned).toContain('hacker');
    expect(screen.getByRole('article', { name: 'Hacker, Owned' })).toBeInTheDocument();
    expect(screen.getByTestId('founder-lp')).toHaveTextContent('5');
    // Its dependent trait is now reachable (but unaffordable).
    expect(screen.getByRole('article', { name: 'Data Whisperer, Need more LP' })).toBeInTheDocument();
  });

  it('can be cancelled without spending', () => {
    setProfile({ lp: 25, owned: ['generalist'] });
    openTree();
    const card = screen.getByRole('article', { name: 'Hacker, Available' });
    fireEvent.click(within(card).getByRole('button', { name: 'Buy Hacker' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Cancel' }));
    expect(prof().lp).toBe(25);
  });
});

describe('achievements screen', () => {
  it('shows earned, locked and hidden states, rewards, unlocks and progress', () => {
    setProfile({ achievements: { 'ring-the-bell': { runId: 1, tick: 1000, difficulty: 'normal' } } });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Achievements' }));
    expect(screen.getByTestId('ach-count')).toHaveTextContent(`1 / ${String(gameData.achievements.length)}`);
    const earned = screen.getByRole('article', { name: 'Ring the Bell, earned' });
    expect(earned).toHaveTextContent('+3 LP');
    expect(earned).toHaveTextContent(/Run #1/);
    expect(earned).toHaveTextContent(/Unlocks Cloud Contender/);
    const locked = screen.getByRole('article', { name: 'Full House, locked' });
    expect(locked).toHaveTextContent('+2 LP');
    const hidden = screen.getAllByRole('article', { name: 'Hidden achievement' });
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden[0]).toHaveTextContent('???');
    const veteran = screen.getByRole('article', { name: 'Veteran, locked' });
    expect(veteran).toHaveTextContent('0 / 10 runs finished');
  });

  it('a hidden achievement shows ??? until it is earned', () => {
    setProfile({});
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Achievements' }));
    const hid = gameData.achievements.find((a) => a.hidden);
    expect(hid).toBeDefined();
    const card = document.querySelector(`[data-ach="${hid?.id ?? ''}"]`) as HTMLElement;
    expect(card).toHaveTextContent('???');
    expect(card).not.toHaveTextContent(hid?.name ?? 'x');
    setProfile({ achievements: { [hid?.id ?? '']: { runId: 1, tick: 10, difficulty: 'story' } } });
    expect((document.querySelector(`[data-ach="${hid?.id ?? ''}"]`) as HTMLElement)).toHaveTextContent(hid?.name ?? 'x');
  });

  it('toasts an achievement earned during the run, but not when loading a save', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    const g = game();
    act(() => useGameStore.setState({ game: { ...g, tick: g.tick + 1, meta: { ...g.meta, earned: [{ id: 'first-hire', tick: g.tick + 1 }] } } }));
    expect(screen.getByText(/Achievement: First Hire/)).toBeInTheDocument();
    // Loading a save that already has achievements is silent.
    act(() => useGameStore.getState().loadGame({ ...g, meta: { ...g.meta, earned: [{ id: 'first-ship', tick: 3 }] } }));
    expect(screen.queryByText(/Achievement: First Ship/)).toBeNull();
  });
});

describe('run end', () => {
  function startAndBankrupt(): void {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    const g = game();
    act(() => useGameStore.setState({ game: { ...g, company: { ...g.company, cash: -1e6, negativeCashWeeks: 99 } } }));
    act(() => useGameStore.getState().tick());
  }

  it('credits the profile exactly once, persists it, and survives re-render and reload', () => {
    startAndBankrupt();
    expect(game().status).not.toBe('running');
    const credited = prof();
    expect(credited.history).toHaveLength(1);
    expect(credited.totals.finished).toBe(1);
    expect(credited.openRuns).toEqual([]);
    expect(stored().history).toHaveLength(1);
    // Re-render, repeated credit calls, a reload from storage and loading the finished run again: no double credit.
    act(() => {
      useGameStore.getState().tick();
      useProfileStore.getState().creditRun(game());
      useProfileStore.getState().reload();
      useGameStore.getState().loadGame(game());
      useProfileStore.getState().creditRun(game());
    });
    expect(prof().history).toHaveLength(1);
    expect(prof().lp).toBe(credited.lp);
    expect(prof().lifetimeLp).toBe(credited.lifetimeLp);
    expect(stored().totals.finished).toBe(1);
  });

  it('shows the LP breakdown base x difficulty x scenario on the score screen', () => {
    setProfile(RICH);
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^hard/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Scenario Beige Box, 1986' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    const g = game();
    const score = { outcome: 5000, wealth: 2000, tech: 1000, market: 500, speed: 1500, subtotal: 10000, difficultyMult: 1.6, total: 16000, legacyPoints: 28, founderWealth: 3_000_000 };
    act(() => {
      useGameStore.setState({
        game: { ...g, status: 'won', outcome: { kind: 'victory', path: 'marketCap', tick: g.tick + 5 }, victory: { ...g.victory, score } },
      });
      useProfileStore.getState().creditRun(game());
    });
    const calc = screen.getByLabelText('LP breakdown');
    expect(calc).toHaveTextContent('10,000');
    expect(calc).toHaveTextContent('x1.60');
    expect(calc).toHaveTextContent('16,000');
    expect(calc).toHaveTextContent('x0.90');
    expect(calc).toHaveTextContent('500');
    expect(screen.getByTestId('lp-from-score')).toHaveTextContent('28');
    const summary = prof().history[0];
    expect(summary?.lpFromScore).toBe(28);
    expect(screen.getByTestId('lp-earned')).toHaveTextContent(`+${String(28 + (summary?.lpFromAchievements ?? 0))}`);
    // New achievements (end-of-run ones included) and their LP are listed.
    const list = screen.getByTestId('run-achievements');
    expect(list).toHaveTextContent('Hard Won');
    expect(list).toHaveTextContent('+10 LP');
    expect(screen.getByRole('button', { name: 'Open the Founder tree' })).toBeInTheDocument();
  });

  it('says so when the run is not linked to the profile', () => {
    render(<App />);
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const score = { outcome: 5000, wealth: 0, tech: 0, market: 0, speed: 0, subtotal: 5000, difficultyMult: 1, total: 5000, legacyPoints: 10, founderWealth: 0 };
    act(() => useGameStore.getState().loadGame({ ...g, status: 'won', outcome: { kind: 'victory', path: 'legacy', tick: 10 }, victory: { ...g.victory, score } }));
    expect(screen.getByText(/not linked to your profile/)).toBeInTheDocument();
    expect(prof().history).toHaveLength(0);
  });

  it('Open the Founder tree leads to the tree on the menu', () => {
    startAndBankrupt();
    fireEvent.click(screen.getByRole('button', { name: 'Open the Founder tree' }));
    expect(useGameStore.getState().game).toBeNull();
    expect(screen.getByTestId('founder-lp')).toBeInTheDocument();
  });
});

describe('legacy summary', () => {
  it('shows LP, lifetime LP, runs, best score and the run history', () => {
    setProfile({
      lp: 12,
      lifetimeLp: 80,
      totals: { finished: 2, wins: 1, byPath: { marketCap: 1, dominance: 0, moonshot: 0, legacy: 0 }, scenarioWins: ['garage-1978'], bestScore: 12345 },
      history: [
        { runId: 1, scenarioId: 'garage-1978', difficulty: 'hard', traitId: 'hacker', outcome: { kind: 'victory', path: 'marketCap', tick: 900 }, score: 12345, lpFromScore: 24, lpFromAchievements: 6, newAchievements: [], weekIndex: null, lpFromWeekly: 0, bestBefore: null },
        { runId: 2, scenarioId: 'web-1995', difficulty: 'normal', traitId: 'generalist', outcome: { kind: 'defeat', reason: 'bankruptcy', tick: 1000 }, score: 300, lpFromScore: 0, lpFromAchievements: 1, newAchievements: [], weekIndex: null, lpFromWeekly: 0, bestBefore: null },
      ],
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Legacy' }));
    expect(screen.getByTestId('legacy-lp')).toHaveTextContent('12');
    expect(screen.getByTestId('legacy-runs')).toHaveTextContent('2');
    expect(screen.getByTestId('legacy-best')).toHaveTextContent('12,345');
    const table = screen.getByRole('table', { name: 'Run history' });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(table).toHaveTextContent('Won: Market cap');
    expect(table).toHaveTextContent('Bankrupt');
  });
});

describe('brutal ironman', () => {
  it('warns on the new-game screen and starts an ironman run marked in the profile', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^brutal/ }));
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(/Ironman rules/);
    expect(note).toHaveTextContent(/one autosave slot/);
    expect(note).toHaveTextContent(/rollback/);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(game().meta.ironman).toBe(true);
    expect(prof().ironman[String(game().meta.runId)]).toBe(0);
    expect(screen.getByText('Ironman')).toBeInTheDocument();
  });

  it('disables manual saves, records autosaves and marks a rollback', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^brutal/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    act(() => useGameStore.getState().saveSlot(1));
    expect(localStorage.getItem('silicon-ascent.save.1')).toBeNull();
    expect(screen.getByText(/manual saves are disabled/i)).toBeInTheDocument();
    const early = game();
    for (let i = 0; i < 13; i += 1) act(() => useGameStore.getState().tick());
    expect(prof().ironman[String(early.meta.runId)]).toBe(13);
    // Rolling back to the start marks the run broken and tells the player.
    act(() => useGameStore.getState().loadGame(early));
    expect(game().meta.ironmanBroken).toBe(true);
    expect(screen.getByText(/Ironman broken/i, { selector: '.toast' })).toBeInTheDocument();
    expect(screen.getByText('Ironman broken')).toBeInTheDocument();
  });
});

describe('tech tree search', () => {
  it('Esc in the search box blurs it without clearing the selection', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    act(() => {
      useGameStore.getState().setScreen('tech');
      useTreeUi.getState().select('hw_dram_chips');
    });
    const box = screen.getByRole<HTMLInputElement>('searchbox');
    box.focus();
    expect(document.activeElement).toBe(box);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(document.activeElement).not.toBe(box);
    expect(useTreeUi.getState().selected).toBe('hw_dram_chips');
    // A second Esc (focus no longer in a text box) closes the selection.
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useTreeUi.getState().selected).toBeNull();
  });
});
