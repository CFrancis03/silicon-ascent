// Finance: tech-debt paydown, compute (owned / rented) and fulfilment contracts. Reads selectors, dispatches player
// actions only.
import { useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { CHANNELS, DISCIPLINES, channelGatesDemand, contractResearchQuote, computeBundledText, computeTechLabels, computeThrottleAdvice, computeThrottle, contractQuote, debtInfo, eraValue, serviceInfo, unfilledDemand, unfilledSummary, unfilledText, weeklyBurn } from '../../../sim';
import type { Channel, Discipline, GameState } from '../../../sim';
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
  // M28 A1: until a compute feature, what hosted products use is bought for you at a markup.
  const advice = computeThrottleAdvice(g, undefined, undefined, fmtMoney);
  const bundledText = computeBundledText(computeThrottle(g), computeTechLabels(g), fmtMoney);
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
                  ...(c.bundled > 0
                    ? [[`Bought for you (${fmtNum(c.bundled, 1)} x ${String(E.computeBundledMult)} x ${fmtMoneyExact(rentPrice)})`, fmtMoneyExact(c.bundled * E.computeBundledMult * rentPrice)] as [string, string]]
                    : []),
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
      {bundledText !== null && (
        <p className="hint" data-testid="compute-bundled-finance">
          {bundledText}
        </p>
      )}
      {advice !== null && (
        <p className="hint is-warn" data-testid="compute-throttle-finance">
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Compute short', `${fmtNum(c.shortfall, 1)} of ${fmtNum(c.demand, 1)} units`],
                  ...advice.products.slice(0, 5).map((p): [string, string] => [`Sales lost: ${p.name}`, `${fmtMoneyExact(p.lost)}/wk`]),
                  ['Renting the missing units', `${fmtMoneyExact(advice.rentCost)}/wk`],
                ]}
                total={['Sales lost to the compute throttle', `${fmtMoneyExact(advice.lostSales)}/wk`]}
              />
            }
          >
            <span>{advice.text}</span>
          </Tooltip>
        </p>
      )}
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

const CONTRACT_LABEL: Record<Channel, string> = { ops: 'Ops', sales: 'Sales', support: 'Support' };

/** One channel's contract: in-house / contracted / load, the target, the limit and the cost preview (midlate-game.md §3). */
function ContractRow({ g, ch, open: eraOpen }: { g: GameState; ch: Channel; open: boolean }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const cur = g.company.contracts[ch].target;
  const [target, setTarget] = useState(cur);
  const [seen, setSeen] = useState(cur);
  if (seen !== cur) {
    setSeen(cur);
    setTarget(cur);
  }
  const c = g.market.capacity[ch];
  const q = contractQuote(g, ch, target);
  const gap = contractQuote(g, ch);
  const unfilled = unfilledDemand(g, ch);
  const away = unfilledText(unfilledSummary(g, ch), fmtMoney);
  const label = CONTRACT_LABEL[ch];
  // M39 C: support contracts are retired; the row states what serving users costs instead.
  if (!channelGatesDemand(ch)) {
    const svc = serviceInfo(g); // null until there are users to support
    return (
      <div className="field contract-row" data-channel={ch}>
        <h4 className="panel-sub">{label}</h4>
        {svc ? (
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Users to support $/wk (at reference prices)', fmtMoneyExact(svc.load)],
                  ['Covered by your team $/wk', fmtMoneyExact(svc.inHouse)],
                  ['Cost per outsourced $1', fmtMoneyExact(svc.overRate)],
                ]}
                total={['Outsourcing cost last week', fmtMoneyExact(svc.outsourcedCost)]}
              />
            }
          >
            <p className="num" data-testid={`contract-strip-${ch}`}>
              Outsourced automatically: your team covers {fmtPct(svc.covered)} of users; outsourcing costs {fmtMoney(svc.outsourcedCost)}/wk.
            </p>
          </Tooltip>
        ) : (
          <p className="hint" data-testid={`contract-strip-${ch}`}>
            Outsourced automatically when your team can’t cover your users.
          </p>
        )}
      </div>
    );
  }
  // M39 §G: a weekly sprint twist can ban a channel's contracts; the twist is the reason shown.
  const open = eraOpen && q.banned === null;
  const gate = q.banned ?? (eraOpen ? null : `Fulfilment contracts open in era ${String(q.minEra)}.`);
  return (
    <div className="field contract-row" data-channel={ch}>
      <h4 className="panel-sub">{label}</h4>
      <Tooltip
        content={
          <Breakdown
            rows={[
              ['In-house capacity $/wk (your staff)', fmtMoneyExact(c.inHouse)],
              ['Contracted capacity $/wk (ramping to the target)', fmtMoneyExact(c.contract)],
              ['Load $/wk', fmtMoneyExact(c.load)],
              ['Demand turned away $/wk', fmtMoneyExact(unfilled)],
            ]}
            total={['Fill (share of demand served)', fmtPct(c.fill)]}
          />
        }
      >
        <p className="num" data-testid={`contract-strip-${ch}`}>
          In-house {fmtMoney(c.inHouse)} / contracted {fmtMoney(c.contract)} / load {fmtMoney(c.load)} per wk
          {away !== '' ? `, turning away ${away}` : ''}
        </p>
      </Tooltip>
      <label>
        Target $/wk{' '}
        <input
          type="number"
          min={0}
          step={1000}
          value={target}
          disabled={!open}
          aria-label={`${label} contract target`}
          style={{ width: 130 }}
          onChange={(e) => setTarget(Math.max(0, Math.round(Number(e.target.value) || 0)))}
        />
      </label>{' '}
      {open && gap.settles > 0 && Math.round(gap.settles) !== target && (
        <button type="button" className="link" onClick={() => setTarget(Math.round(gap.settles))}>
          Cover the gap ({fmtMoney(gap.settles)})
        </button>
      )}
      <p className="hint" data-testid={`contract-limit-${ch}`}>
        Manage up to {String(q.maxMult)}x your in-house capacity: {fmtMoney(q.limit)}/wk now. Your own staff are used first.
        {open && target > q.limit ? ` Above the limit: the contract stops at ${fmtMoney(q.limit)}/wk until you add ${ch} staff.` : ''}
      </p>
      <p className="hint" data-testid={`contract-cost-${ch}`}>
        <Tooltip
          content={
            <Breakdown
              rows={[
                [`Retainer (${fmtPct(q.retainerRate, 0)} of ${fmtMoneyExact(q.settles)} capacity)`, fmtMoneyExact(q.retainer)],
                [`Fee (${fmtPct(q.feeRate, 0)} of ≈ ${fmtMoneyExact(Math.min(q.settles, q.unmetLoad))} it carries at today's demand)`, fmtMoneyExact(q.fee)],
              ]}
              total={['Estimated cost per week', fmtMoneyExact(q.cost)]}
            />
          }
        >
          <span className="num">
            Retainer {fmtMoney(q.retainer)}/wk + fee ≈ {fmtMoney(q.fee)}/wk
          </span>
        </Tooltip>{' '}
        ({fmtPct(q.feeRate, 0)} of the sales contractors carry). Capacity ramps toward the target over a few weeks, both ways.
      </p>
      {q.banned !== null && (
        <p className="hint" data-testid={`contract-banned-${ch}`}>
          {q.banned}
        </p>
      )}
      <Hint reason={gate} disabled={gate !== null}>
        <button type="button" disabled={gate !== null || target === cur} onClick={() => dispatch({ type: 'setContract', channel: ch, target })}>
          Set {ch} contract
        </button>
      </Hint>
    </div>
  );
}

export function ContractsPanel({ g }: { g: GameState }) {
  const C = BALANCE.market.contracts;
  const open = g.world.era >= C.minEra;
  return (
    <section className="panel" aria-label="Fulfilment contracts" data-tour="contracts">
      <h3 className="panel-title">Fulfilment contracts</h3>
      <p className="hint">
        Buy {channelGatesDemand('support') ? 'ops, sales and support' : 'ops and sales'} capacity from contractors when your staff can&apos;t keep up (a hit, or a full office). It costs a weekly retainer on the
        capacity plus a fee on what it sells, so staff are cheaper wherever you have desks for them.
      </p>
      {CHANNELS.map((ch) => (
        <ContractRow key={ch} g={g} ch={ch} open={open} />
      ))}
    </section>
  );
}

/**
 * M30 D15 contract research (design-m30-b.md §1): a weekly budget that buys RP for one discipline from outside labs,
 * with diminishing returns. Minimal control; part C polishes it.
 */
export function ContractResearchPanel({ g }: { g: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const cur = g.company.contractResearch;
  const [budget, setBudget] = useState(cur.budget);
  const [discipline, setDiscipline] = useState<Discipline>(cur.discipline);
  const [seen, setSeen] = useState(cur);
  if (seen !== cur) {
    setSeen(cur);
    setBudget(cur.budget);
    setDiscipline(cur.discipline);
  }
  const q = contractResearchQuote(g, budget, discipline);
  const gate = q.open ? null : q.reason;
  const CR = BALANCE.research.contract;
  // M35: p0 may be the size price, so the in-house price reads the pay price.
  const inHousePrice = CR.premium > 0 ? q.payPrice / CR.premium : 0;
  const fill = q.maxRp > 0 ? q.rp / q.maxRp : 0;
  if (!q.open) {
    return (
      <section className="panel" aria-label="Contract research" data-testid="contract-research">
        <h3 className="panel-title">Contract research</h3>
        <p className="hint" data-testid="contract-research-locked">
          Contract research opens in era {String(BALANCE.research.contract.minEra)}.
        </p>
      </section>
    );
  }
  return (
    <section className="panel" aria-label="Contract research" data-testid="contract-research">
      <h3 className="panel-title">Contract research</h3>
      <p className="hint">
        Pay outside labs for extra research, directed by your own research staff. The first dollar buys RP at {fmtNum(CR.premium, 1)}x what a researcher costs
        you or more (a big company pays on its size), and each extra dollar buys less.
      </p>
      <label>
        Budget $/wk{' '}
        <input
          type="number"
          min={0}
          step={1000}
          value={budget}
          disabled={!q.open}
          aria-label="Contract research budget"
          style={{ width: 130 }}
          onChange={(e) => setBudget(Math.max(0, Math.round(Number(e.target.value) || 0)))}
        />
      </label>{' '}
      <label>
        Discipline{' '}
        <select value={discipline} disabled={!q.open} aria-label="Contract research discipline" onChange={(e) => setDiscipline(e.target.value as Discipline)}>
          {DISCIPLINES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <p className="hint" data-testid="contract-research-quote">
        {q.reason ?? (
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Your own research (directs the labs), RP/wk', fmtNum(q.inHouseRp, 1)],
                  ['In-house price per RP (your researchers)', fmtMoneyExact(inHousePrice)],
                  ['Priced on', q.priceBasis === 'size' ? 'your size (annual revenue)' : 'researcher pay'],
                  ['Pay price per RP', fmtMoneyExact(q.payPrice)],
                  ['Size price per RP', fmtMoneyExact(q.sizePrice)],
                  ['Price of the first contract RP', fmtMoneyExact(q.pricePerRp)],
                  ['Ceiling (contract RP never exceeds)', `${fmtNum(q.maxRp, 1)} RP/wk`],
                  ['Average price per RP at this budget', fmtMoneyExact(q.avgPrice)],
                  ['Price of the last RP', fmtMoneyExact(q.marginalPrice)],
                  ['Spent per week (capped by cash)', fmtMoneyExact(q.spend)],
                  ['Budget as % of annual revenue', fmtPct(q.revenueShare, 1)],
                ]}
                total={['Contract RP per week', fmtNum(q.rp, 1)]}
              />
            }
          >
            <span className="num">
              Buys about {fmtNum(q.rp, 1)} RP/wk for {fmtMoney(q.spend)}/wk
            </span>
          </Tooltip>
        )}
      </p>
      {q.reason === null && (
        <p className="hint" data-testid="contract-research-price">
          Average {fmtMoneyExact(q.avgPrice)} per RP at this budget against {fmtMoneyExact(inHousePrice)} in-house; the last RP costs {fmtMoneyExact(q.marginalPrice)}.
          The labs can add at most {fmtNum(q.maxRp, 1)} RP/wk (your own {fmtNum(q.inHouseRp, 1)} RP/wk times {fmtNum(BALANCE.research.contract.maxMult, 1)}), so spending
          past the point where the price climbs is wasted.{' '}
          <span data-testid="contract-research-basis">
            {q.priceBasis === 'size'
              ? `Priced on your size: half the ceiling (+${fmtNum(q.maxRp / 2, 1)} RP/wk) costs ${fmtPct(CR.halfCeilingShare, 0)} of revenue (${fmtMoney(q.halfCeilingSpend)}/wk). This budget is ${fmtPct(q.revenueShare, 1)} of revenue and fills ${fmtPct(fill, 0)} of the ceiling.`
              : `Priced on researcher pay: at least ${fmtNum(CR.premium, 1)}x what your researchers cost per RP.`}
          </span>
        </p>
      )}
      <Hint reason={gate} disabled={gate !== null && budget > 0}>
        <button
          type="button"
          disabled={(gate !== null && budget > 0) || (budget === cur.budget && discipline === cur.discipline)}
          onClick={() => dispatch({ type: 'setContractResearch', budget, discipline })}
        >
          Set budget
        </button>
      </Hint>
    </section>
  );
}
