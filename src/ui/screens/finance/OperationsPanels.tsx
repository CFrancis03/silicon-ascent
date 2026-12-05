// Finance: tech-debt paydown and compute (owned / rented). Reads selectors, dispatches player actions only.
import { useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { debtInfo, eraValue, weeklyBurn } from '../../../sim';
import type { GameState } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Meter } from '../../components/Meter';
import { Breakdown, Hint, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtWeeks } from '../../format';
import { useGameStore } from '../../store';

const E = BALANCE.economy;

export function DebtPanel({ g }: { g: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const d = debtInfo(g);
  const [frac, setFrac] = useState(d.paydownFrac);
  const [seen, setSeen] = useState(d.paydownFrac);
  if (seen !== d.paydownFrac) {
    setSeen(d.paydownFrac);
    setFrac(d.paydownFrac);
  }
  return (
    <section className="panel" aria-label="Tech debt" data-tour="tech-debt">
      <h3 className="panel-title">Tech debt</h3>
      <div className="meter-row">
        <span>Debt vs capacity</span>
        <Meter frac={Math.min(1, d.ratio)} tone={d.ratio > 0.8 ? 'bad' : d.ratio > 0.5 ? 'warn' : undefined} label="Tech debt ratio" />
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Debt points', fmtNum(d.debt, 1)],
                ['Capacity (engineering output and ops)', fmtNum(d.capacity, 1)],
                ['Slows development, hurts quality, lowers morale', `up to -${String(E.debtMorale)} morale at 100%`],
              ]}
              total={['Debt ratio', fmtPct(d.ratio, 1)]}
            />
          }
        >
          <span className="num">{fmtPct(d.ratio)}</span>
        </Tooltip>
      </div>
      <label>
        Paydown:{' '}
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Share of engineering work spent on cleanup', fmtPct(frac, 0)],
                ['Maximum allowed', fmtPct(d.maxPaydownFrac, 0)],
                ['Current setting', fmtPct(d.paydownFrac, 0)],
                ['Debt now', fmtNum(d.debt, 1)],
              ]}
              total={['New product work slowed by', fmtPct(frac, 0)]}
            />
          }
        >
          <strong className="num">{fmtPct(frac, 0)}</strong>
        </Tooltip>
        <input type="range" min={0} max={d.maxPaydownFrac} step={0.05} value={frac} onChange={(e) => setFrac(Number(e.target.value))} aria-label="Debt paydown share" />
      </label>
      <div className="action-row">
        <button type="button" className="primary" disabled={Math.abs(frac - d.paydownFrac) < 1e-9} onClick={() => dispatch({ type: 'setDebtPaydown', frac })}>
          Apply paydown
        </button>
      </div>
      <p className="hint">Paying down diverts that share of engineers&apos; build work to refactoring, so launches slow by the same share while debt shrinks.</p>
    </section>
  );
}

export function ComputePanel({ g }: { g: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const co = g.company;
  const c = co.compute;
  const era = g.world.era;
  const feats = g.research.unlocked.features;
  const eraOk = era >= E.computeUnlockEra;
  const canOwn = eraOk && feats.includes('ownCompute');
  const canRent = eraOk && feats.includes('rentCompute');
  const capex = eraValue(E.computeCapex, era);
  const upkeep = eraValue(E.computeUpkeep, era);
  const rentPrice = eraValue(E.computeRentPrice, era);
  const [units, setUnits] = useState(1);
  const [rent, setRent] = useState(c.rented);
  const [seen, setSeen] = useState(c.rented);
  if (seen !== c.rented) {
    setSeen(c.rented);
    setRent(c.rented);
  }
  const burn = weeklyBurn(g);
  const building = c.building.reduce((a, b) => a + b.units, 0);
  const cost = units * capex;
  const supply = c.owned + c.rented;
  const short = c.demand > 0 ? c.shortfall / Math.max(1, c.demand) : 0;
  const ownGate = !eraOk ? 'Compute is not available in this era yet.' : canOwn ? null : 'Research a datacenter technology first.';
  const rentGate = !eraOk ? 'Compute is not available in this era yet.' : canRent ? null : 'Research a cloud technology first.';
  const ownBlock = ownGate ?? (cost > co.cash ? `Not enough cash: ${fmtMoneyExact(cost)} needed.` : null);
  return (
    <section className="panel" aria-label="Compute" data-tour="compute">
      <h3 className="panel-title">Compute</h3>
      <div className="detail-grid">
        <div className="kpi">
          <span className="kpi-label">Supply / demand</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Owned units', fmtNum(c.owned, 1)],
                  ['Rented units', fmtNum(c.rented, 1)],
                  ['Demand (research moonshots, hosted products)', fmtNum(c.demand, 1)],
                  ['Shortfall', fmtNum(c.shortfall, 1)],
                ]}
                total={['Throttle on hosted fill / data research', fmtPct(short, 0)]}
              />
            }
          >
            <span className={`kpi-value num ${short > 0 ? 'is-warn' : ''}`}>{fmtNum(supply, 1)} / {fmtNum(c.demand, 1)}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Compute cost / wk</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  [`Owned upkeep (${fmtNum(c.owned, 1)} x ${fmtMoneyExact(upkeep)})`, fmtMoneyExact(c.owned * upkeep)],
                  [`Rented (${fmtNum(c.rented, 1)} x ${fmtMoneyExact(rentPrice)}, before tech discounts)`, fmtMoneyExact(c.rented * rentPrice)],
                ]}
                total={['In weekly burn', fmtMoneyExact(burn.compute)]}
              />
            }
          >
            <span className="kpi-value num">{fmtMoney(burn.compute)}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Being built</span>
          <Tooltip
            content={
              <Breakdown
                rows={c.building.map((b): [string, string] => [`${fmtNum(b.units, 1)} units ready week ${String(b.readyTick)}`, fmtWeeks(Math.max(0, b.readyTick - g.tick))])}
                total={['Build time per order', fmtWeeks(E.computeBuildWeeks)]}
              />
            }
          >
            <span className="kpi-value num">{fmtNum(building, 1)}</span>
          </Tooltip>
        </div>
      </div>
      {!eraOk && <p className="hint is-warn">Compute is not available in this era yet (from era {String(E.computeUnlockEra)}).</p>}
      {eraOk && !canOwn && <p className="hint is-warn">Owning: {ownGate}</p>}
      {eraOk && !canRent && <p className="hint is-warn">Renting: {rentGate}</p>}
      <div className="field">
        <label>
          Buy units{' '}
          <input type="number" min={1} step={1} value={units} aria-label="Compute units to buy" style={{ width: 90 }} onChange={(e) => setUnits(Math.max(1, Math.floor(Number(e.target.value) || 1)))} />
        </label>
        <p className="hint">
          <Tooltip content={<Breakdown rows={[['Capex per unit this era', fmtMoneyExact(capex)], ['Units', String(units)], ['Upkeep per unit / wk after it is built', fmtMoneyExact(upkeep)]]} total={['Cost now', fmtMoneyExact(cost)]} />}>
            <span className="num">{fmtMoney(cost)}</span>
          </Tooltip>{' '}
          now, ready in {fmtWeeks(E.computeBuildWeeks)}, then {fmtMoney(units * upkeep)}/wk upkeep.
          {ownBlock && ownBlock !== ownGate && <span className="is-warn"> {ownBlock}</span>}
        </p>
        <ConfirmButton
          label="Buy compute"
          disabled={ownBlock !== null}
          reason={ownBlock}
          cost={<>Pay {fmtMoneyExact(cost)} for {String(units)} units. They arrive in {fmtWeeks(E.computeBuildWeeks)} and then cost {fmtMoneyExact(units * upkeep)}/wk.</>}
          onConfirm={() => dispatch({ type: 'buyCompute', units })}
        />
      </div>
      <div className="field">
        <label>
          Rent units{' '}
          <input type="number" min={0} step={1} value={rent} aria-label="Rented compute units" style={{ width: 90 }} onChange={(e) => setRent(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
        </label>
        <p className="hint">
          <Tooltip content={<Breakdown rows={[['Rent per unit / wk this era', fmtMoneyExact(rentPrice)], ['Units', String(rent)], ['Currently rented', fmtNum(c.rented, 1)]]} total={['Weekly rent (before tech discounts)', fmtMoneyExact(rent * rentPrice)]} />}>
            <span className="num">{fmtMoney(rent * rentPrice)}/wk</span>
          </Tooltip>{' '}
          starts at once and can be changed any time.
        </p>
        <Hint reason={rentGate} disabled={rentGate !== null}>
          <button type="button" disabled={rentGate !== null || rent === c.rented} onClick={() => dispatch({ type: 'setRentedCompute', units: rent })}>
            Set rented units
          </button>
        </Hint>
      </div>
    </section>
  );
}
