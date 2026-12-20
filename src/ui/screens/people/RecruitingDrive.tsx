// M39 F1 recruiting drive (m39-living-market.md §F1): one compact strip in the candidates header (no extra row, so the
// staff table stays above the fold; few words: the details sit in each button's title; Simple drops the label and the
// costs, which stay in the title). Shows the running drive or its cooldown and offers the two kinds with their cost. Reads sim
// selectors and dispatches `startRecruitingDrive` only.
import { BALANCE } from '../../../data/balance';
import { DRIVE_KINDS, driveActive, driveBlocked, driveCost, driveLabel } from '../../../sim';
import type { DriveKind, GameState } from '../../../sim';
import { fmtMoney } from '../../format';
import { useGameStore } from '../../store';

const D = BALANCE.economy.drive;

function kindText(kind: DriveKind): string {
  const k = D[kind];
  const skill = `${k.skillAdd >= 0 ? '+' : '−'}${String(Math.abs(k.skillAdd))} skill`;
  const roles = k.roles ? k.roles.map((r) => `${r}s`).join(', ') : 'any role';
  const ramp = k.rampAdd > 0 ? `, ${String(k.rampAdd)} weeks longer ramp` : '';
  return `For ${String(D.weeks)} weeks the pool refreshes every ${String(D.refreshWeeks)} weeks with ${String(k.extra)} extra candidates (${roles}, ${skill}, asks ×${String(k.askMult)}${ramp}). Hire fees and salaries are extra.`;
}

export function RecruitingDrive({ game }: { game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const co = game.company;
  const running = driveActive(game) ? co.recruiting : null;
  const coolLeft = Math.max(0, co.recruitCooldownUntil - game.tick);
  const status = running ? `${driveLabel(running.kind)}: ${String(running.untilTick - game.tick)} weeks left` : coolLeft > 0 ? `Next in ${String(coolLeft)} weeks` : null;
  return (
    <div className="policy-strip drive-strip" role="group" aria-label="Recruiting drive" data-tour="recruiting-drive" data-testid="recruiting-drive">
      <span className="muted detail-only">Recruiting drive:</span>
      {status && (
        <span className="hint" data-testid="drive-status">
          {status}
        </span>
      )}
      {DRIVE_KINDS.map((kind) => {
        const blocked = driveBlocked(game, kind);
        return (
          <button key={kind} type="button" disabled={blocked !== null} title={blocked ?? `${fmtMoney(driveCost(game, kind))}. ${kindText(kind)}`} onClick={() => dispatch({ type: 'startRecruitingDrive', kind })}>
            {driveLabel(kind)}
            <span className="detail-only"> {fmtMoney(driveCost(game, kind))}</span>
          </button>
        );
      })}
    </div>
  );
}
