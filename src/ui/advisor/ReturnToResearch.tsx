// One-click offer on the Dashboard once a product is out and the whole team is still on it while research waits.
import { Breakdown, Tooltip } from '../components/Tooltip';
import { returnToResearchOffer } from '../returnToResearch';
import { useGameStore } from '../store';
import type { GameState } from '../../sim';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function ReturnToResearch({ g }: { g: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const offer = returnToResearchOffer(g);
  if (!offer) return null;
  const n = offer.ids.length;
  return (
    <section className="panel adv-panel return-research" aria-label="Return the team to research" data-testid="return-research">
      <h3 className="panel-title">Your product is out. Research is waiting.</h3>
      <p>
        Technologies are queued but nobody researches, because{' '}
        <Tooltip content={<Breakdown rows={offer.names.map((x): [string, string] => [x, 'on a launched product'])} total={['People to move', String(n)]} />}>
          <span className="num">{n}</span>
        </Tooltip>{' '}
        {n === 1 ? 'engineer is' : 'engineers and researchers are'} still on it. Live products run without a team.
      </p>
      <div className="action-row">
        <button type="button" className="primary" onClick={() => dispatch(offer.action)}>
          Return the team to research ({cap(offer.discipline)})
        </button>
      </div>
    </section>
  );
}
