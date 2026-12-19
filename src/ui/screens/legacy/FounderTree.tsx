import { memo, useMemo } from 'react';
import { gameData } from '../../../data';
import { BALANCE } from '../../../data/balance';
import { passiveSlots } from '../../../sim';
import type { FounderNodeDef } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { KIND_LABEL, nodeDepth, nodeState, pct, prereqText } from '../../profile/metaFormat';
import type { NodeState } from '../../profile/metaFormat';
import { useProfileStore } from '../../profile/profileStore';
import { useGameStore } from '../../store';
import { Portrait } from '../../art/Portrait';
import { EffectList } from '../newGame/LoadoutPicker';

const LANES: { id: string; label: string; kinds: FounderNodeDef['kind'][] }[] = [
  { id: 'trait', label: 'Traits', kinds: ['trait'] },
  { id: 'passive', label: 'Passives', kinds: ['passive'] },
  { id: 'slot', label: 'Slots', kinds: ['slot'] },
];

const STATE_LABEL: Record<NodeState, string> = {
  owned: 'Owned',
  affordable: 'Available',
  'needs-lp': 'Need more LP',
  locked: 'Locked',
};

const NodeCard = memo(function NodeCard({ node, state, lp, readOnly, blocked }: { node: FounderNodeDef; state: NodeState; lp: number; readOnly: boolean; blocked: string | null }) {
  const buy = useProfileStore((s) => s.buyNode);
  const pushToast = useGameStore((s) => s.pushToast);
  const req = prereqText(node);
  return (
    <article className={`fn-card fn-${state}`} aria-label={`${node.name}, ${STATE_LABEL[state]}`} data-node={node.id}>
      <header className="fn-head">
        <h4 className="art-mark art-mark-sm">{node.kind === 'trait' && <Portrait id={`trait:${node.id}`} size={30} />}{node.name}</h4>
        <span className="tag">{KIND_LABEL[node.kind]}</span>
      </header>
      <EffectList node={node} />
      {req !== '' && <p className={`hint ${state === 'locked' ? 'is-warn' : ''}`}>Requires {req}.</p>}
      <footer className="fn-foot">
        {state === 'owned' ? (
          <span className="fn-state is-ok">Owned</span>
        ) : (
          <>
            <Tooltip
              content={
                <Breakdown
                  rows={[['Cost', `${String(node.cost)} LP`], ['Your balance', `${String(lp)} LP`]]}
                  total={[lp >= node.cost ? 'Left after buying' : 'Short by', `${String(Math.abs(lp - node.cost))} LP`]}
                />
              }
            >
              <span className="fn-cost num">{node.cost} LP</span>
            </Tooltip>
            <ConfirmButton
              label={`Buy ${node.name}`}
              disabled={state !== 'affordable' || readOnly}
              reason={readOnly ? 'Read-only profile' : blocked}
              cost={<>Spend {node.cost} LP on {node.name}. You have {lp} LP; {lp - node.cost} left. LP spent is never refunded.</>}
              onConfirm={() => {
                const err = buy(node.id);
                if (err) pushToast('error', err);
              }}
            />
          </>
        )}
        {state !== 'owned' && <span className={`fn-state ${state === 'affordable' ? 'is-ok' : ''}`}>{STATE_LABEL[state]}</span>}
      </footer>
    </article>
  );
});

export function FounderTree() {
  const profile = useProfileStore((s) => s.profile);
  const readOnly = useProfileStore((s) => s.readOnly);
  const slots = passiveSlots(profile, gameData, BALANCE);
  const nodes = useMemo(() => gameData.founderTree, []);
  const depths = useMemo(() => new Map(nodes.map((n) => [n.id, nodeDepth(n)])), [nodes]);
  const maxDepth = Math.max(...depths.values());
  const owned = nodes.filter((n) => profile.owned.includes(n.id)).length;
  return (
    <div className="founder-tree">
      <section className="panel ft-head">
        <div className="ft-portrait">
          <Portrait id="founder:you" size={64} title="You, the founder" />
        </div>
        <div className="ft-balance">
          <span className="stat-label">LP balance</span>
          <Tooltip content={<Breakdown rows={[['Lifetime LP earned', String(profile.lifetimeLp)], ['Spent on nodes and scenarios', String(Object.values(profile.spent).reduce((a, b) => a + b, 0))]]} total={['Balance', String(profile.lp)]} />}>
            <strong className="stat-value num" data-testid="founder-lp">{profile.lp}</strong>
          </Tooltip>
        </div>
        <div className="ft-meta">
          <p>
            <strong className="num">{owned}</strong> of {nodes.length} nodes owned. Passive slots:{' '}
            <Tooltip content={<Breakdown rows={[['Base slots', String(BALANCE.meta.baseSlots)], ['Slot nodes owned', String(slots - BALANCE.meta.baseSlots)]]} total={['Passive slots', String(slots)]} />}>
              <strong className="num">{slots}</strong>
            </Tooltip>{' '}
            of {BALANCE.meta.maxPassiveSlots}.
          </p>
          <p className="hint">
            Earn LP by finishing runs. Bonuses are small and capped at {pct(BALANCE.meta.totalCap, 0)} in total; every trait carries a drawback.
            Spent LP is never refunded.
          </p>
        </div>
        <ul className="ft-legend" aria-label="Legend">
          <li><i className="fn-swatch fn-owned" />Owned</li>
          <li><i className="fn-swatch fn-affordable" />Available</li>
          <li><i className="fn-swatch fn-needs-lp" />Need more LP</li>
          <li><i className="fn-swatch fn-locked" />Locked</li>
        </ul>
      </section>
      <div className="panel ft-board">
        <div className="ft-grid" style={{ gridTemplateColumns: `110px repeat(${String(maxDepth + 1)}, minmax(210px, 1fr))` }}>
          <div />
          {Array.from({ length: maxDepth + 1 }, (_, d) => (
            <div key={d} className="ft-col-head">{d === 0 ? 'Start' : `Tier ${String(d)}`}</div>
          ))}
          {LANES.map((lane) => {
            const laneNodes = nodes.filter((n) => lane.kinds.includes(n.kind));
            return (
              <div className="ft-lane" key={lane.id} style={{ display: 'contents' }}>
                <div className="ft-lane-label">{lane.label}</div>
                {Array.from({ length: maxDepth + 1 }, (_, d) => (
                  <div key={d} className="ft-cell">
                    {laneNodes
                      .filter((n) => depths.get(n.id) === d)
                      .map((n) => {
                        const state = nodeState(profile, n);
                        return <NodeCard key={n.id} node={n} state={state} lp={profile.lp} readOnly={readOnly} blocked={state === 'affordable' ? null : STATE_LABEL[state]} />;
                      })}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
