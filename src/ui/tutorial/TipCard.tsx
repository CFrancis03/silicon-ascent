// A one-time contextual tip (docs/specs/tutorial.md §5): non-modal card, bottom right, never pauses the game.
import { useGameStore } from '../store';
import { tipById } from './tips';
import { useTipsStore } from './tipsStore';

export function TipCard() {
  const tip = useTipsStore((s) => s.queue[0]);
  const markSeen = useTipsStore((s) => s.markSeen);
  const setEnabled = useTipsStore((s) => s.setEnabled);
  if (!tip) return null;
  return (
    <section className="coach-card panel" role="status" aria-label="Tip">
      <p className="tutorial-progress muted">Tip</p>
      <p>{tip.text}</p>
      <div className="action-row">
        <button
          type="button"
          className="primary"
          onClick={() => {
            const g = useGameStore.getState().game;
            markSeen(tip.id);
            if (g) tipById(tip.id)?.show(g);
          }}
        >
          Show me
        </button>
        <button type="button" onClick={() => markSeen(tip.id)}>Got it</button>
        <button
          type="button"
          className="link"
          onClick={() => {
            markSeen(tip.id);
            setEnabled(false);
          }}
        >
          Don&apos;t show tips
        </button>
      </div>
    </section>
  );
}
