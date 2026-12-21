import { memo, useMemo } from 'react';
import { collapsePayPolicy, compactLogMoney } from '../logView';
import { dashboardAlerts } from '../alerts';
import { DISCIPLINES, ROLES, displayNet, displayRunway, eraCostOutlook, headcountByRole } from '../../sim';
import type { Discipline, GameState, Role } from '../../sim';
import { ALERTS, BALANCE } from '../../data/balance';
import { MoraleDrivers } from '../components/MoraleDrivers';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { VictoryGuide } from '../components/VictoryGuide';
import { VictoryPanel } from '../components/VictoryPanel';
import { MilestoneCards } from '../components/MilestoneCards';
import { ValuationTip } from '../components/ValuationTip';
import { StatCard } from '../components/StatCard';
import { NetBreakdown, RunwayBreakdown } from '../components/MoneyTooltips';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtRunway, fmtUnitSize } from '../format';
import { useGameStore } from '../store';
import { ReturnToResearch } from '../advisor/ReturnToResearch';
import { NeedsYouNow } from '../advisor/NeedsYouNow';
import { GarageGoals } from '../advisor/GarageGoals';
import { More } from '../view';
import { useView } from '../viewState';
import { BarChart } from '../components/BarChart';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const CashCard = memo(function CashCard() {
  const cash = useGameStore((s) => s.game?.company.cash ?? 0);
  const history = useGameStore((s) => s.game?.history.cash);
  return (
    <StatCard
      label="Cash"
      tour="cash"
      value={fmtMoney(cash)}
      n={cash}
      tone={cash <= 0 ? 'bad' : 'neutral'}
      spark={history}
      tooltip={<Breakdown rows={[['Exact balance', fmtMoneyExact(cash)]]} />}
    />
  );
});

function useGame(): GameState {
  const g = useGameStore((s) => s.game);
  if (!g) throw new Error('Dashboard needs a running game');
  return g;
}

const ValuationCard = memo(function ValuationCard() {
  const val = useGameStore((s) => s.game?.finance.valuation ?? 0);
  const eq = useGameStore((s) => s.game?.finance.founderEquity ?? 1);
  const parts = useGameStore((s) => s.game?.finance.valuationParts);
  const fin = useGameStore((s) => s.game?.finance);
  const pub = useGameStore((s) => s.game?.finance.public !== null);
  if (!parts || !fin) return null;
  return (
    <StatCard
      label={pub ? 'Market cap' : 'Valuation'}
      value={fmtMoney(val)}
      n={val}
      tone={eq < BALANCE.finance.controlEquity ? 'warn' : 'neutral'}
      tooltip={<ValuationTip f={fin} />}
      sub={
        <Tooltip content={<Breakdown rows={[['Your equity', fmtPct(eq, 2)], ['Stake value', fmtMoneyExact(val * eq)]]} total={['Control line', fmtPct(BALANCE.finance.controlEquity)]} />}>
          <span className="num">Equity {fmtPct(eq, 1)} ({fmtMoney(val * eq)})</span>
        </Tooltip>
      }
    />
  );
});

const BurnCard = memo(function BurnCard() {
  const burn = useGameStore((s) => s.game?.company.burn);
  const net = useGameStore((s) => (s.game ? displayNet(s.game) : 0));
  const g = useGameStore((s) => s.game);
  if (!burn || !g) return null;
  return (
    <StatCard
      label="Fixed costs / week"
      value={fmtMoney(burn.total)}
      n={burn.total}
      tooltip={
        <Breakdown
          rows={[
            ['Salaries', fmtMoneyExact(burn.salaries)],
            ['Rent', fmtMoneyExact(burn.rent)],
            ['Compute', fmtMoneyExact(burn.compute)],
            ['Other opex', fmtMoneyExact(burn.other)],
            ...(burn.contracts > 0 ? ([['Retainers', fmtMoneyExact(burn.contracts)]] as [string, string][]) : []),
          ]}
          total={['Fixed costs', fmtMoneyExact(burn.total)]}
        />
      }
      sub={
        <Tooltip content={<NetBreakdown g={g} />}>
          <span className="num">Net {net < 0 ? '-' : ''}{fmtMoney(Math.abs(net))}/wk</span>
        </Tooltip>
      }
    />
  );
});

/** Simple view: signed net per week replaces the "Fixed costs" card (the fixed-cost split stays in Detailed). */
const NetCard = memo(function NetCard() {
  const g = useGameStore((s) => s.game);
  if (!g) return null;
  const net = displayNet(g);
  return (
    <StatCard
      label="Net / week"
      value={`${net < 0 ? '-' : '+'}${fmtMoney(Math.abs(net))}`}
      tone={net < 0 ? 'warn' : 'neutral'}
      tooltip={<NetBreakdown g={g} />}
    />
  );
});

function RunwayCard({ g }: { g: GameState }) {
  const rw = displayRunway(g);
  const ids = dashboardAlerts(g).map((a) => a.id);
  const tone = rw === null ? 'good' : ids.includes('bankrupt') ? 'bad' : ids.some((i) => i.startsWith('runway')) ? 'warn' : 'neutral';
  const era = eraCostOutlook(g);
  // E2: the runway is today's pace; the next era raises pay, rent and overhead (not revenue), so say so under it.
  const view = useView();
  const eraSub = view === 'detailed' && era?.rises && era.weeksToEarliest <= ALERTS.era.noteLeadWeeks ? (
    <Tooltip content={<RunwayBreakdown g={g} />}>
      <span className="num" data-testid="runway-era-note">
        {era.nextName}: costs x{era.ratio.toFixed(1)}
      </span>
    </Tooltip>
  ) : undefined;
  return (
    <StatCard
      label="Runway"
      tour="runway"
      value={rw === null ? 'Profitable' : fmtRunway(rw)}
      tone={tone === 'neutral' && era?.alert && era.weeksToEarliest <= ALERTS.era.noteLeadWeeks ? 'warn' : tone}
      sub={eraSub}
      tooltip={<RunwayBreakdown g={g} />}
    />
  );
}

function RpTable({ g }: { g: GameState }) {
  const total = DISCIPLINES.reduce((a, d) => a + g.company.rpRate[d], 0);
  const data = DISCIPLINES.map((d: Discipline) => {
    const b = g.company.rpBreakdown[d];
    return {
      id: d,
      label: cap(d),
      value: g.company.rpRate[d],
      tip: (
        <Breakdown
          rows={[
            ['Research teams', fmtNum(b.team, 2)],
            ['Passive (products)', fmtNum(b.passive, 2)],
            ['Tech multiplier', `x${b.modMult.toFixed(2)}`],
            ['Data multiplier', `x${b.dataMult.toFixed(2)}`],
            ['Compute throttle', `x${b.computeMult.toFixed(2)}`],
            ...(b.contract > 0 ? ([['Contract research', `+${fmtNum(b.contract, 2)}`]] as [string, string][]) : []),
            ['Bank', fmtNum(g.research.banks[d], 1)],
          ]}
          total={['RP per week', fmtNum(b.total, 2)]}
        />
      ),
    };
  });
  return (
    <section className="panel" aria-label="Research points per week">
      <h3 className="panel-title">
        Research points / week{' '}
        <Tooltip content={<Breakdown rows={DISCIPLINES.map((d) => [cap(d), fmtNum(g.company.rpRate[d], 2)] as [string, string])} total={['All disciplines', fmtNum(total, 2)]} />}>
          <span className="num">{fmtNum(total, 2)}</span>
        </Tooltip>
      </h3>
      <BarChart data={data} label="Research points per week by discipline" format={(v) => fmtNum(v, 2)} className="rp-chart" />
    </section>
  );
}

function TeamPanel({ g }: { g: GameState }) {
  const hc = headcountByRole(g);
  const counts = { get: (r: Role) => hc[r], has: (r: Role) => hc[r] > 0 };
  const m = g.company.morale;
  const rep = g.company.reputation;
  return (
    <section className="panel" aria-label="Team and reputation">
      <h3 className="panel-title">Team</h3>
      <Tooltip
        content={
          <Breakdown
            rows={ROLES.map((r) => [cap(r), String(counts.get(r) ?? 0)] as [string, string])}
            total={['Employees', String(g.company.staff.length)]}
          />
        }
      >
        <span className="stat-value num">{g.company.staff.length}</span>
      </Tooltip>
      <span className="muted"> staff{g.company.unitSize > 1 ? ` (each stands for about ${fmtUnitSize(g.company.unitSize)} people)` : ''}</span>
      <ul className="role-list">
        {ROLES.filter((r) => counts.has(r)).map((r) => (
          <li key={r}>
            {cap(r)} <span className="num" data-plain="">{counts.get(r)}</span>
          </li>
        ))}
      </ul>
      <div className="kv">
        <span>Morale</span>
        <Tooltip content={<MoraleDrivers g={g} />}>
          <span className="num">{Math.round(m.avg)}</span>
        </Tooltip>
      </div>
      <h4 className="panel-sub">Reputation</h4>
      {(['consumer', 'enterprise', 'investor'] as const).map((k) => (
        <div className="kv" key={k}>
          <span>{cap(k)}</span>
          <Tooltip
            content={
              <Breakdown
                rows={[['Score (0-100)', rep[k].toFixed(1)]]}
                total={['Drifts toward', String(BALANCE.economy.repAnchor)]}
              />
            }
          >
            <span className="num">{Math.round(rep[k])}</span>
          </Tooltip>
        </div>
      ))}
    </section>
  );
}

function LogPanel({ g }: { g: GameState }) {
  // D11: pay-policy raises are one line per quarter here (the log is only read from the last stretch).
  const recent = useMemo(() => collapsePayPolicy(g.log.slice(-120)).slice(-8).reverse(), [g.log]);
  return (
    <section className="panel dash-wide" aria-label="Recent log">
      <h3 className="panel-title">Log</h3>
      <ul className="log-list">
        {recent.map((l, i) => (
          <li key={`${String(l.tick)}-${String(i)}`} className={`log-${l.kind}`}>
            <span className="muted num" data-plain="">w{l.tick}</span> {compactLogMoney(l.text)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RevenueCard({ g }: { g: GameState }) {
  const hist = useGameStore((st) => st.game?.history.revenue);
  const view = useView();
  return (
    <StatCard
      label="Revenue / week"
      value={fmtMoney(g.company.revenueLastWeek)}
      n={g.company.revenueLastWeek}
      spark={hist}
      tooltip={<Breakdown rows={[['Last week', fmtMoneyExact(g.company.revenueLastWeek)]]} />}
      sub={
        view === 'detailed' ? (
          <Tooltip content={<Breakdown rows={[['Tech debt vs capacity', fmtPct(g.company.debtRatio, 1)]]} total={['Effect', 'slower dev, lower quality and morale']} />}>
            <span className="muted">Tech debt {fmtPct(g.company.debtRatio)}</span>
          </Tooltip>
        ) : undefined
      }
    />
  );
}

export function Dashboard() {
  const g = useGame();
  const view = useView();
  return (
    <div className="dashboard">
      <ReturnToResearch g={g} />
      <NeedsYouNow g={g} />
      <GarageGoals g={g} />
      <div className="stat-row">
        <CashCard />
        {view === 'simple' ? <NetCard /> : <BurnCard />}
        <RunwayCard g={g} />
        {view === 'simple' ? (
          <>
            <RevenueCard g={g} />
            <ValuationCard />
          </>
        ) : (
          <>
            <ValuationCard />
            <RevenueCard g={g} />
          </>
        )}
      </div>
      {view === 'simple' && <VictoryPanel g={g} />}
      <More id="dashboard">
        <div className="dash-grid">
          <RpTable g={g} />
          <TeamPanel g={g} />
          <MilestoneCards g={g} />
          <LogPanel g={g} />
        </div>
        {view === 'detailed' && <VictoryPanel g={g} />}
        <VictoryGuide g={g} />
      </More>
    </div>
  );
}
