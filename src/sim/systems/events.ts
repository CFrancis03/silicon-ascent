// Pipeline step 8 — events (docs/specs/events-eras.md §3). Timed modifiers expire, an ignored pending event
// gets its default choice, scheduled and reactive events move through the queue, then (with nothing pending)
// the first eligible anchored event may fire, then one random event with the combined weekly chance.
// At most two rng draws per tick when nothing fires (one anchored roll, one random roll). Conditions read a
// per-tick memo of stat values, so the whole catalogue costs a few hundred cheap comparisons per tick.
import * as calendarModule from '../calendar';
import * as eventsModule from '../events';
import type { StatMemo } from '../events';
import * as sprintModule from '../sprint';
import type { EventDef, EventInstance, GameState, System, TickContext } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { yearOfTick } = calendarModule;
const { runEndTick } = sprintModule;
const {
  NO_PARAMS,
  bindSubjects,
  dropEventInstance,
  eventById,
  eventChance,
  eventEligible,
  eventIndex,
  firePending,
  queueEvent,
  resolveEventInstance,
  subjectsAlive,
  withActiveMods,
} = eventsModule;

export const eventsSystem: System = (state, ctx) => {
  if (state.status !== 'running') return state;
  const B = ctx.balance.events;
  const tick = state.tick;
  let s = state;

  // 1. Timed modifiers: systems see one for exactly its `weeks` ticks, so it is dropped after its last tick's systems.
  const mods = s.events.activeMods;
  if (mods.length > 0 && mods.some((m) => m.untilTick <= tick + 1)) {
    s = withActiveMods(
      s,
      mods.filter((m) => m.untilTick > tick + 1),
      ctx.data,
    );
  }

  // 2. Pending: moot once its subject vanished; ignored until autoResolveTick → choice 0.
  const pending = s.events.pending;
  if (pending) {
    if (!subjectsAlive(s, pending.params)) s = dropEventInstance(s, pending.id, ctx);
    else if (tick >= pending.autoResolveTick) {
      const r = resolveEventInstance(s, pending.id, 0, ctx, 'system', true);
      s = r.error === null ? r.state : dropEventInstance(s, pending.id, ctx);
    }
    if (s.status !== 'running') return s;
  }

  // M28 B9: the last weeks are quiet. Nothing new joins the queue or becomes pending and no roll is drawn; a pending
  // event opened before the window resolves within autoResolveWeeks, so it is answered before the end. M39 G: the end
  // is the run's (a weekly sprint's deadline).
  const quiet = tick >= runEndTick(s, ctx.balance) - B.quietEndWeeks;

  // 3. Due scheduled events join the queue; expired or orphaned queue items are dropped.
  const ev0 = s.events;
  if (!quiet && ev0.scheduled.length > 0 && ev0.scheduled.some((x) => x.tick <= tick)) {
    const due = ev0.scheduled.filter((x) => x.tick <= tick);
    s = { ...s, events: { ...ev0, scheduled: ev0.scheduled.filter((x) => x.tick > tick) } };
    for (const x of due) s = queueEvent(s, x.eventId, x.params, ctx);
  }
  const q = s.events.queue;
  if (q.length > 0) {
    const keep = (x: EventInstance): boolean => (x.expiresTick === null || tick < x.expiresTick) && subjectsAlive(s, x.params);
    if (!q.every(keep)) s = { ...s, events: { ...s.events, queue: q.filter(keep) } };
  }

  if (quiet) return s;

  // 4. Nothing pending: the queue head becomes pending.
  if (s.events.pending === null && s.events.queue.length > 0) {
    const [head, ...rest] = s.events.queue as [EventInstance, ...EventInstance[]];
    const def = eventById(ctx.data, head.eventId);
    s = { ...s, events: { ...s.events, queue: rest } };
    if (def) return firePending(s, head, def, ctx, false);
  }
  if (s.events.pending !== null) return s;

  const index = eventIndex(ctx.data);
  const year = yearOfTick(tick, ctx.balance.time.epoch);
  const memo: StatMemo = new Map();

  // 5. Anchored: the first eligible one in data order fires on its chance or once its forceYear is reached.
  for (const def of index.anchored) {
    if (!eventEligible(s, def, ctx, memo, year)) continue;
    const forced = def.trigger.forceYear !== null && year >= def.trigger.forceYear;
    if (ctx.rng.chance(eventChance(s, def, ctx, memo)) || forced) return fire(s, def, ctx, false);
    break;
  }

  // 6. Random: one roll at min(maxWeeklyChance, Σ p_i), then one event weighted by p_i. The roll is drawn
  // first: pAny ≤ maxWeeklyChance, so a draw at or above it fires nothing whatever the set (and skips the scan).
  if (tick - s.events.lastRandomTick < B.minRandomGap) return s;
  const u = ctx.rng.next();
  if (u >= B.maxWeeklyChance) return s;
  const set: EventDef[] = [];
  const ps: number[] = [];
  let total = 0;
  for (const def of index.random) {
    if (!eventEligible(s, def, ctx, memo, year)) continue;
    const p = eventChance(s, def, ctx, memo);
    if (!(p > 0)) continue;
    set.push(def);
    ps.push(p);
    total += p;
  }
  if (set.length === 0 || u >= Math.min(B.maxWeeklyChance, total)) return s;
  const pick = ctx.rng.weighted(set, (_, i) => ps[i] ?? 0);
  return fire(s, pick, ctx, true);
};

/** Binds the subjects of a self-firing event and makes it pending. */
function fire(state: GameState, def: EventDef, ctx: TickContext, random: boolean): GameState {
  const params = def.subject.employee === null && def.subject.product === null && def.subject.rival === null ? NO_PARAMS : bindSubjects(state, def, ctx);
  const inst: EventInstance = { id: `ev-${state.nextId}`, eventId: def.id, params: { ...params }, queuedTick: state.tick, expiresTick: null };
  return firePending({ ...state, nextId: state.nextId + 1 }, inst, def, ctx, random);
}
