import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../sim';
import type { ProductDesign } from '../../sim';
import { App } from '../App';
import { useGameStore } from '../store';
import { TUTORIAL_STEPS } from './steps';
import { TUTORIAL_KEY, useTutorialStore } from './tutorialStore';

const DESIGN: ProductDesign = {
  name: 'Garage Kit', categoryId: 'kit_computer', componentIds: ['cpu_8bit', 'mem_sram_4k'], qualityTarget: 50,
  price: 600, businessModel: 'oneTime', targetSegmentId: 'hobbyist', marketingBudget: 0, platformId: null, devMode: 'normal',
};

const stepNo = (): number => useTutorialStore.getState().step;
const stepId = (): string | undefined => TUTORIAL_STEPS[stepNo()]?.id;

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useGameStore.getState().quitToMenu();
    useTutorialStore.setState({ status: 'off', step: 0 });
  });
});

function startWithTutorial() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'New game with tutorial' }));
}

function goTo(id: string) {
  const idx = TUTORIAL_STEPS.findIndex((s) => s.id === id);
  act(() => {
    useTutorialStore.getState().begin();
    for (let i = 0; i < idx; i++) useTutorialStore.getState().advance();
  });
}

describe('tutorial', () => {
  it('has 8-12 steps covering the required topics', () => {
    expect(TUTORIAL_STEPS.length).toBeGreaterThanOrEqual(8);
    expect(TUTORIAL_STEPS.length).toBeLessThanOrEqual(12);
    const ids = TUTORIAL_STEPS.map((s) => s.id);
    for (const id of ['hire', 'research', 'design', 'launch', 'marketing', 'runway', 'funding', 'events', 'victory']) expect(ids).toContain(id);
  });

  it('is offered from the start screen and starts on Story difficulty', () => {
    startWithTutorial();
    expect(useGameStore.getState().game?.difficulty).toBe('story');
    expect(useTutorialStore.getState().status).toBe('active');
    const card = screen.getByRole('dialog', { name: 'Tutorial' });
    expect(card).toHaveTextContent(`Step 1 of ${String(TUTORIAL_STEPS.length)}`);
    expect(JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? '{}')).toMatchObject({ status: 'active', step: 0 });
  });

  it('a plain new game does not show the tutorial', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(screen.queryByRole('dialog', { name: 'Tutorial' })).toBeNull();
  });

  it('Next advances informational steps and persists progress', () => {
    startWithTutorial();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('hire');
    expect(JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? '{}')).toMatchObject({ status: 'active', step: 1 });
    // An action step has no Next button, only "Skip step".
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Skip step' })).toBeInTheDocument();
  });

  it('points at the nav button when the step is on another screen', () => {
    startWithTutorial();
    goTo('hire');
    expect(screen.getByRole('dialog', { name: 'Tutorial' })).toHaveTextContent(/Open the Company \/ People screen \(C\)/);
    act(() => useGameStore.getState().setScreen('people'));
    expect(screen.getByRole('dialog', { name: 'Tutorial' })).not.toHaveTextContent(/Open the/);
  });

  it('advances when the player hires', () => {
    startWithTutorial();
    goTo('hire');
    const cand = useGameStore.getState().game?.company.candidates[0];
    if (!cand) throw new Error('no candidate');
    act(() => {
      useGameStore.getState().dispatch({ type: 'hire', candidateId: cand.id, salary: cand.askSalary });
    });
    expect(stepId()).toBe('research');
  });

  it('does not advance on a failed action or an unrelated action', () => {
    startWithTutorial();
    goTo('hire');
    act(() => {
      useGameStore.getState().dispatch({ type: 'hire', candidateId: 'nobody', salary: 1 });
      useGameStore.getState().dispatch({ type: 'setCompanyName', name: 'Acme' });
    });
    expect(stepId()).toBe('hire');
  });

  it('advances on designing a product, then on launch, then on marketing', () => {
    startWithTutorial();
    goTo('design');
    act(() => {
      useGameStore.getState().dispatch({ type: 'designProduct', design: DESIGN, team: ['emp-1'] });
    });
    expect(stepId()).toBe('launch');
    act(() => {
      for (let i = 0; i < 80 && stepId() === 'launch'; i++) useGameStore.getState().tick();
    });
    expect(stepId()).toBe('marketing');
    const id = useGameStore.getState().game?.products[0]?.id ?? '';
    act(() => {
      // Zero marketing is not the lesson.
      useGameStore.getState().dispatch({ type: 'setMarketing', productId: id, budget: 0 });
    });
    expect(stepId()).toBe('marketing');
    act(() => {
      useGameStore.getState().dispatch({ type: 'setMarketing', productId: id, budget: 500 });
    });
    expect(stepId()).toBe('runway');
  });

  it('advances on queueing research', () => {
    startWithTutorial();
    goTo('research');
    act(() => {
      useGameStore.getState().dispatch({ type: 'queueResearch', nodeId: 'hw_dram_chips', index: null });
    });
    expect(useGameStore.getState().game?.research.queue).toContain('hw_dram_chips');
    expect(stepId()).toBe('design');
  });

  it('finishing the last step completes it and hides the card', () => {
    startWithTutorial();
    goTo('victory');
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(useTutorialStore.getState().status).toBe('done');
    expect(screen.queryByRole('dialog', { name: 'Tutorial' })).toBeNull();
  });

  it('Skip tutorial dismisses it and the dismissal survives a reload', () => {
    startWithTutorial();
    fireEvent.click(screen.getByRole('button', { name: 'Skip tutorial' }));
    expect(screen.queryByRole('dialog', { name: 'Tutorial' })).toBeNull();
    expect((JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? '{}') as { status?: string }).status).toBe('skipped');
    act(() => {
      useTutorialStore.setState({ status: 'off', step: 0 });
      useTutorialStore.getState().reload();
    });
    expect(useTutorialStore.getState().status).toBe('skipped');
    // Loading a game afterwards does not bring it back.
    act(() => useGameStore.getState().loadGame(createGame({ seed: 2, difficulty: 'normal' })));
    expect(screen.queryByRole('dialog', { name: 'Tutorial' })).toBeNull();
  });

  it('resumes saved progress after a reload while a game is open', () => {
    startWithTutorial();
    goTo('funding');
    act(() => {
      useTutorialStore.setState({ status: 'off', step: 0 });
      useTutorialStore.getState().reload();
    });
    expect(stepId()).toBe('funding');
    expect(useTutorialStore.getState().status).toBe('active');
  });

  it('progress belongs to its game: another save shows no tutorial, going back restores it', () => {
    startWithTutorial();
    const tutorialGame = useGameStore.getState().game as NonNullable<ReturnType<typeof createGame>>;
    expect(screen.getByRole('dialog', { name: 'Tutorial' })).toBeInTheDocument();
    act(() => useGameStore.getState().loadGame(createGame({ seed: 4242, difficulty: 'normal' })));
    expect(screen.queryByRole('dialog', { name: 'Tutorial' })).toBeNull();
    // The other game's actions do not advance the stored progress either.
    expect(useTutorialStore.getState().step).toBe(0);
    act(() => useGameStore.getState().loadGame(tutorialGame));
    expect(screen.getByRole('dialog', { name: 'Tutorial' })).toBeInTheDocument();
  });

  it('the help overlay can replay it', () => {
    startWithTutorial();
    fireEvent.click(screen.getByRole('button', { name: 'Skip tutorial' }));
    fireEvent.keyDown(window, { key: '?' });
    fireEvent.click(screen.getByRole('button', { name: 'Replay tutorial' }));
    expect(useTutorialStore.getState()).toMatchObject({ status: 'active', step: 0 });
    expect(screen.getByRole('dialog', { name: 'Tutorial' })).toBeInTheDocument();
  });

  it('is hidden while an event needs a decision', () => {
    startWithTutorial();
    act(() => {
      const g = useGameStore.getState().game;
      if (g) useGameStore.setState({ game: { ...g, events: { ...g.events, pending: { eventId: 'x', since: 0 } as never } } });
    });
    expect(screen.queryByRole('dialog', { name: 'Tutorial' })).toBeNull();
  });
});
