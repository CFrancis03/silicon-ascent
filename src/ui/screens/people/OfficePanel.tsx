import { BALANCE } from '../../../data/balance';
import { officeInfo } from '../../../sim';
import type { OfficeInfo, OfficeOption } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact } from '../../format';
import { useGameStore } from '../../store';
import { useAdvisorStage } from '../../advisor/stage';

const E = BALANCE.economy;

function TierRow({ info, opt, kind, cash }: { info: OfficeInfo; opt: OfficeOption; kind: 'up' | 'down'; cash: number }) {
  const dispatch = useGameStore((s) => s.dispatch);
  // M31: the advisor staged this move; highlight it (the player still confirms).
  const staged = useAdvisorStage((st) => st.staged?.fix.some((f) => f.type === 'moveOffice' && f.tier === opt.tier) ?? false);
  const label = kind === 'up' ? `Move to ${opt.name}` : `Downsize to ${opt.name}`;
  const rentDelta = opt.rent - info.rent;
  const effects =
    kind === 'up'
      ? `For ${String(E.moveWeeks)} weeks output drops to ${Math.round(E.moveOutputMult * 100)}% while you move.`
      : `Everyone but the founder loses ${String(E.downgradeMoraleHit)} morale, and output drops to ${Math.round(E.moveOutputMult * 100)}% for ${String(E.moveWeeks)} weeks.`;
  return (
    <li className={`office-tier${staged ? ' is-staged' : ''}`} data-staged={staged || undefined} data-testid={`office-tier-${String(opt.tier)}`}>
      <span className="office-tier-name">
        <strong>{opt.name}</strong>
        <span className="hint">
          <Tooltip content={<Breakdown rows={[['Headcount cap', String(opt.cap)], ['You have now', String(info.headcount)]]} total={['Free desks after move', String(Math.max(0, opt.cap - info.headcount))]} />}>
            <span className="num">{opt.cap} desks</span>
          </Tooltip>
          {' | '}
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Rent there', `${fmtMoneyExact(opt.rent)}/wk`],
                  ['Rent now', `${fmtMoneyExact(info.rent)}/wk`],
                ]}
                total={['Change', `${rentDelta >= 0 ? '+' : '-'}${fmtMoneyExact(Math.abs(rentDelta))}/wk`]}
              />
            }
          >
            <span className="num">rent {fmtMoney(opt.rent)}/wk</span>
          </Tooltip>
        </span>
      </span>
      <Tooltip
        content={
          <Breakdown
            rows={[
              ['One-off move cost (era- and size-scaled)', fmtMoneyExact(opt.moveCost)],
              ['Cash now', fmtMoneyExact(cash)],
            ]}
            total={['Available now?', opt.blockedReason ?? 'yes']}
          />
        }
      >
        <span className="num">{fmtMoney(opt.moveCost)}</span>
      </Tooltip>
      <ConfirmButton
        label={label}
        danger={kind === 'down'}
        disabled={opt.blockedReason !== null}
        reason={opt.blockedReason}
        cost={
          <>
            Pay {fmtMoneyExact(opt.moveCost)} once; rent becomes {fmtMoneyExact(opt.rent)}/wk and capacity {opt.cap}. {effects}
          </>
        }
        onConfirm={() => dispatch({ type: 'moveOffice', tier: opt.tier })}
      />
      {opt.blockedReason !== null && <span className="hint is-warn office-block">{opt.blockedReason}</span>}
    </li>
  );
}

/** Current office, headcount cap, rent, and the move-up / move-down options. */
export function OfficePanel() {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const info = officeInfo(game);
  const full = info.headcount >= info.cap;
  return (
    <section className="panel office-panel" aria-label="Office" data-tour="office" id="office-panel" tabIndex={-1}>
      <h3 className="panel-title">Office</h3>
      <div className="detail-grid">
        <div className="kpi">
          <span className="kpi-label">Current office</span>
          <Tooltip content={<Breakdown rows={[['Tier', `${String(info.tier + 1)} of ${String(E.officeTiers.length)}`], ['Capacity', `${String(info.cap)} staff`], ['Rent', `${fmtMoneyExact(info.rent)}/wk`]]} />}>
            <span className="kpi-value">{info.name}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Headcount / cap</span>
          <Tooltip content={<Breakdown rows={[['Staff (founder included)', String(info.headcount)], ['Office cap', String(info.cap)]]} total={['Free desks', String(Math.max(0, info.cap - info.headcount))]} />}>
            <span className={`kpi-value num ${full ? 'is-warn' : ''}`}>
              {info.headcount} / {info.cap}
            </span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Rent / wk</span>
          <Tooltip content={<Breakdown rows={[['Base rent for this tier', fmtMoneyExact(E.officeTiers[info.tier]?.rent ?? 0)], ['Scaled by era wages, company size and rent modifiers', fmtMoneyExact(info.rent)]]} total={['Per week', fmtMoneyExact(info.rent)]} />}>
            <span className="kpi-value num">{info.rent > 0 ? fmtMoney(info.rent) : 'free'}</span>
          </Tooltip>
        </div>
      </div>
      {info.moveWeeksLeft > 0 && (
        <p className="hint is-warn">Moving: {info.moveWeeksLeft} week{info.moveWeeksLeft === 1 ? '' : 's'} left, output is reduced meanwhile.</p>
      )}
      {full && info.up && <p className="hint is-warn">The {info.name} is full: you cannot hire until you move to a bigger office.</p>}
      <ul className="office-tiers" aria-label="Office options">
        {info.up ? (
          <TierRow info={info} opt={info.up} kind="up" cash={game.company.cash} />
        ) : (
          <li className="hint">You are in the biggest office there is.</li>
        )}
        {info.down && <TierRow info={info} opt={info.down} kind="down" cash={game.company.cash} />}
      </ul>
      {info.tier + 2 < E.officeTiers.length && (
        <p className="hint">
          Later: {E.officeTiers.slice(info.tier + 2).map((t) => `${t.name} (${String(t.cap)} desks)`).join(', ')}. Each needs the one before it.
        </p>
      )}
    </section>
  );
}
