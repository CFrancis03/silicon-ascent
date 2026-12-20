// M39 F1 recruiting drive (docs/specs/m39-living-market.md §F1): money into people in eras 1–3. A drive costs
// economy.drive.cost[kind] × eraScale(E) (1978 $) and makes the candidate pool refresh at once and every
// drive.refreshWeeks for drive.weeks, each refresh adding drive[kind].extra candidates (stars: researchers, engineers
// and designers, skill + 15, ask × 1.3; bootcamp: any role, skill − 10, ask × 0.85, ramp + 4 weeks). The next drive can
// start drive.cooldownWeeks after one ends. The draws happen in the staff step (systems/staff.ts, ctx.rng); this module
// holds the action, the quote and the per-refresh options. Pure.
import { BALANCE } from '../data/balance';
import { fmtMoney } from './figures';
import { appendLog } from './log';
import { eraScale } from './scale';
import { DRIVE_KINDS } from './types';
import type { CandidateGenInput } from './economy';
import type { ActionOf, ActionResult, Balance, DeepReadonly, DriveKind, GameState, TickContext } from './types';

const KIND_LABEL: Readonly<Record<DriveKind, string>> = { stars: 'Star search', bootcamp: 'Bootcamp hiring' };

export function driveLabel(kind: DriveKind): string {
  return KIND_LABEL[kind];
}

/** What a drive of `kind` costs now: drive.cost[kind] × eraScale(world era). */
export function driveCost(state: Pick<GameState, 'world'>, kind: DriveKind, balance: DeepReadonly<Balance> = BALANCE): number {
  return balance.economy.drive.cost[kind] * eraScale(state.world.era, balance);
}

/** True while a drive runs at the state's tick. */
export function driveActive(state: Pick<GameState, 'company' | 'tick'>): boolean {
  const d = state.company.recruiting;
  return d !== null && state.tick < d.untilTick;
}

/** Why a drive of `kind` can't start now (null = it can). */
export function driveBlocked(state: GameState, kind: DriveKind, balance: DeepReadonly<Balance> = BALANCE): string | null {
  const D = balance.economy.drive;
  if (!(DRIVE_KINDS as readonly string[]).includes(kind)) return 'Unknown kind of recruiting drive.';
  if (!(D.weeks > 0)) return 'Recruiting drives are off.';
  if (driveActive(state)) return 'A recruiting drive is already running.';
  const co = state.company;
  if (state.tick < co.recruitCooldownUntil) {
    const w = co.recruitCooldownUntil - state.tick;
    return `The next drive can start in ${String(w)} week${w === 1 ? '' : 's'}.`;
  }
  if (co.cash < driveCost(state, kind, balance)) return `A drive costs ${fmtMoney(driveCost(state, kind, balance))}.`;
  return null;
}

/** startRecruitingDrive (§F1): pay, start the drive and refresh the pool in this week's staff step. */
export function startRecruitingDrive(state: GameState, action: ActionOf<'startRecruitingDrive'>, ctx: TickContext): ActionResult {
  const blocked = driveBlocked(state, action.kind, ctx.balance);
  if (blocked !== null) return { state, error: blocked };
  const D = ctx.balance.economy.drive;
  const cost = driveCost(state, action.kind, ctx.balance);
  const untilTick = state.tick + D.weeks;
  const co = state.company;
  const s: GameState = {
    ...state,
    company: {
      ...co,
      cash: co.cash - cost,
      recruiting: { kind: action.kind, untilTick },
      recruitCooldownUntil: untilTick + D.cooldownWeeks,
      nextCandidateRefreshTick: state.tick,
    },
  };
  return {
    state: appendLog(s, 'info', `${driveLabel(action.kind)} started for ${fmtMoney(cost)}: extra candidates every ${String(D.refreshWeeks)} weeks for ${String(D.weeks)} weeks.`),
    error: null,
  };
}

/** The generateCandidates options of a refresh during a `kind` drive. */
export function driveGenOptions(kind: DriveKind, balance: DeepReadonly<Balance>): NonNullable<CandidateGenInput['drive']> {
  const k = balance.economy.drive[kind];
  return { roles: k.roles, skillAdd: k.skillAdd, askMult: k.askMult, rampAdd: k.rampAdd };
}
