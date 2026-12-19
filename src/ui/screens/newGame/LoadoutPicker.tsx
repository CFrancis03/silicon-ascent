import { gameData } from '../../../data';
import { BALANCE } from '../../../data/balance';
import { passiveSlots, resolveStartBonuses, validateLoadout } from '../../../sim';
import { Portrait } from '../../art/Portrait';
import type { FounderNodeDef, Loadout, MetaProfile } from '../../../sim';
import { Breakdown, Hint, Tooltip } from '../../components/Tooltip';
import { NODE_INDEX, effectLine, nodeEffectLines, pct, prereqText } from '../../profile/metaFormat';
import { useMenuStore } from '../../menuStore';

const TRAITS = gameData.founderTree.filter((n) => n.kind === 'trait');
const PASSIVES = gameData.founderTree.filter((n) => n.kind === 'passive');

/** Effect lines as benefit / drawback chips. */
export function EffectList({ node }: { node: FounderNodeDef }) {
  const lines = nodeEffectLines(node);
  if (lines.length === 0) return <p className="hint">{node.description}</p>;
  return (
    <ul className="fx-list">
      {lines.map((l) => (
        <li key={l.text} className={l.harmful ? 'fx-bad' : 'fx-good'}>
          <span className="fx-mark" aria-hidden="true">{l.harmful ? '-' : '+'}</span>
          <span className="sr-only">{l.harmful ? 'Drawback: ' : 'Bonus: '}</span>
          {l.text}
        </li>
      ))}
    </ul>
  );
}

function LockedNote({ node }: { node: FounderNodeDef }) {
  const setTab = useMenuStore((s) => s.setTab);
  const req = prereqText(node);
  return (
    <p className="hint">
      <Tooltip content="Open the Founder tree" variant="control">
        <button type="button" className="link" onClick={() => setTab('founder')}>
          {req === '' ? `Buy for ${String(node.cost)} LP` : `Needs ${req}`}
        </button>
      </Tooltip>{' '}
      <span className="muted">in the Founder tree</span>
    </p>
  );
}

/** The cap meter and the list of what the chosen loadout does, from the sim's resolver (what a run will really get). */
export function LoadoutSummary({ loadout }: { loadout: Loadout }) {
  const nodes = [loadout.traitId, ...loadout.passiveIds]
    .map((id) => NODE_INDEX.get(id))
    .filter((n): n is FounderNodeDef => n !== undefined);
  const bonuses = resolveStartBonuses(loadout, gameData, BALANCE);
  const cap = BALANCE.meta.totalCap;
  const total = bonuses.impact.total;
  const rows: { key: string; text: string; harmful: boolean; src: string }[] = [];
  for (const n of nodes) for (const e of n.effects) rows.push({ key: `${n.id}:${effectLine(e).text}`, ...effectLine(e), src: n.name });
  const good = rows.filter((r) => !r.harmful);
  const bad = rows.filter((r) => r.harmful);
  const perStat = Object.entries(bonuses.impact.perStat);
  return (
    <div className="lo-summary" aria-label="Loadout summary">
      <div className="lo-cap">
        <span className="lo-cap-label">Total bonus</span>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ...perStat.map(([k, v]): [string, string] => [k, pct(v)]),
                ...(bonuses.impact.scale < 1 ? ([['Scaled down to fit the cap', `x${bonuses.impact.scale.toFixed(2)}`]] as [string, string][]) : []),
              ]}
              total={['Total of beneficial effects', `${pct(total)} of ${pct(cap, 0)} cap`]}
            />
          }
        >
          <strong className="num lo-cap-value" data-testid="loadout-total">{pct(total)}</strong>
        </Tooltip>
        <span className="muted">of {pct(cap, 0)} cap</span>
        <span className="meter lo-meter" role="img" aria-label={`Bonus ${pct(total)} of ${pct(cap, 0)} cap`}>
          <span style={{ width: `${Math.min(100, (total / cap) * 100)}%` }} />
        </span>
      </div>
      <div className="lo-cols">
        <div>
          <h4 className="panel-sub">Active bonuses</h4>
          {good.length === 0 ? <p className="hint">None.</p> : (
            <ul className="fx-list">{good.map((r) => <li key={r.key} className="fx-good"><span className="fx-mark" aria-hidden="true">+</span>{r.text} <span className="muted">{r.src}</span></li>)}</ul>
          )}
        </div>
        <div>
          <h4 className="panel-sub">Drawbacks</h4>
          {bad.length === 0 ? <p className="hint">None.</p> : (
            <ul className="fx-list">{bad.map((r) => <li key={r.key} className="fx-bad"><span className="fx-mark" aria-hidden="true">-</span>{r.text} <span className="muted">{r.src}</span></li>)}</ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function LoadoutPicker({ profile, loadout, onChange }: { profile: MetaProfile; loadout: Loadout; onChange: (l: Loadout) => void }) {
  const slots = passiveSlots(profile, gameData, BALANCE);
  const error = validateLoadout(profile, loadout, gameData, BALANCE);
  const full = loadout.passiveIds.length >= slots;
  const togglePassive = (id: string): void => {
    const has = loadout.passiveIds.includes(id);
    onChange({ ...loadout, passiveIds: has ? loadout.passiveIds.filter((p) => p !== id) : [...loadout.passiveIds, id] });
  };
  return (
    <div className="lo-picker">
      <h4 className="panel-sub">Trait <span className="muted">(pick one; every trait has a drawback)</span></h4>
      <div className="lo-grid" role="radiogroup" aria-label="Founder trait">
        {TRAITS.map((n) => {
          const owned = profile.owned.includes(n.id);
          const selected = loadout.traitId === n.id;
          return (
            <div key={n.id} className={`lo-card ${selected ? 'is-selected' : ''} ${owned ? '' : 'is-locked'}`}>
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`Trait ${n.name}`}
                disabled={!owned}
                onClick={() => onChange({ ...loadout, traitId: n.id })}
              >
                <span className="lo-name art-mark art-mark-sm"><Portrait id={`trait:${n.id}`} size={26} />{n.name}</span>
                <span className="tag">{owned ? (selected ? 'Selected' : 'Owned') : 'Locked'}</span>
              </button>
              {n.effects.length === 0 ? <p className="hint">{n.description}</p> : <EffectList node={n} />}
              {!owned && <LockedNote node={n} />}
            </div>
          );
        })}
      </div>
      <h4 className="panel-sub">
        Passives{' '}
        <span className="muted">
          ({String(loadout.passiveIds.length)} of {String(slots)} slot{slots === 1 ? '' : 's'} used)
        </span>
      </h4>
      <div className="lo-grid" role="group" aria-label="Founder passives">
        {PASSIVES.map((n) => {
          const owned = profile.owned.includes(n.id);
          const on = loadout.passiveIds.includes(n.id);
          const blocked = !on && full;
          return (
            <div key={n.id} className={`lo-card ${on ? 'is-selected' : ''} ${owned ? '' : 'is-locked'}`}>
              <Hint reason={blocked ? 'All passive slots are used. Buy more slots in the Founder tree.' : undefined} disabled={blocked}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`Passive ${n.name}`}
                  disabled={!owned || blocked}
                  onClick={() => togglePassive(n.id)}
                >
                  <span className="lo-name">{n.name}</span>
                  <span className="tag">{owned ? (on ? 'Equipped' : 'Owned') : 'Locked'}</span>
                </button>
              </Hint>
              <EffectList node={n} />
              {!owned && <LockedNote node={n} />}
            </div>
          );
        })}
      </div>
      {error !== null && <p role="alert" className="alert alert-bad">{error}</p>}
      <LoadoutSummary loadout={loadout} />
      <p className="hint">Trait and passive bonuses are capped at {pct(BALANCE.meta.totalCap, 0)} in total; drawbacks are never capped.</p>
    </div>
  );
}
