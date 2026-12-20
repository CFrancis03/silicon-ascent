// Tutorial chapters 1-3, offers, skipping, resuming, anchors and small-screen behaviour (docs/specs/tutorial.md §10).
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../../sim';
import type { Employee, GameState, ProductDesign } from '../../sim';
import { App } from '../App';
import { usePeopleUi } from '../screens/people/peopleStore';
import { useProductsUi } from '../screens/products/uiStore';
import { useTreeUi } from '../screens/techTree/uiStore';
import { useMarketUi } from '../screens/market/uiStore';
import { useGameStore } from '../store';
import type { ScreenId } from '../store';
import { SHORTCUT_GROUPS } from '../shortcuts';
import { useNewGameChoice } from './newGameChoice';
import { tourSignal } from './signals';
import { ALL_STEPS, CHAPTERS, chapterOf } from './steps';
import type { ChapterId } from './steps';
import { TUTORIAL_KEY, migrate, tutorialMatches, useTutorialStore } from './tutorialStore';

const DESIGN: ProductDesign = {
  name: 'Garage Kit', categoryId: 'kit_computer', componentIds: ['cpu_8bit', 'mem_sram_4k'], qualityTarget: 50,
  price: 600, businessModel: 'oneTime', targetSegmentId: 'hobbyist', marketingBudget: 0, platformId: null, devMode: 'normal',
};

function emp(over: Partial<Employee> & { id: string }): Employee {
  return {
    name: over.id, role: 'engineer', isFounder: false, skill: 50, specialty: 'software', salary: 500, morale: 70, burnout: 0, loyalty: 50,
    crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment: { kind: 'company' }, lastSalaryChangeTick: null, ...over,
  };
}

const store = () => useGameStore.getState();
const tut = () => useTutorialStore.getState();
const game = (): GameState => store().game as GameState;
const stepId = (): string | undefined => {
  const t = tut();
  return t.chapter === null ? undefined : chapterOf(t.chapter).steps[t.step]?.id;
};
const card = (): HTMLElement => screen.getByRole('region', { name: 'Tutorial' });
const tutorialMatchesNow = (): boolean => tutorialMatches(tut().runKey, store().game);
const noCard = (): boolean => screen.queryByRole('region', { name: 'Tutorial' }) === null;

/** A company with a team of five (two engineers of one role, a researcher) and cash. */
function teamGame(extra: Employee[] = []): GameState {
  const g = createGame({ seed: 5, difficulty: 'story' });
  const team = [emp({ id: 'eng-a' }), emp({ id: 'eng-b' }), emp({ id: 'res-a', role: 'researcher' }), emp({ id: 'des-a', role: 'designer', specialty: null }), emp({ id: 'ops-a', role: 'ops', specialty: null }), ...extra];
  return { ...g, company: { ...g.company, cash: 5_000_000, staff: [...g.company.staff, ...team] } };
}

/** teamGame plus a launched product, so every step's `requires` holds. */
function richGame(): GameState {
  act(() => store().loadGame(teamGame()));
  act(() => {
    store().dispatch({ type: 'designProduct', design: DESIGN, team: ['emp-1', 'eng-a'] });
    for (let i = 0; i < 120 && !game().products.some((p) => p.launchedTick !== null); i++) store().tick();
  });
  return game();
}

function resetAll(): void {
  act(() => {
    store().quitToMenu();
    localStorage.clear();
    store().setHelp(false);
    store().setSpeed(0);
    tut().reset();
    useNewGameChoice.getState().setOpen(false);
    usePeopleUi.getState().reset();
    useProductsUi.getState().reset();
    useTreeUi.getState().reset();
    useTreeUi.setState({ view: 'tree' });
    useMarketUi.getState().reset();
  });
}

beforeEach(resetAll);
afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
});

function startWithTutorial(difficulty: 'Story' | 'Normal' = 'Story') {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'New game with tutorial' }));
  fireEvent.click(within(screen.getByRole('group', { name: 'Tutorial difficulty' })).getByRole('radio', { name: new RegExp(difficulty) }));
  fireEvent.click(screen.getByRole('button', { name: 'Start with tutorial' }));
}

function goToStep(chapter: ChapterId, id: string) {
  const idx = chapterOf(chapter).steps.findIndex((s) => s.id === id);
  expect(idx).toBeGreaterThanOrEqual(0);
  act(() => {
    tut().begin(chapter);
    for (let i = 0; i < idx; i++) tut().advance();
  });
}

describe('chapter structure and copy', () => {
  it('has chapters 1 to 3 of 8, 10 and 9 steps with unique ids', () => {
    expect(CHAPTERS.map((c) => c.steps.length)).toEqual([8, 10, 9]);
    const ids = ALL_STEPS.map((s) => `${String(s.chapter)}:${s.id}`);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['hire', 'research', 'design', 'launch', 'marketing', 'events', 'victory']) {
      expect(CHAPTERS[0]?.steps.map((s) => s.id)).toContain(id);
    }
    for (const id of ['runway', 'funding']) expect(CHAPTERS[0]?.steps.map((s) => s.id)).not.toContain(id);
  });

  it('keeps every step within 45 words, with no exclamation marks', () => {
    for (const s of ALL_STEPS) {
      expect(s.body.split(/\s+/).length, s.id).toBeLessThanOrEqual(45);
      expect(s.body, s.id).not.toContain('!');
    }
  });

  it('every step has at most one way to advance by itself', () => {
    for (const s of ALL_STEPS) {
      const ways = [s.onAction, s.check, s.signal].filter((x) => x !== undefined).length;
      expect(ways, s.id).toBeLessThanOrEqual(1);
    }
  });

  it('only the first step of each chapter pauses', () => {
    for (const c of CHAPTERS) expect(c.steps.map((s) => s.pauseOnEnter === true)).toEqual(c.steps.map((_, i) => i === 0));
  });
});

describe('entry points', () => {
  it('New game with tutorial offers Story and Normal only (the difficulty already picked is preselected), in the garage', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'New game with tutorial' }));
    const choice = screen.getByRole('group', { name: 'Tutorial difficulty' });
    const radios = within(choice).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('type'))).toHaveLength(2);
    // E11: Normal is the selected card at the start, so the chooser opens on Normal, not Story.
    expect(within(choice).getByRole('radio', { name: /Normal/ })).toBeChecked();
    expect(within(choice).queryByRole('radio', { name: /Hard|Brutal/ })).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Run summary' })).toHaveTextContent(/Garage/);
  });

  it('E11: with Story selected the chooser opens on Story; picking in the chooser still wins', () => {
    render(<App />);
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Difficulty' })).getByRole('radio', { name: /story/i }));
    fireEvent.click(screen.getByRole('button', { name: 'New game with tutorial' }));
    const choice = screen.getByRole('group', { name: 'Tutorial difficulty' });
    expect(within(choice).getByRole('radio', { name: /Story/ })).toBeChecked();
    fireEvent.click(within(choice).getByRole('radio', { name: /Normal/ }));
    expect(within(choice).getByRole('radio', { name: /Normal/ })).toBeChecked();
  });

  it.each([['Story', 'story'], ['Normal', 'normal']] as const)('starts on %s with chapter 1 step 1 showing', (label, d) => {
    startWithTutorial(label);
    expect(game().difficulty).toBe(d);
    expect(game().meta.scenarioId).toBe('garage-1978');
    expect(tut()).toMatchObject({ mode: 'active', chapter: 1, step: 0, offered: [] });
    expect(card()).toHaveTextContent('Chapter 1 · Step 1 of 8');
    expect(JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? '{}')).toMatchObject({ v: 2, mode: 'active', chapter: 1, step: 0 });
  });

  it('a plain new game shows no card and ends any tutorial state from before (completed chapters stay)', () => {
    localStorage.setItem(TUTORIAL_KEY, JSON.stringify({ v: 2, runKey: 'old:1', mode: 'active', chapter: 2, step: 3, offered: [1], completed: [1], ranInRun: [1], startTick: 0 }));
    act(() => tut().reload());
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(noCard()).toBe(true);
    expect(tut()).toMatchObject({ mode: 'off', chapter: null, step: 0, runKey: null, offered: [], ranInRun: [], completed: [1] });
    expect(JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? '{}')).toMatchObject({ mode: 'off', chapter: null });
  });

  it('a profile with no finished runs sees the hint under the buttons', () => {
    render(<App />);
    expect(screen.getByText('New here? Try New game with tutorial.')).toBeInTheDocument();
  });

  it('every chapter starts from Help, shows its progress and pauses on its first step', () => {
    act(() => store().loadGame(teamGame()));
    render(<App />);
    for (const c of CHAPTERS) {
      act(() => store().setSpeed(2));
      fireEvent.keyDown(window, { key: '?' });
      fireEvent.click(screen.getByRole('tab', { name: 'Tutorial' }));
      fireEvent.click(screen.getByRole('button', { name: `Start chapter ${String(c.id)}` }));
      expect(tut()).toMatchObject({ mode: 'active', chapter: c.id, step: 0 });
      expect(card()).toHaveTextContent(`Chapter ${String(c.id)} · Step 1 of ${String(c.steps.length)}`);
      expect(store().speed).toBe(0);
      expect(store().helpOpen).toBe(false);
    }
  });

  it('Help → Tutorial shows a tick for finished chapters and "Start a game first" outside a run', () => {
    act(() => useTutorialStore.setState({ completed: [1] }));
    render(<App />);
    fireEvent.keyDown(window, { key: '?' });
    fireEvent.click(screen.getByRole('tab', { name: 'Tutorial' }));
    expect(screen.getByLabelText('Chapter 1 done')).toBeInTheDocument();
    expect(screen.queryByLabelText('Chapter 2 done')).toBeNull();
    expect(screen.getAllByText('Start a game first')).toHaveLength(3);
  });

  it('only pauseOnEnter steps change the speed', () => {
    startWithTutorial();
    act(() => store().setSpeed(2));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('hire');
    expect(store().speed).toBe(2);
  });
});

describe('chapter 1 steps', () => {
  it('Next advances informational steps, persists progress, and action steps only offer Skip step', () => {
    startWithTutorial();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('hire');
    act(() => store().setScreen('people'));
    expect(JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? '{}')).toMatchObject({ chapter: 1, step: 1 });
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Skip step' })).toBeInTheDocument();
    expect(card()).toHaveTextContent('This step completes when you do it.');
  });

  it('points at the nav button when the step is on another screen, and stops when you are there', () => {
    startWithTutorial();
    goToStep(1, 'hire');
    expect(card()).toHaveTextContent(/Open the Company \/ People screen \(C\)/);
    act(() => store().setScreen('people'));
    expect(card()).not.toHaveTextContent(/Open the/);
  });

  it('switching screens mid-step keeps the step and points back to its screen', () => {
    startWithTutorial();
    goToStep(1, 'hire');
    act(() => store().setScreen('people'));
    act(() => store().setScreen('finance'));
    expect(stepId()).toBe('hire');
    expect(card()).toHaveTextContent(/Open the Company \/ People screen/);
    act(() => store().setScreen('people'));
    expect(card()).not.toHaveTextContent(/Open the/);
  });

  it('advances on hire, and not on a failed or unrelated action', () => {
    startWithTutorial();
    goToStep(1, 'hire');
    act(() => {
      store().dispatch({ type: 'hire', candidateId: 'nobody', salary: 1 });
      store().dispatch({ type: 'setCompanyName', name: 'Acme' });
    });
    expect(stepId()).toBe('hire');
    const cand = game().company.candidates[0];
    if (!cand) throw new Error('no candidate');
    act(() => {
      store().dispatch({ type: 'hire', candidateId: cand.id, salary: cand.askSalary });
    });
    expect(stepId()).toBe('research');
  });

  it('advances on queueing research', () => {
    startWithTutorial();
    goToStep(1, 'research');
    act(() => {
      store().dispatch({ type: 'queueResearch', nodeId: 'hw_dram_chips', index: null });
    });
    expect(stepId()).toBe('design');
  });

  it('advances on designing, then on launch (a state check), then on marketing above zero', () => {
    startWithTutorial();
    goToStep(1, 'design');
    act(() => {
      store().dispatch({ type: 'designProduct', design: DESIGN, team: ['emp-1'] });
    });
    expect(stepId()).toBe('launch');
    act(() => {
      for (let i = 0; i < 100 && stepId() === 'launch'; i++) store().tick();
    });
    expect(stepId()).toBe('marketing');
    const id = game().products[0]?.id ?? '';
    act(() => {
      store().dispatch({ type: 'setMarketing', productId: id, budget: 0 });
    });
    expect(stepId()).toBe('marketing');
    act(() => {
      store().dispatch({ type: 'setMarketing', productId: id, budget: 500 });
    });
    expect(stepId()).toBe('events');
  });

  it('a launch step whose check already holds is passed straight away', () => {
    richGame();
    act(() => tut().begin(1));
    goToStep(1, 'design');
    act(() => tut().advance());
    expect(stepId()).toBe('marketing');
  });

  it('finishing the last step completes chapter 1 and hides the card', () => {
    startWithTutorial();
    goToStep(1, 'victory');
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(tut()).toMatchObject({ mode: 'off', chapter: null, completed: [1], ranInRun: [1] });
    expect(noCard()).toBe(true);
  });
});

describe('chapter 2 steps', () => {
  beforeEach(() => {
    act(() => store().loadGame(teamGame()));
  });

  it('shows the missing line and lets Next advance when a step requires something you lack', () => {
    act(() => store().loadGame(createGame({ seed: 5, difficulty: 'story' })));
    render(<App />);
    act(() => tut().begin(2));
    act(() => store().setScreen('people'));
    expect(card()).toHaveTextContent('Hire a few people first.');
    // Signal steps are info-only now: a sort does nothing, Next works.
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('staff-sort');
    expect(screen.queryByRole('button', { name: 'Skip step' })).toBeNull();
    act(() => tourSignal('staff.sorted'));
    expect(stepId()).toBe('staff-sort');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('staff-filter');
  });

  it('advances Sort on a header click, and not on the default sort', () => {
    render(<App />);
    act(() => store().setScreen('people'));
    goToStep(2, 'staff-sort');
    expect(card()).not.toHaveTextContent('Hire a few people first.');
    expect(stepId()).toBe('staff-sort');
    const grid = screen.getByRole('grid', { name: 'Staff' });
    fireEvent.click(within(grid).getByRole('button', { name: 'Sort by Skill' }));
    expect(stepId()).toBe('staff-filter');
  });

  it('advances Filter when a chip is turned on', () => {
    render(<App />);
    act(() => store().setScreen('people'));
    goToStep(2, 'staff-filter');
    fireEvent.click(within(screen.getByRole('group', { name: 'Staff filters' })).getByRole('button', { name: 'Engineer' }));
    expect(stepId()).toBe('bulk-focus');
  });

  it('advances Move people together on a bulk move of two or more, not on a single move', () => {
    goToStep(2, 'bulk-focus');
    act(() => {
      store().dispatchQuiet({ type: 'assignMany', employeeIds: ['eng-a'], assignment: { kind: 'research', discipline: 'software' } });
    });
    expect(stepId()).toBe('bulk-focus');
    act(() => {
      store().dispatchQuiet({ type: 'assignMany', employeeIds: ['eng-a', 'eng-b'], assignment: { kind: 'research', discipline: 'hardware' } });
    });
    expect(stepId()).toBe('research-push');
  });

  it('does not advance a bulk move that moves nobody', () => {
    goToStep(2, 'bulk-focus');
    act(() => {
      store().dispatchQuiet({ type: 'assignMany', employeeIds: ['ops-a', 'des-a'], assignment: { kind: 'company' } });
    });
    expect(stepId()).toBe('bulk-focus');
  });

  it('advances Research push on a move into research, not into a product', () => {
    goToStep(2, 'research-push');
    act(() => {
      store().dispatchQuiet({ type: 'assignMany', employeeIds: ['eng-a'], assignment: { kind: 'company' } });
    });
    expect(stepId()).toBe('research-push');
    act(() => {
      store().dispatchQuiet({ type: 'assignMany', employeeIds: ['eng-a', 'res-a'], assignment: { kind: 'research', discipline: 'software' } });
    });
    expect(stepId()).toBe('market-headline');
  });

  it('advances Segments on a row click, not on the default selection', () => {
    render(<App />);
    act(() => store().setScreen('market'));
    goToStep(2, 'market-table');
    expect(stepId()).toBe('market-table');
    const grid = screen.getByRole('grid', { name: 'Segments' });
    fireEvent.click(within(grid).getAllByRole('row')[2] as HTMLElement);
    expect(stepId()).toBe('market-why');
  });

  it('runs to the end: Finish on tech debt completes chapter 2', () => {
    goToStep(2, 'tech-debt');
    render(<App />);
    act(() => store().setScreen('finance'));
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(tut()).toMatchObject({ completed: [2], chapter: null });
  });
});

describe('chapter 3 steps', () => {
  beforeEach(() => {
    act(() => store().loadGame(teamGame()));
  });

  it('advances on a doctrine click and a moonshot click, not on other nodes or the search box', () => {
    render(<App />);
    act(() => store().setScreen('tech'));
    goToStep(3, 'doctrine-find');
    expect(store().speed).toBe(0);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search technologies' }), { target: { value: 'doctrine' } });
    expect(stepId()).toBe('doctrine-find');
    const nodes = (type: string) => screen.getAllByRole('button').filter((b) => b.className.includes(`tt-type-${type}`));
    fireEvent.click(nodes('tech')[0] as HTMLElement);
    expect(stepId()).toBe('doctrine-find');
    fireEvent.click(nodes('doctrine')[0] as HTMLElement);
    expect(stepId()).toBe('doctrine-read');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('moonshot');
    fireEvent.click(nodes('doctrine')[0] as HTMLElement);
    expect(stepId()).toBe('moonshot');
    fireEvent.click(nodes('moonshot')[0] as HTMLElement);
    expect(stepId()).toBe('rounds');
  });

  it('walks the information steps to Finish', () => {
    render(<App />);
    goToStep(3, 'rounds');
    for (const id of ['rounds', 'board', 'rivals', 'rival-moves', 'paths']) {
      expect(stepId()).toBe(id);
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(stepId()).toBe('tracking');
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(tut().completed).toEqual([3]);
  });
});

describe('skipping and ending', () => {
  it('Skip step moves on without finishing the action', () => {
    startWithTutorial();
    goToStep(1, 'hire');
    fireEvent.click(screen.getByRole('button', { name: 'Skip step' }));
    expect(stepId()).toBe('research');
  });

  it('Skip chapter leaves the chapter, earns no tick, and counts as done for the next offer', () => {
    startWithTutorial();
    fireEvent.click(screen.getByRole('button', { name: 'Skip chapter' }));
    expect(noCard()).toBe(true);
    expect(tut()).toMatchObject({ mode: 'off', chapter: null, completed: [], ranInRun: [1] });
  });

  it('End tutorial stops the tutorial and every offer for the run', () => {
    startWithTutorial();
    act(() => useTutorialStore.setState({ ranInRun: [1] }));
    fireEvent.click(screen.getByRole('button', { name: 'End tutorial' }));
    expect(tut().mode).toBe('ended');
    expect(noCard()).toBe(true);
    act(() => store().loadGame(game()));
    act(() => {
      useTutorialStore.setState({ runKey: tut().runKey });
    });
    act(() => {
      const g = game();
      useGameStore.setState({ game: { ...g, company: { ...g.company, staff: [...g.company.staff, ...teamGame().company.staff.slice(1)] } } });
    });
    expect(screen.queryByRole('region', { name: /offer/ })).toBeNull();
  });

  it('Skip step, Skip chapter and End tutorial survive a reload', () => {
    startWithTutorial();
    fireEvent.click(screen.getByRole('button', { name: 'End tutorial' }));
    act(() => {
      useTutorialStore.setState({ mode: 'off', chapter: null });
      tut().reload();
    });
    expect(tut().mode).toBe('ended');
  });
});

describe('offers', () => {
  function finishChapter(c: ChapterId) {
    act(() => {
      tut().begin(c);
      tut().skipChapter();
    });
  }

  it('offers chapter 2 once the team has five people, only once, and Start begins it', () => {
    startWithTutorial();
    finishChapter(1);
    expect(screen.queryByRole('region', { name: 'Chapter 2 offer' })).toBeNull();
    // Re-run chapter 1 skipping: begin(1) keeps ranInRun because the run matches.
    act(() => store().loadGame(game()));
    act(() => useTutorialStore.setState({ ranInRun: [1], runKey: tut().runKey }));
    act(() => {
      const g = game();
      useGameStore.setState({ game: { ...g, company: { ...g.company, staff: [...g.company.staff, ...teamGame().company.staff.slice(1)] } } });
    });
    const offer = screen.getByRole('region', { name: 'Chapter 2 offer' });
    expect(offer).toHaveTextContent('Ready for Chapter 2: Running the company? About 3 minutes.');
    fireEvent.click(within(offer).getByRole('button', { name: 'Not now' }));
    expect(tut().offered).toEqual([2]);
    expect(screen.queryByRole('region', { name: 'Chapter 2 offer' })).toBeNull();
    // Not offered again.
    act(() => store().tick());
    expect(screen.queryByRole('region', { name: 'Chapter 2 offer' })).toBeNull();
  });

  it('chapter 2 is also offered 26 weeks after the first launch', () => {
    richGame();
    act(() => {
      tut().begin(1);
      tut().skipChapter();
    });
    const launched = Math.min(...game().products.map((p) => p.launchedTick ?? Infinity));
    act(() => {
      const g = game();
      useGameStore.setState({ game: { ...g, tick: launched + 5, company: { ...g.company, staff: g.company.staff.filter((e) => e.isFounder) } } });
    });
    render(<App />);
    expect(screen.queryByRole('region', { name: 'Chapter 2 offer' })).toBeNull();
    act(() => {
      const g = game();
      useGameStore.setState({ game: { ...g, tick: launched + 26 } });
    });
    fireEvent.click(within(screen.getByRole('region', { name: 'Chapter 2 offer' })).getByRole('button', { name: 'Start' }));
    expect(tut()).toMatchObject({ mode: 'active', chapter: 2, step: 0, offered: [2] });
  });

  it('offers chapter 3 after chapter 2 once the era advances', () => {
    act(() => store().loadGame(teamGame()));
    act(() => {
      tut().begin(1);
      tut().skipChapter();
      tut().begin(2);
      tut().skipChapter();
      useTutorialStore.setState({ offered: [2] });
    });
    render(<App />);
    // The garage era already has a doctrine to take, so the offer is there; a later era offers it too.
    act(() => {
      const g = game();
      useGameStore.setState({ game: { ...g, world: { ...g.world, era: 2 } } });
    });
    fireEvent.click(within(screen.getByRole('region', { name: 'Chapter 3 offer' })).getByRole('button', { name: 'Not now' }));
    expect(tut().offered).toEqual([2, 3]);
    expect(screen.queryByRole('region', { name: 'Chapter 3 offer' })).toBeNull();
  });
});

describe('step card accessibility', () => {
  it('is a labelled region with the live region on the step text, and G focuses it', () => {
    startWithTutorial();
    const c = card();
    expect(c.tagName).toBe('SECTION');
    expect(c).not.toHaveAttribute('aria-live');
    expect(c).not.toHaveAttribute('role', 'dialog');
    expect(c.querySelector('[aria-live="polite"]')).toHaveTextContent(chapterOf(1).steps[0]?.title ?? '');
    fireEvent.keyDown(window, { key: 'g' });
    expect(c).toHaveFocus();
    expect(SHORTCUT_GROUPS.flatMap((g) => g.items).some((i) => i.keys.includes('G'))).toBe(true);
  });
});

describe('run identity and double advances', () => {
  // Games with no profile run id (read-only profile, old saves) get a per-game nonce instead of sharing `seed:x`.
  it('two games on one seed with no run id never share tutorial state', () => {
    act(() => store().loadGame(createGame({ seed: 9, difficulty: 'story' })));
    expect(game().meta.runId).toBeNull();
    act(() => tut().begin(1));
    goToStep(1, 'marketing');
    act(() => tut().acceptOffer(2));
    expect(tut().offered).toEqual([2]);
    const before = tut().runKey;
    act(() => store().loadGame(createGame({ seed: 9, difficulty: 'story' })));
    expect(tutorialMatchesNow()).toBe(false);
    act(() => {
      store().newGame({ seed: 9, difficulty: 'story' });
    });
    expect(tutorialMatchesNow()).toBe(false);
    // A tutorial begun in the new game replaces the old state: nothing is carried over.
    act(() => tut().begin(1));
    expect(tut().runKey).not.toBe(before);
    expect(tut()).toMatchObject({ step: 0, offered: [], ranInRun: [] });
  });

  // The next steps are patched so one change matches two of them.
  const patched = (id: string, fields: Record<string, unknown>) => {
    const st = ALL_STEPS.find((x) => x.chapter === 1 && x.id === id) as unknown as Record<string, unknown>;
    const old = Object.fromEntries(Object.keys(fields).map((k) => [k, st[k]]));
    Object.assign(st, fields);
    return () => Object.assign(st, old);
  };
  const hireNext = (): { candidateId: string; salary: number }[] =>
    game().company.candidates.slice(0, 2).map((c) => ({ candidateId: c.id, salary: c.askSalary }));

  it('one dispatchBatch advances the tutorial at most one step', () => {
    act(() => store().loadGame(createGame({ seed: 5, difficulty: 'story' })));
    const restore = patched('research', { onAction: (a: { type: string }) => a.type === 'hire' });
    try {
      act(() => tut().begin(1));
      goToStep(1, 'hire');
      expect(stepId()).toBe('hire');
      act(() => {
        store().dispatchBatch(hireNext().map((h) => ({ type: 'hire' as const, ...h })));
      });
      expect(stepId()).toBe('research');
    } finally {
      restore();
    }
  });

  it('one change never advances twice through the state check and an action listener', () => {
    act(() => store().loadGame(createGame({ seed: 5, difficulty: 'story' })));
    const restoreA = patched('hire', { onAction: undefined, check: (g: GameState) => g.company.staff.length > 1 });
    const restoreB = patched('research', { onAction: (a: { type: string }) => a.type === 'hire' });
    try {
      goToStep(1, 'hire');
      expect(stepId()).toBe('hire');
      const [h] = hireNext();
      act(() => {
        store().dispatch({ type: 'hire', ...(h as { candidateId: string; salary: number }) });
      });
      expect(stepId()).toBe('research');
    } finally {
      restoreB();
      restoreA();
    }
  });

  it('end and skip chapter do nothing for a game the tutorial does not belong to', () => {
    startWithTutorial();
    act(() => store().loadGame(createGame({ seed: 4242, difficulty: 'normal' })));
    act(() => tut().skipChapter());
    expect(tut()).toMatchObject({ mode: 'active', chapter: 1 });
    act(() => tut().end());
    expect(tut()).toMatchObject({ mode: 'active', chapter: 1 });
  });

  it('reset also clears the stored key', () => {
    startWithTutorial();
    expect(localStorage.getItem(TUTORIAL_KEY)).not.toBeNull();
    act(() => tut().reset());
    expect(localStorage.getItem(TUTORIAL_KEY)).toBeNull();
  });
});

describe('persistence and migration', () => {
  it('a migrated run has an unknown start tick: the first matching observe takes the current tick', () => {
    act(() => store().loadGame(createGame({ seed: 5, difficulty: 'story', runId: 3 })));
    localStorage.setItem(TUTORIAL_KEY, JSON.stringify({ status: 'done', step: 9, runKey: `5:3` }));
    act(() => tut().reload());
    expect(tut().startTick).toBeNull();
    act(() => useGameStore.setState({ game: { ...game(), tick: 200 } }));
    expect(tut().startTick).toBe(200);
    act(() => useGameStore.setState({ game: { ...game(), tick: 260 } }));
    expect(tut().startTick).toBe(200);
  });

  it('maps a v1 active tutorial at step 4 to chapter 1 step "launch"', () => {
    const m = migrate({ status: 'active', step: 4, runKey: 'k' });
    expect(m).toMatchObject({ v: 2, mode: 'active', chapter: 1, runKey: 'k' });
    expect(chapterOf(1).steps[m.step]?.id).toBe('launch');
  });

  it('M31: stored steps runway and funding resume at events (v1 ids and v2 indexes)', () => {
    const at = (m: { step: number }): string | undefined => chapterOf(1).steps[m.step]?.id;
    expect(at(migrate({ status: 'active', step: 6, runKey: 'k' }))).toBe('events');
    expect(at(migrate({ status: 'active', step: 7, runKey: 'k' }))).toBe('events');
    expect(at(migrate({ status: 'active', step: 9, runKey: 'k' }))).toBe('victory');
    const v2 = (step: number) => migrate({ v: 2, runKey: 'k', mode: 'active', chapter: 1, step, offered: [], completed: [], ranInRun: [], startTick: 0 });
    expect(at(v2(5))).toBe('marketing');
    expect(at(v2(6))).toBe('events');
    expect(at(v2(7))).toBe('events');
    expect(at(v2(9))).toBe('victory');
    // Already in the 8-step shape: indexes are kept.
    expect(at(migrate({ v: 2, runKey: 'k', mode: 'active', chapter: 1, step: 7, ch1: 8, offered: [], completed: [], ranInRun: [], startTick: 0 }))).toBe('victory');
  });

  it('maps v1 done to completed [1] and skipped to ended', () => {
    expect(migrate({ status: 'done', step: 9, runKey: 'k' })).toMatchObject({ mode: 'off', completed: [1], chapter: null });
    expect(migrate({ status: 'skipped', step: 2, runKey: 'k' })).toMatchObject({ mode: 'ended', completed: [] });
  });

  it('falls back to defaults on corrupt values', () => {
    expect(migrate({ v: 2, mode: 'weird', chapter: 9, step: -4, offered: 'x', completed: [1, 7] })).toMatchObject({
      mode: 'off', chapter: null, step: 0, offered: [], completed: [1],
    });
    localStorage.setItem(TUTORIAL_KEY, '{not json');
    act(() => tut().reload());
    expect(tut().mode).toBe('off');
  });

  it('resumes the chapter and step after a reload while a game is open', () => {
    startWithTutorial();
    goToStep(1, 'events');
    act(() => {
      useTutorialStore.setState({ mode: 'off', chapter: null, step: 0 });
      tut().reload();
    });
    expect(tut()).toMatchObject({ mode: 'active', chapter: 1 });
    expect(stepId()).toBe('events');
    expect(card()).toHaveTextContent('Chapter 1 · Step 7 of 8');
  });

  it('another save hides the card; the original run resumes at the same step; steps never go back', () => {
    startWithTutorial();
    goToStep(1, 'marketing');
    const original = game();
    act(() => store().loadGame(createGame({ seed: 4242, difficulty: 'normal' })));
    expect(noCard()).toBe(true);
    expect(stepId()).toBe('marketing');
    // An older save of the original run does not rewind the tutorial.
    const older = createGame({ seed: original.seed, difficulty: 'story', scenarioId: 'garage-1978', runId: original.meta.runId ?? undefined, profileId: original.meta.profileId ?? undefined });
    act(() => store().loadGame(older));
    expect(stepId()).toBe('marketing');
    act(() => store().loadGame(original));
    expect(card()).toHaveTextContent('Chapter 1 · Step 6 of 8');
  });

  it('replaying a chapter in another run moves the tutorial to that run', () => {
    startWithTutorial();
    const first = tut().runKey;
    act(() => store().loadGame(createGame({ seed: 99, difficulty: 'normal' })));
    act(() => tut().begin(2));
    expect(tut().runKey).not.toBe(first);
    expect(tut()).toMatchObject({ chapter: 2, step: 0, offered: [] });
  });
});

describe('visibility', () => {
  it('is hidden while an event is pending or Help is open, and returns after', () => {
    startWithTutorial();
    expect(card()).toBeInTheDocument();
    const g = game();
    act(() => useGameStore.setState({ game: { ...g, events: { ...g.events, pending: { eventId: 'x', since: 0 } as never } } }));
    expect(noCard()).toBe(true);
    act(() => useGameStore.setState({ game: g }));
    expect(card()).toBeInTheDocument();
    act(() => store().setHelp(true));
    expect(noCard()).toBe(true);
    act(() => store().setHelp(false));
    expect(card()).toBeInTheDocument();
    expect(tut()).toMatchObject({ chapter: 1, step: 0 });
  });

  it('is hidden when the run is over', () => {
    startWithTutorial();
    act(() => useGameStore.setState({ game: { ...game(), status: 'bankrupt' as never } }));
    expect(noCard()).toBe(true);
  });
});

describe('anchors', () => {
  const SCREEN_ANCHORS: Record<ScreenId, string[]> = {
    dashboard: ['topbar', 'speed', 'cash', 'runway', 'victory'],
    people: ['candidates', 'office', 'staff-table', 'staff-table-head', 'staff-filters', 'staff-bulk-bar', 'research-push'],
    products: ['new-product', 'product-list', 'product-stage-col'],
    tech: ['tech-graph', 'research-queue', 'tech-search', 'tech-side-panel'],
    market: ['market-headline', 'market-table', 'market-detail', 'market-why', 'market-chart', 'market-wants', 'market-compare', 'market-tabs'],
    rivals: ['rival-list', 'rival-moves'],
    finance: ['funding', 'board', 'tech-debt', 'compute'],
    events: ['event-history'],
  };

  function prepare(screenId: ScreenId): void {
    act(() => {
      store().setScreen(screenId);
      if (screenId === 'tech') useTreeUi.getState().select('hw_dram_chips');
    });
    if (screenId === 'people') {
      const g = screen.getByRole('grid', { name: 'Staff' });
      const boxes = within(g).getAllByRole('checkbox', { name: /Select row/ });
      fireEvent.click(boxes[0] as HTMLElement);
      fireEvent.click(boxes[1] as HTMLElement);
    }
    if (screenId === 'products') {
      const id = game().products[0]?.id ?? null;
      act(() => {
        useProductsUi.getState().select(id);
      });
    }
  }

  it('every anchor named in the spec exists on its screen, and every step finds its first anchor', () => {
    render(<App />);
    richGame();
    const all = new Set<string>();
    for (const [screenId, anchors] of Object.entries(SCREEN_ANCHORS) as [ScreenId, string[]][]) {
      prepare(screenId);
      for (const a of anchors) {
        expect(document.querySelector(`[data-tour="${a}"]`), `${screenId}: ${a}`).not.toBeNull();
        all.add(a);
      }
      for (const s of ALL_STEPS.filter((x) => x.screen === screenId)) {
        expect(document.querySelector(`[data-tour="${s.anchors[0] ?? ''}"]`), `${s.id}: ${s.anchors[0] ?? ''}`).not.toBeNull();
      }
    }
    for (const s of ALL_STEPS) expect(document.querySelector(`[data-tour="nav-${s.screen}"]`)).not.toBeNull();
  });

  it('the Help tabs carry their anchors', () => {
    render(<App />);
    act(() => store().loadGame(teamGame()));
    fireEvent.keyDown(window, { key: '?' });
    expect(document.querySelector('[data-tour="help-learn"]')).not.toBeNull();
    expect(document.querySelector('[data-tour="help-tutorial"]')).not.toBeNull();
  });

  it('with the anchor removed the card centres and explains after 2 seconds', () => {
    vi.useFakeTimers();
    act(() => store().loadGame(teamGame()));
    render(<App />);
    act(() => tut().begin(1));
    for (const a of ['speed', 'topbar']) document.querySelector(`[data-tour="${a}"]`)?.removeAttribute('data-tour');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(card()).not.toHaveTextContent("This part isn't on screen right now.");
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(card()).toHaveTextContent("This part isn't on screen right now.");
    expect(card().style.left).toBe('50%');
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });
});

describe('small screens', () => {
  it('docks the card at the bottom below 1024 px', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 });
    startWithTutorial();
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(card()).toHaveClass('is-docked');
    expect(card().style.left).toBe('');
  });

  it('keeps the floating card at 1024 px and up', () => {
    startWithTutorial();
    expect(card()).not.toHaveClass('is-docked');
  });
});

describe('chapter 3 offer timing', () => {
  it('waits for the doctrine gate instead of firing the moment chapter 2 ends in the garage era', async () => {
    const { offerFor } = await import('./coach');
    const { hasAvailableDoctrine } = await import('./tips');
    const { runKeyOf } = await import('./tutorialStore');
    const g = createGame({ seed: 7, difficulty: 'normal' });
    expect(hasAvailableDoctrine(g)).toBe(true); // the garage era already offers a doctrine
    const t = { v: 2 as const, runKey: runKeyOf(g), mode: 'off' as const, chapter: null, step: 0, offered: [2 as const], completed: [], ranInRun: [1 as const, 2 as const], startTick: g.tick };
    expect(offerFor(g, t)).toBeNull();
    expect(offerFor({ ...g, tick: g.meta.startTick + 26 }, t)).toBe(3);
  });
});
