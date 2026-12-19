// People module (docs/specs/bots.md §2.1 steps 7–8, §2.2): builder hiring by the phase mix with runway
// discipline, office moves, quarterly salary review, crunch, debt paydown, and critical-tier layoffs.
import { hireQuote, marketSalaryFor, officeInfo, payRatio } from '../../../src/sim';
import type { Candidate, Employee, GameState, Role, TickContext } from '../../../src/sim';
import { askingSalary, canAfford } from './common';
import { financeOf } from './m5';
import { DEBT_PAYDOWN, FRAMEWORK, HIRES_PER_WEEK } from './policy';
import type { BuilderMix } from './policy';
import { queueNeeds, researchFocus } from './research';
import { hasDoctrine, money, runway, tierOf } from './runtime';
import type { Runtime } from './runtime';

const BUILDERS: readonly (keyof BuilderMix)[] = ['engineer', 'researcher', 'designer', 'manager'];
export const FULFILLMENT: readonly Role[] = ['ops', 'sales', 'support', 'marketing'];

/** Output per $ of a candidate: (skill/50)^skillExp / ask (§2.1); ties → higher skill. */
export function candidateValue(c: Candidate, ctx: TickContext): number {
  const B = ctx.balance.economy;
  return (c.skill / B.skillRef) ** B.skillExp / Math.max(1, askingSalary(c));
}

/** Weekly cost a hire adds: salary + per-head other opex. */
export function hireWeekly(rt: Runtime, salary: number): number {
  return salary + rt.turn.ctx.balance.economy.otherOpexPerHead;
}

export function headcountCap(rt: Runtime): number {
  const o = officeInfo(rt.turn.state, rt.turn.ctx.balance);
  return Math.min(o.cap, rt.cfg.maxStaff ?? Number.POSITIVE_INFINITY);
}

export function hasRoom(rt: Runtime): boolean {
  return rt.turn.state.company.staff.length < headcountCap(rt);
}

/**
 * Hires `cand` at the quoted ask if `canAfford` (with `minRunway`); researchers get the neediest discipline.
 * `gain` > 0 marks a self-funding hire (fulfillment capacity that adds that much weekly contribution): it is judged
 * on cash flow net of the gain and needs only `selfFundingBuffer` weeks of burn in the bank.
 */
export function tryHire(rt: Runtime, cand: Candidate, minRunway = rt.P.minRunway, gain = 0): boolean {
  if (!hasRoom(rt)) return false;
  const s = rt.turn.state;
  const salary = askingSalary(cand);
  const fee = hireQuote(s, cand, salary, rt.turn.ctx.balance).fee;
  const weekly = hireWeekly(rt, salary);
  const affordable =
    gain > 0
      ? canAfford(money(rt), weekly - gain, fee, FRAMEWORK.cutRunway, FRAMEWORK.selfFundingBuffer)
      : canAfford(money(rt), weekly, fee, minRunway, rt.P.bufferWeeks);
  if (!affordable) return false;
  const assignment =
    cand.role === 'researcher'
      ? { kind: 'research' as const, discipline: researchFocus(rt, 'researcher') }
      : cand.role === 'engineer'
        ? { kind: 'research' as const, discipline: researchFocus(rt, 'engineer') }
        : cand.role === 'designer'
          ? { kind: 'research' as const, discipline: 'design' as const }
          : undefined;
  const ok = rt.turn.push({ type: 'hire', candidateId: cand.id, salary, ...(assignment ? { assignment } : {}) }, weekly);
  if (ok) rt.turn.hires += 1;
  return ok;
}

function builderCounts(state: GameState): Record<keyof BuilderMix, number> {
  const out = { engineer: 0, researcher: 0, designer: 0, manager: 0 };
  for (const e of state.company.staff) if (!e.isFounder && e.role in out) out[e.role as keyof BuilderMix] += 1;
  return out;
}

/** Builder roles ordered by shortfall against the phase mix (most under-staffed first; zero-weight roles excluded). */
function builderNeeds(rt: Runtime): (keyof BuilderMix)[] {
  const mix = rt.P.mix[Math.min(3, rt.mem.phase)] as BuilderMix;
  const counts = builderCounts(rt.turn.state);
  const total = BUILDERS.reduce((a, r) => a + counts[r], 0);
  const wsum = BUILDERS.reduce((a, r) => a + mix[r], 0);
  if (wsum <= 0) return [];
  const out = BUILDERS.filter((r) => mix[r] > 0)
    .map((r) => ({ r, gap: ((total + 1) * mix[r]) / wsum - counts[r] }))
    .filter((x) => x.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .map((x) => x.r);
  // Research-gated garage: nothing to build yet but a queue to clear → engineer slots go to researchers (twice the
  // RP per head; engineers research at `engineerResearchEff`).
  const s = rt.turn.state;
  if (rt.mem.phase === 0 && s.research.queue.length > 0 && !s.products.some((p) => p.stage === 'development')) {
    const i = out.indexOf('engineer');
    if (i >= 0 && !out.includes('researcher')) out[i] = 'researcher';
  }
  // Launch quality scales with designer coverage (quality floor 0.6 without any): a bot that targets q ≥ 60 gets
  // its first designer as soon as it has an engineer, whatever the phase mix says.
  if (counts.designer === 0 && total >= 1 && (rt.P.quality[Math.min(3, rt.mem.phase)] ?? 0) >= FRAMEWORK.designerMinQuality) {
    return ['designer', ...out.filter((r) => r !== 'designer')];
  }
  return out;
}

/** §2.1 step 7: builder hires (at most 1/1/2/4/4 per week by phase), no builder hires below grow tier. */
function hireBuilders(rt: Runtime): void {
  if (capacityBound(rt)) return;
  // Builders need work: research in the queue or a product in development.
  const s0 = rt.turn.state;
  const developing = s0.products.some((p) => p.stage === 'development');
  if (s0.research.queue.length === 0 && !developing) return;
  // Without a product in development, more builders only speed up research: hire for it only while the queue
  // holds more than `researchBacklogWeeks` of current RP (M6: bots kept hiring onto a near-empty queue and sat
  // ten idle engineers on a $3k/week revenue).
  if (!developing) {
    const needs = queueNeeds(s0, rt.turn.ctx);
    const need = Object.values(needs).reduce((a, b) => a + b, 0);
    const rate = Object.values(s0.company.rpRate).reduce((a, b) => a + b, 0);
    if (need < FRAMEWORK.researchBacklogWeeks * Math.max(1e-6, rate)) return;
  }
  const limit = HIRES_PER_WEEK[rt.mem.phase];
  for (let i = 0; i < limit; i++) {
    if (!hasRoom(rt) || tierOf(rt) !== 'grow') return;
    const s = rt.turn.state;
    // Garage phase without outside money: hires are paid from revenue, so they must leave `targetRunway` weeks
    // (the funded rule of `minRunway` let a $25k garage hire three researchers off a $400/week product and die).
    // Same before traction (phase ≤ 1, operating at a loss): a seed round spent on builders whose output the era-1
    // market can't absorb bankrupted every software bot by 1982 (M6 tuning log).
    const unfunded = (rt.mem.phase === 0 && financeOf(s).rounds === 0) || (rt.mem.phase <= 1 && money(rt).net < 0);
    const minRw = unfunded
      ? rt.mem.firstHireDone
        ? rt.P.targetRunway
        : Math.max(FRAMEWORK.firstHireMinRunway, rt.P.minRunway)
      : !rt.mem.firstHireDone && rt.mem.phase === 0
        ? FRAMEWORK.firstHireMinRunway
        : rt.P.minRunway;
    let hired = false;
    for (const role of builderNeeds(rt)) {
      const cands = s.company.candidates
        .filter((c) => c.role === role)
        .sort((a, b) => candidateValue(b, rt.turn.ctx) - candidateValue(a, rt.turn.ctx) || b.skill - a.skill || (a.id < b.id ? -1 : 1));
      for (const c of cands) {
        if (tryHire(rt, c, minRw)) {
          hired = true;
          rt.mem.firstHireDone = true;
          break;
        }
      }
      if (hired) break;
    }
    if (!hired) return;
  }
}

/**
 * A channel has been over capacity recently: revenue is capped by fulfillment, so the cash goes to Ops/Sales/Support
 * first (builders and office moves wait, for at most `capacityFirstWeeks`).
 */
export function capacityBound(rt: Runtime): boolean {
  const o = rt.mem.chOver;
  return [o.ops, o.sales, o.support].some((w) => w >= 1 && w <= FRAMEWORK.capacityFirstWeeks);
}

/** Office: move up when headcount ≥ 0.9 × cap and `canAfford(Δrent, moveCost)`; down only at critical. */
function office(rt: Runtime): void {
  const s = rt.turn.state;
  const o = officeInfo(s, rt.turn.ctx.balance);
  if (o.moveWeeksLeft > 0) return;
  const tier = tierOf(rt);
  if (tier === 'critical') {
    if (o.down && o.down.blockedReason === null && o.down.rent < o.rent && s.company.staff.length <= o.down.cap) {
      rt.turn.push({ type: 'moveOffice', tier: o.down.tier }, o.down.rent - o.rent);
    }
    return;
  }
  if (rt.cfg.maxStaff !== null && o.cap >= rt.cfg.maxStaff) return;
  if (tier !== 'grow' || o.up === null || o.up.blockedReason !== null) return;
  if (s.company.staff.length < FRAMEWORK.officeFullFrac * o.cap) return;
  // Moving only makes sense if there is room to fill: wait while capacity binds unless the office is full.
  if (capacityBound(rt) && s.company.staff.length < o.cap) return;
  const dRent = o.up.rent - o.rent;
  // "The plan wants ≥ 2 hires in the next 13 weeks": affordable runway for the move plus two average hires.
  const avg = s.company.staff.length > 1 ? s.company.burn.salaries / (s.company.staff.length - 1) : 300;
  if (!canAfford(money(rt), dRent + 2 * hireWeekly(rt, avg), o.up.moveCost, rt.P.minRunway, rt.P.bufferWeeks)) return;
  rt.turn.push({ type: 'moveOffice', tier: o.up.tier }, dRent);
}

/** Quarterly salary review (§2.1): raise under-paid strong or unhappy staff to 1.05 × market; stars ≥ 1.1 × market. */
function salaryReview(rt: Runtime): void {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  if (tierOf(rt) !== 'grow') return;
  const cooldown = ctx.balance.economy.salaryChangeCooldown;
  for (const e of s.company.staff) {
    if (e.isFounder) continue;
    if (e.lastSalaryChangeTick !== null && s.tick - e.lastSalaryChangeTick < cooldown) continue;
    const ratio = payRatio(s, e, ctx.balance, ctx.diff);
    const mkt = marketSalaryFor(s, e, ctx.balance, ctx.diff);
    let target = 0;
    if (e.skill >= FRAMEWORK.starSkill && ratio < FRAMEWORK.starPayRatio) target = FRAMEWORK.starPayRatio * mkt;
    else if (ratio < FRAMEWORK.raiseBelowRatio && (e.skill >= FRAMEWORK.raiseSkill || e.morale < FRAMEWORK.raiseMorale)) target = FRAMEWORK.raiseTo * mkt;
    if (target <= e.salary) continue;
    if (!canAfford(money(rt), target - e.salary, 0, rt.P.minRunway, rt.P.bufferWeeks)) continue;
    rt.turn.push({ type: 'setSalary', employeeId: e.id, salary: Math.ceil(target) }, target - e.salary);
  }
}

/** §2.1 debt paydown by debt ratio (Move Fast: thresholds +0.1); 0 in cut/critical. */
function debtPaydown(rt: Runtime): void {
  const s = rt.turn.state;
  const tier = tierOf(rt);
  const shift = hasDoctrine(rt, 'ds_move_fast') ? 0.1 : 0;
  let frac = 0;
  if (tier === 'grow' || tier === 'hold') {
    for (const [bound, f] of DEBT_PAYDOWN) {
      if (s.company.debtRatio < bound + shift) {
        frac = f;
        break;
      }
    }
  }
  frac = Math.min(frac, rt.turn.ctx.balance.economy.maxPaydownFrac);
  if (Math.abs(frac - s.company.debtPaydownFrac) > 1e-9) rt.turn.push({ type: 'setDebtPaydown', frac });
}

/** Crunch (§3.0): around a launch due within 4 weeks (Hustle 6), or a research target due within 8 (SaaS). */
function crunch(rt: Runtime): void {
  const s = rt.turn.state;
  const anyOn = s.company.staff.some((e) => e.crunch);
  if (s.tick < rt.mem.crunchUntil) return;
  if (anyOn) {
    rt.turn.push({ type: 'setCrunch', employeeIds: null, on: false });
    rt.mem.crunchCooldownUntil = s.tick + FRAMEWORK.crunchCooldown;
    return;
  }
  if (s.tick < rt.mem.crunchCooldownUntil || tierOf(rt) === 'critical') return;
  const weeks = hasDoctrine(rt, 'nw_hustle') ? FRAMEWORK.crunchHustleWeeks : FRAMEWORK.crunchLaunchWeeks;
  let who: Employee[] = [];
  if (rt.P.crunch === 'launch') {
    const due = s.products.filter((p) => p.stage === 'development' && p.devRequired > 0 && p.devProgress / p.devRequired > 0.8);
    const ids = new Set(due.map((p) => p.id));
    who = s.company.staff.filter((e) => e.assignment.kind === 'product' && ids.has(e.assignment.productId));
  } else if (rt.P.crunch === 'moonshot') {
    const id = rt.mem.moonshotTarget;
    if (id !== null && s.research.active.includes(id)) who = s.company.staff.filter((e) => e.role === 'researcher');
  }
  who = who.filter((e) => !e.isFounder && e.burnout < FRAMEWORK.crunchMaxBurnout && e.leaveWeeksLeft === 0);
  if (who.length === 0) return;
  if (rt.turn.push({ type: 'setCrunch', employeeIds: who.map((e) => e.id), on: true })) rt.mem.crunchUntil = s.tick + weeks;
}

/** Critical tier (§2.2): fire the lowest output-per-$ non-fulfillment staff until runway ≥ 8 (M31 cutLayoffs: other pace and target). */
export function criticalLayoffs(rt: Runtime, perWeek: number = FRAMEWORK.criticalLayoffsPerWeek, targetRunway: number = FRAMEWORK.criticalTargetRunway): void {
  const ctx = rt.turn.ctx;
  const B = ctx.balance.economy;
  // Severance is paid at once, so a layoff shortens runway for `severanceWeeks` before it lengthens it: lay off
  // at most a few people a week, only while cash flow is negative and the severance leaves cash above zero.
  for (let k = 0; k < perWeek; k++) {
    const s = rt.turn.state;
    const m = money(rt);
    if (m.net >= 0 || runway(rt) >= targetRunway) return;
    const victims = s.company.staff
      .filter((e) => !e.isFounder && !FULFILLMENT.includes(e.role))
      .sort((a, b) => (a.skill / B.skillRef) ** B.skillExp / Math.max(1, a.salary) - (b.skill / B.skillRef) ** B.skillExp / Math.max(1, b.salary) || (a.id < b.id ? -1 : 1));
    const v = victims[0];
    if (!v || m.cash - B.severanceWeeks * v.salary <= 0) return;
    if (!rt.turn.push({ type: 'fire', employeeId: v.id }, -(v.salary + B.otherOpexPerHead))) return;
  }
}

/**
 * M31 (Hard SaaS early bankruptcy): at the cut tier (runway under cutRunway) with no term sheet open, trim payroll early,
 * the policy row's `cutLayoffsPerWeek` a week (SaaS only) until the runway is back to cutRunway, while the severance is
 * still affordable. Waiting for the critical tier left too little cash to pay severance and the debt service together.
 */
export function cutLayoffs(rt: Runtime): void {
  if (rt.P.cutLayoffsPerWeek <= 0 || tierOf(rt) !== 'cut' || financeOf(rt.turn.state).termSheet !== null) return;
  criticalLayoffs(rt, rt.P.cutLayoffsPerWeek, FRAMEWORK.cutRunway);
}

/**
 * "No builder sits idle": at hold/cut with nothing to build (no development) and nothing to research, lay off one
 * idle builder a week (engineers/researchers not on a product), lowest output per $ first, keeping `maintEng`
 * engineers per live product.
 */
function idleLayoffs(rt: Runtime): void {
  const tier = tierOf(rt);
  if (tier !== 'hold' && tier !== 'cut') return;
  const s = rt.turn.state;
  if (s.research.queue.length > 0 || s.products.some((p) => p.stage === 'development')) return;
  const B = rt.turn.ctx.balance.economy;
  const live = s.products.filter((p) => p.stage !== 'retired').length;
  const idle = s.company.staff
    .filter((e) => !e.isFounder && (e.role === 'engineer' || e.role === 'researcher') && e.assignment.kind !== 'product')
    .sort((a, b) => (a.skill / B.skillRef) ** B.skillExp / Math.max(1, a.salary) - (b.skill / B.skillRef) ** B.skillExp / Math.max(1, b.salary) || (a.id < b.id ? -1 : 1));
  const engineers = s.company.staff.filter((e) => e.role === 'engineer').length;
  const v = idle.find((e) => e.role === 'researcher' || engineers > rt.P.maintEng * live);
  if (!v || money(rt).cash - B.severanceWeeks * v.salary <= 0) return;
  rt.turn.push({ type: 'fire', employeeId: v.id }, -(v.salary + B.otherOpexPerHead));
}

/** Step 7 (weekly) and the quarterly salary review. */
export function peopleModule(rt: Runtime, quarterClose: boolean): void {
  debtPaydown(rt);
  crunch(rt);
  idleLayoffs(rt);
  office(rt);
  hireBuilders(rt);
  if (quarterClose) salaryReview(rt);
}
