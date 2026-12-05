// Market -> Rivals / Products cross-screen links (docs/specs/market-ui.md §5, M11 gaps).
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import type { GameState } from '../../../sim';
import { App } from '../../App';
import { useGameStore } from '../../store';
import { useProductsUi } from '../products/uiStore';
import { useRivalsUi } from '../rivalsUi';
import { earlyGame, lateGame } from './fixtures';
import { useMarketUi } from './uiStore';

let late: GameState;
beforeAll(() => {
  late = lateGame();
}, 60_000);

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useGameStore.getState().quitToMenu();
    useMarketUi.getState().reset();
    useRivalsUi.getState().select(null);
    useProductsUi.getState().reset();
  });
});

function open(game: GameState): void {
  render(<App />);
  act(() => {
    useGameStore.getState().loadGame(game);
    useGameStore.setState({ speed: 0 });
    useGameStore.getState().setScreen('market');
  });
}

describe('market links', () => {
  it('opens the Rivals screen with the clicked rival selected', () => {
    open(late);
    const link = document.querySelector('.mk-leader-link');
    expect(link).not.toBeNull();
    const name = link?.textContent.trim() ?? '';
    const rival = late.rivals.find((r) => r.name === name);
    expect(rival).toBeDefined();
    fireEvent.click(link as Element);
    expect(useGameStore.getState().screen).toBe('rivals');
    expect(useRivalsUi.getState().selected).toBe(rival?.id);
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  });

  it('Design one opens the designer on that category and segment', () => {
    open(earlyGame());
    const rows = document.querySelectorAll('.dt-body [role=row]');
    let btn: HTMLElement | null = null;
    for (const r of Array.from(rows)) {
      fireEvent.click(r);
      btn = screen.queryByRole('button', { name: 'Design one' });
      if (btn) break;
    }
    expect(btn, 'some segment offers Design one').not.toBeNull();
    fireEvent.click(btn as HTMLElement);
    expect(useGameStore.getState().screen).toBe('products');
    const { designer, preset } = useProductsUi.getState();
    expect(designer).toBe('new');
    expect(preset?.categoryId).toBeTruthy();
    expect(preset?.segmentId).toBeTruthy();
    const checked = Array.from(document.querySelectorAll<HTMLInputElement>('input[name=category]')).find((i) => i.checked);
    expect(checked?.nextElementSibling?.textContent ?? checked?.parentElement?.textContent).toBeTruthy();
    expect(gameData.categories.find((c) => c.id === preset?.categoryId)?.name).toBeTruthy();
    expect(checked?.parentElement?.textContent).toContain(gameData.categories.find((c) => c.id === preset?.categoryId)?.name ?? '?');
    const seg = gameData.segments.find((x) => x.id === preset?.segmentId);
    expect(document.body.textContent).toContain(seg?.name ?? '?');
  });
});

describe('products ui store', () => {
  it('openDesigner stores the preset and clears it on close', () => {
    act(() => useProductsUi.getState().openDesigner(undefined, { categoryId: 'x', segmentId: 'y' }));
    expect(useProductsUi.getState().preset).toEqual({ categoryId: 'x', segmentId: 'y' });
    act(() => useProductsUi.getState().closeDesigner());
    expect(useProductsUi.getState().preset).toBeNull();
  });
});
