// M28 chunk A on the People screen: the standing-policies card (A5) and the researcher hire focus (A3).
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../../sim';
import type { Candidate, Employee, GameState } from '../../../sim';
import { App } from '../../App';
import { useGameStore } from '../../store';
import { usePeopleUi } from './peopleStore';

function emp(over: Partial<Employee> & { id: string }): Employee {
  return {
    name: over.id, role: 'engineer', isFounder: false, skill: 50, specialty: 'software', salary: 500, morale: 70, burnout: 0, loyalty: 50,
    crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment: { kind: 'company' }, lastSalaryChangeTick: null, ...over,
  };
}

function open(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    usePeopleUi.getState().reset();
    useGameStore.getState().setScreen('people');
  });
}
const cur = (): GameState => useGameStore.getState().game as GameState;

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('People: standing policies', () => {
  it('previews the raises a pay floor makes and applies the policies', () => {
    const g0 = createGame({ seed: 5, difficulty: 'normal' });
    // Two underpaid engineers (far below market) and one well paid.
    const g: GameState = { ...g0, company: { ...g0.company, cash: 1e6, staff: [...g0.company.staff, emp({ id: 'lo1', salary: 100 }), emp({ id: 'lo2', salary: 120 }), emp({ id: 'hi', salary: 5000 })] } };
    open(g);
    render(<App />);
    expect(screen.getByTestId('policy-preview').textContent).toMatch(/No pay floor/);
    fireEvent.change(screen.getByLabelText('Pay floor'), { target: { value: '1' } });
    expect(screen.getByTestId('policy-preview').textContent).toMatch(/^Raises now: 2 people, \+\$[\d.,]+k?\/wk \(/);
    fireEvent.click(screen.getByLabelText('Auto-rehire quits'));
    fireEvent.click(screen.getByRole('button', { name: 'Apply policies' }));
    expect(cur().company.policies).toEqual({ payFloor: 1, rehire: true });
    expect(screen.getByRole('button', { name: 'Apply policies' })).toBeDisabled();
  });
});

describe('People: researcher hire focus', () => {
  it('shows the default discipline with its reason and hires into a picked one', () => {
    const g0 = createGame({ seed: 5, difficulty: 'normal' });
    const cand: Candidate = { id: 'cand-r', name: 'Rhea', role: 'researcher', skill: 50, specialty: null, askSalary: 360, expiresTick: g0.tick + 50 };
    const g: GameState = { ...g0, company: { ...g0.company, cash: 1e6, candidates: [cand] } };
    open(g);
    render(<App />);
    const row = screen.getByTestId('hire-focus-cand-r');
    expect(row.textContent).toMatch(/→ \w+ \((nothing queued|most queued work)/);
    fireEvent.change(screen.getByLabelText('Research focus for Rhea'), { target: { value: 'data' } });
    expect(screen.getByTestId('hire-focus-cand-r').textContent).toMatch(/→ Data \(your pick\)/);
    const hireButtons = screen.getAllByRole('button', { name: 'Hire' });
    fireEvent.click(hireButtons[0] as HTMLElement);
    const hired = cur().company.staff.find((e) => e.name === 'Rhea');
    expect(hired?.assignment).toEqual({ kind: 'research', discipline: 'data' });
  });
});
