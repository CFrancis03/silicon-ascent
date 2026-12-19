import { memo, useMemo } from 'react';
import { collapsePayPolicy } from '../logView';
import { dashboardAlerts } from '../alerts';
import { DISCIPLINES, ROLES, displayNet, displayRunway, eraCostOutlook, headcountByRole } from '../../sim';
import type { Discipline, GameState, Role } from '../../sim';
import { ALERTS, BALANCE } from '../../data/balance';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { VictoryGuide } from '../components/VictoryGuide';
import { VictoryPanel } from '../components/VictoryPanel';
import { MilestoneCards } from '../components/MilestoneCards';
import { ValuationTip } from '../components/ValuationTip';
import { StatCard } from '../components/StatCard';
import { NetBreakdown, RunwayBreakdown } from '../components/MoneyTooltips';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtRunway, fmtUnitSize } from '../format';
import { useGameStore } from '../store';
import { AdvisorPanel } from '../advisor/AdvisorPanel';
import { GarageGoals } from '../advisor/GarageGoals';
import { useReplaced } from '../advisor/useAdvice';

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
      tooltip={<Breakdown rows={[['Exact balance', fmtMoneyExact(cash)]]} total={['Sparkline', 'weekly cash history']} />}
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
        <Tooltip content={<Breakdown rows={[['Your equity', fmtPct(eq, 2)], ['Value of your stake', fmtMoneyExact(val * eq)]]} total={['Control threshold', fmtPct(BALANCE.finance.controlEquity)]} />}>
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
            ...(burn.contracts > 0 ? ([['Contract retainers', fmtMoneyExact(burn.contracts)]] as [string, string][]) : []),
            ['Not included', 'product costs, marketing and loan payments (see Net)'],
          ]}
          total={['Fixed costs (booked last week)', fmtMoneyExact(burn.total)]}
        />
      }
      sub={
        <Tooltip content={<NetBreakdown g={g} />}>
          <span className="num">Net after all spending {net < 0 ? '-' : ''}{fmtMoney(Math.abs(net))}/wk</span>
        </Tooltip>
      }
    />
  );
});

function RunwayCard({ g }: { g: GameState }) {
  const rw = displayRunway(g);
  const ids = dashboardAlerts(g).map((a) => a.id);
  const tone = rw === null ? 'good' : ids.includes('bankrupt') ? 'bad' : ids.some((i) => i.startsWith('runway')) ? 'warn' : 'neutral';
  const era = eraCostOutlook(g);
  // E2: the runway is today's pace; the next era raises pay, rent and overhead (not revenue), so say so under it.
  const eraSub = era?.rises ? (
    <Tooltip content={<RunwayBreakdown g={g} />}>
      <span className="num" data-testid="runway-era-note">
        {era.nextName}: pay +{Math.round((era.step - 1) * 100)}% over {era.rampWeeks} wk, costs x{era.ratio.toFixed(1)} in all
        {era.runwayAfter !== null ? `, runway then ${fmtRunway(era.runwayAfter)}` : ''}
      </span>
    </Tooltip>
  ) : undefined;
  return (
    <StatCard
      label="Runway"
      tour="runway"
      value={rw === null ? 'Profitable' : fmtRunway(rw)}
      tone={tone === 'neutral' && era?.alert ? 'warn' : tone}
      sub={eraSub}
      tooltip={<RunwayBreakdown g={g} />}
    />
  );
}

function RpTable({ g }: { g: GameState }) {
  const total = DISCIPLINES.reduce((a, d) => a + g.company.rpRate[d], 0);
  return (
    <section className="panel" aria-label="Research points per week">
      <h3 className="panel-title">Research points / week</h3>
      <div className="rp-grid">
        {DISCIPLINES.map((d: Discipline) => {
          const b = g.company.rpBreakdown[d];
          return (
            <div className="rp-row" key={d}>
              <span>{cap(d)}</span>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Research teams', fmtNum(b.team, 2)],
                      ['Passive (product teams)', fmtNum(b.passive, 2)],
                      ['Tech and doctrine multiplier', `x${b.modMult.toFixed(2)}`],
                      ['Data pool multiplier', `x${b.dataMult.toFixed(2)}`],
                      ['Compute throttle', `x${b.computeMult.toFixed(2)}`],
                      ...(b.contract > 0 ? ([['Contract research (added)', `+${fmtNum(b.contract, 2)}`]] as [string, string][]) : []),
                    ]}
                    total={['RP per week', fmtNum(b.total, 2)]}
                  />
                }
              >
                <span className="num rp-val">{fmtNum(g.company.rpRate[d], 2)}</span>
              </Tooltip>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Banked RP (spent on techs in this discipline)', fmtNum(g.research.banks[d], 2)],
                      ['Added each week', fmtNum(g.company.rpRate[d], 2)],
                    ]}
                    total={['Weeks of output banked', g.company.rpRate[d] > 0 ? (g.research.banks[d] / g.company.rpRate[d]).toFixed(1) : '-']}
                  />
                }
              >
                <span className="rp-bank num">bank {fmtNum(g.research.banks[d], 1)}</span>
              </Tooltip>
            </div>
          );
        })}
        <div className="rp-row rp-total">
          <span>Total</span>
          <Tooltip
            content={
              <Breakdown
                rows={DISCIPLINES.map((d) => [cap(d), fmtNum(g.company.rpRate[d], 2)] as [string, string])}
                total={['RP per week, all disciplines', fmtNum(total, 2)]}
              />
            }
          >
            <span className="num rp-val">{fmtNum(total, 2)}</span>
          </Tooltip>
          <span />
        </div>
      </div>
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
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Average', m.avg.toFixed(1)],
                ['Lowest', m.min.toFixed(1)],
                ['Quits, last 13 weeks', String(m.quitsLast13w)],
              ]}
            />
          }
        >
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

function Alerts({ g }: { g: GameState }) {
  const notices = useGameStore((s) => s.notices);
  const replaced = useReplaced();
  const list = [
    ...dashboardAlerts(g, replaced),
    ...notices.filter((n) => g.tick - n.tick < ALERTS.m29.noticeWeeks).map((n) => ({ id: n.id, level: 'warn' as const, text: n.text })),
  ];
  return (
    <section className="panel" aria-label="Alerts">
      <h3 className="panel-title">Alerts</h3>
      {list.length === 0 ? (
        <p className="muted">All quiet.</p>
      ) : (
        <ul className="alert-list">
          {list.map((a) => (
            <li key={a.id} className={`alert alert-${a.level}`} role={a.level === 'bad' ? 'alert' : undefined}>
              {a.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LogPanel({ g }: { g: GameState }) {
  // D11: pay-policy raises are one line per quarter here (the log is only read from the last stretch).
  const recent = useMemo(() => collapsePayPolicy(g.log.slice(-120)).slice(-8).reverse(), [g.log]);
  return (
    <section className="panel" aria-label="Recent log">
      <h3 className="panel-title">Log</h3>
      <ul className="log-list">
        {recent.map((l, i) => (
          <li key={`${String(l.tick)}-${String(i)}`} className={`log-${l.kind}`}>
            <span className="muted num" data-plain="">w{l.tick}</span> {l.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Dashboard() {
  const g = useGame();
  return (
    <div className="dashboard">
      <AdvisorPanel />
      <GarageGoals g={g} />
      <div className="stat-row">
        <CashCard />
        <BurnCard />
        <RunwayCard g={g} />
        <ValuationCard />
        <StatCard
          label="Revenue / week"
          value={fmtMoney(g.company.revenueLastWeek)}
          n={g.company.revenueLastWeek}
          tooltip={<Breakdown rows={[['Last week revenue', fmtMoneyExact(g.company.revenueLastWeek)]]} />}
          sub={
            <Tooltip content={<Breakdown rows={[['Tech debt vs capacity', fmtPct(g.company.debtRatio, 1)], ['Not loans', 'borrowed money is on the Finance screen']]} total={['Effect', 'slows development, hurts quality and morale']} />}>
              <span className="muted">Tech debt {fmtPct(g.company.debtRatio)}</span>
            </Tooltip>
          }
        />
      </div>
      <Alerts g={g} />
      <div className="dash-grid">
        <RpTable g={g} />
        <TeamPanel g={g} />
        <VictoryPanel g={g} />
        <MilestoneCards g={g} />
        <LogPanel g={g} />
      </div>
      <VictoryGuide g={g} />
    </div>
  );
}
