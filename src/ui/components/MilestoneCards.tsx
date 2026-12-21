// Dashboard "Next goals" (midlate-game.md §1.8): one card per victory path in eras 2–4 with this era's target, the
// current value, the hold counter and the status of every milestone era; a met milestone has a Claim button whose
// confirm states what the bank buys and what the grudge costs.
import { useMemo } from 'react';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { claimPreview, milestoneCards, milestonesVisible } from '../../sim';
import type { GameState, MilestoneCardView, MilestoneEraView, VictoryPath } from '../../sim';
import { ConfirmButton } from './Confirm';
import { Breakdown, Tooltip } from './Tooltip';
import { effectiveBars } from './victoryRule';
import { fmtPct, pluralize } from '../format';
import { goalProgressText } from './milestoneText';
import { useGameStore } from '../store';

/** A milestone metric in the path's own unit. */
function fmtGoal(path: VictoryPath, x: number): string {
  switch (path) {
    case 'marketCap':
      return `${fmtPct(x, 1)} of world spend`;
    case 'dominance':
      return `${String(Math.round(x))} segment${Math.round(x) === 1 ? '' : 's'}`;
    case 'legacy':
      return `${fmtPct(x, 0)} of the Legacy bars`;
    case 'moonshot':
      return `${x.toFixed(2)}x a strong rival's research`;
  }
}

const how = (g: GameState): Record<VictoryPath, string> => ({
  marketCap: 'Your market cap as a share of yearly world spend. Counts only once you are public.',
  dominance: `Segments where you hold ${fmtPct(effectiveBars(g).dominanceShare, 0)}+ and that are at least ${fmtPct(BALANCE.victory.dominance.minSegmentFrac, 0)} of the world market.`,
  legacy: 'The weaker of platform share and third-party revenue, each against the Legacy bar that applies to you (device share for a Walled Garden).',
  moonshot: 'Your research points per week (staff plus integrated teams) against a strong rival of this era.',
});

const STATUS_TEXT: Record<MilestoneEraView['status'], string> = {
  open: 'open',
  met: 'met: claim it',
  claimed: 'claimed',
  skipped: 'skipped',
  missed: 'missed',
};

function EraChips({ c }: { c: MilestoneCardView }) {
  return (
    <span className="ms-eras">
      {c.eras.map((e) => (
        <Tooltip key={e.era} content={<Breakdown rows={[[`Era ${String(e.era)} target`, fmtGoal(c.path, e.target)], ['Status', STATUS_TEXT[e.status]]]} />}>
          <span className={`tag ms-chip is-${e.status}`} data-testid={`ms-${c.path}-${String(e.era)}`}>
            E{e.era} {e.status}
          </span>
        </Tooltip>
      ))}
    </span>
  );
}

export function ClaimButton({ g, c, era }: { g: GameState; c: MilestoneCardView; era: number }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const p = claimPreview(g, c.path, BALANCE, DIFFICULTY[g.difficulty]);
  return (
    <ConfirmButton
      label={`Claim era ${String(era)}`}
      cost={
        <span data-testid={`ms-claim-preview-${c.path}`}>
          {p.barText}; every rival&apos;s grudge +{p.grudge} (aggression x{p.aggression.toFixed(1)}, fading over ~{p.halfLifeWeeks} weeks).
        </span>
      }
      onConfirm={() => dispatch({ type: 'claimMilestone', path: c.path, era })}
    />
  );
}

function Card({ g, c }: { g: GameState; c: MilestoneCardView }) {
  const held = Math.min(c.weeks, c.holdWeeks);
  return (
    <div className="ms-card" data-path={c.path} data-testid={`ms-card-${c.path}`}>
      <div className="kv">
        <Tooltip content={<Breakdown rows={[['Measures', how(g)[c.path]], ['Banked so far', c.bank > 0 ? fmtPct(c.bank, 0) : 'nothing']]} />}>
          <strong>{c.label}</strong>
        </Tooltip>
        <EraChips c={c} />
      </div>
      {c.target !== null && (
        <Tooltip content={<Breakdown rows={[['Now', fmtGoal(c.path, c.value)], ['Target this era', fmtGoal(c.path, c.target)], ['Held in a row', `${String(held)} of ${pluralize(c.holdWeeks, 'week')}`]]} />}>
          <div className="hint num" tabIndex={0}>
            {goalProgressText(c.path, c.value, c.target, held, c.holdWeeks)}
          </div>
        </Tooltip>
      )}
      {c.claimable.length > 0 && (
        <div className="action-row ms-claims">
          {c.claimable.map((era) => (
            <ClaimButton key={era} g={g} c={c} era={era} />
          ))}
        </div>
      )}
    </div>
  );
}

/** "Next goals": the era milestones (shown in milestone eras only). */
export function MilestoneCards({ g }: { g: GameState }) {
  const cards = useMemo(() => milestoneCards(g), [g.victory.milestones, g.world.era]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!milestonesVisible(g, BALANCE)) return null;
  return (
    <section className="panel" aria-label="Next goals" data-testid="milestone-cards" data-tour="next-goals">
      <h3 className="panel-title">Next goals</h3>
      <p className="hint">
        Hold an era&apos;s target {BALANCE.victory.milestones.holdWeeks} weeks in a row to meet it, then claim it to bank progress toward that victory path (shorter holds, a lower bar or a cheaper
        moonshot). Every claim angers every rival. Claims close when era {BALANCE.victory.milestones.toEra + 1} begins.
      </p>
      {cards.map((c) => (
        <Card key={c.path} g={g} c={c} />
      ))}
    </section>
  );
}
