import { gameData } from '../../../data';
import type { MetaProfile, ScenarioDef } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { eraName } from '../../era';
import { scenarioUnlocked, scenarioYear, unlockText } from '../../profile/metaFormat';
import { useProfileStore } from '../../profile/profileStore';
import { useGameStore } from '../../store';

function LpChip({ s }: { s: ScenarioDef }) {
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[['Legacy points from the score', 'x1.00'], ['Scenario multiplier (late starts have shorter runs)', `x${s.lpMult.toFixed(2)}`]]}
          total={['LP multiplier', `x${s.lpMult.toFixed(2)}`]}
        />
      }
    >
      <span className="tag num">LP x{s.lpMult.toFixed(2)}</span>
    </Tooltip>
  );
}

export function ScenarioPicker({
  profile,
  selectedId,
  onSelect,
}: {
  profile: MetaProfile;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const buy = useProfileStore((s) => s.buyScenario);
  const readOnly = useProfileStore((s) => s.readOnly);
  const pushToast = useGameStore((s) => s.pushToast);
  return (
    <div className="sc-grid" role="radiogroup" aria-label="Scenario">
      {gameData.scenarios.map((s) => {
        const unlocked = scenarioUnlocked(profile, s);
        const selected = selectedId === s.id;
        const canBuy = !unlocked && s.unlock.lpCost !== null;
        const cost = s.unlock.lpCost ?? 0;
        return (
          <div key={s.id} className={`sc-card ${selected ? 'is-selected' : ''} ${unlocked ? '' : 'is-locked'}`} data-era={s.era}>
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Scenario ${s.name}`}
              disabled={!unlocked}
              onClick={() => onSelect(s.id)}
            >
              <span className="sc-head">
                <span className="sc-year num">{scenarioYear(s)}</span>
                <span className="era-badge"><i className="era-dot" aria-hidden="true" />Era {s.era}: {eraName(s.era)}</span>
              </span>
              <span className="sc-name">{s.name}</span>
              <span className="sc-blurb">{s.blurb}</span>
            </button>
            <div className="sc-foot">
              <LpChip s={s} />
              {unlocked ? (
                <span className="tag is-ok">{selected ? 'Selected' : 'Unlocked'}</span>
              ) : (
                <span className="tag is-lock">Locked</span>
              )}
            </div>
            {!unlocked && (
              <div className="sc-lock">
                <p className="hint">Unlock: {unlockText(s)}.</p>
                {canBuy && (
                  <ConfirmButton
                    label={`Unlock ${s.name} for ${String(cost)} LP`}
                    disabled={readOnly || profile.lp < cost}
                    title={profile.lp < cost ? `Needs ${String(cost)} LP (you have ${String(profile.lp)})` : undefined}
                    cost={<>Spend {cost} LP to unlock {s.name}. You have {profile.lp} LP; {profile.lp - cost} left. LP spent is never refunded.</>}
                    onConfirm={() => {
                      const err = buy(s.id);
                      if (err) pushToast('error', err);
                    }}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
