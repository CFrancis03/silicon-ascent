// eventHistory selector: history entries keep the instance params and render title/choice placeholders.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { applyAction, createGame, deserialize, eventHistory, makeContext, serialize, step } from './index';
import { dropEventInstance, queueEvent } from './events';
import { formatMoney } from './format';
import type { Balance, EventChoice, EventDef, GameData, GameState, TickContext } from './types';

const RICH: Balance = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e10 } };

const choice = (label: string): EventChoice => ({ label, tooltip: label, requires: [], effects: [] });

const TEMPLATED: EventDef = {
  id: 'tpl',
  title: 'Trouble with {rival}',
  text: '{rival} wants {amount}.',
  category: 'ops',
  tone: 'bad',
  major: false,
  priority: 0,
  subject: { employee: null, product: null, rival: null },
  reactiveParams: [],
  choices: [choice('Ignore {rival}'), choice('Pay {rival} {amount}')],
  trigger: { mode: 'reactive', conditions: [], chance: 0, scale: null, chanceMods: [], forceYear: null, cooldownWeeks: 0, once: false },
};

const DATA: GameData = { ...gameData, events: [TEMPLATED] };

function setup(): { s: GameState; ctx: TickContext; rivalId: string; rivalName: string } {
  const s = createGame({ seed: 7, difficulty: 'normal' }, DATA, RICH);
  const rival = s.rivals[0];
  if (!rival) throw new Error('test needs a rival');
  return { s, ctx: makeContext(s, DATA, RICH), rivalId: rival.id, rivalName: rival.name };
}

/** Queues the templated event and steps until it is pending. */
function withPending(s0: GameState, ctx: TickContext, rivalId: string): GameState {
  let s = queueEvent(s0, 'tpl', { rivalId, amount: 50_000 }, ctx);
  for (let i = 0; i < 3 && !s.events.pending; i++) s = step(s, [], ctx);
  if (!s.events.pending) throw new Error('event did not become pending');
  return s;
}

describe('eventHistory selector', () => {
  it('stores a copy of the params on resolve and renders title and choice label', () => {
    const { s, ctx, rivalId, rivalName } = setup();
    const pending = withPending(s, ctx, rivalId);
    const r = applyAction(pending, { type: 'resolveEvent', choiceIndex: 1 }, ctx);
    expect(r.error).toBeNull();
    const entry = r.state.events.history.at(-1);
    expect(entry?.params).toEqual(pending.events.pending?.params);
    expect(entry?.params).not.toBe(pending.events.pending?.params);
    const [view] = eventHistory(r.state, ctx);
    expect(view).toMatchObject({ eventId: 'tpl', title: `Trouble with ${rivalName}`, choiceIndex: 1, auto: false, tone: 'bad' });
    expect(view?.choiceLabel).toBe(`Pay ${rivalName} ${formatMoney(50_000)}`);
  });

  it('renders auto-resolved entries with choice 0 and flags them', () => {
    const { s, ctx, rivalId, rivalName } = setup();
    let cur = withPending(s, ctx, rivalId);
    for (let i = 0; i <= BALANCE.events.autoResolveWeeks && cur.events.pending; i++) cur = step(cur, [], ctx);
    const [view] = eventHistory(cur, ctx);
    expect(view).toMatchObject({ choiceIndex: 0, auto: true, choiceLabel: `Ignore ${rivalName}` });
  });

  it('dropped entries keep params and have a null label', () => {
    const { s, ctx, rivalId, rivalName } = setup();
    const pending = withPending(s, ctx, rivalId);
    const dropped = dropEventInstance(pending, pending.events.pending?.id as string, ctx);
    expect(dropped.events.history.at(-1)?.params?.rivalId).toBe(rivalId);
    expect(eventHistory(dropped, ctx)[0]).toMatchObject({ title: `Trouble with ${rivalName}`, choiceLabel: null, choiceIndex: -1 });
  });

  it('returns newest first; unknown events fall back to the id and "Choice N"', () => {
    const { s, ctx } = setup();
    const params = { rivalId: null, employeeId: null, productId: null, amount: null };
    const state: GameState = {
      ...s,
      events: {
        ...s.events,
        history: [
          { tick: 1, eventId: 'gone', choiceIndex: 2, auto: false, params },
          { tick: 2, eventId: 'tpl', choiceIndex: 0, auto: false, params },
        ],
      },
    };
    const views = eventHistory(state, ctx);
    expect(views.map((v) => v.tick)).toEqual([2, 1]);
    expect(views[0]).toMatchObject({ title: 'Trouble with A rival', choiceLabel: 'Ignore A rival' });
    expect(views[1]).toMatchObject({ title: 'gone', tone: null, choiceLabel: 'Choice 3' });
  });

  it('old saves: entries without params load with params null and render the raw label', () => {
    const { s, ctx } = setup();
    const raw = JSON.parse(serialize(s)) as { events: { history: unknown[] } };
    raw.events.history = [{ tick: 3, eventId: 'tpl', choiceIndex: 1, auto: true }];
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.events.history[0]?.params).toBeNull();
    expect(eventHistory(loaded, ctx)[0]).toMatchObject({ title: 'Trouble with {rival}', choiceLabel: 'Pay {rival} {amount}', auto: true });
  });

  it('history stays bounded to historySize with params attached', () => {
    const { s, rivalId } = setup();
    const H = 5;
    const ctx = makeContext(s, DATA, { ...RICH, events: { ...RICH.events, historySize: H } });
    let cur = s;
    for (let i = 0; i < H + 3; i++) {
      cur = withPending(cur, ctx, rivalId);
      cur = applyAction(cur, { type: 'resolveEvent', choiceIndex: 0 }, ctx).state;
    }
    expect(cur.events.history).toHaveLength(H);
    expect(eventHistory(cur, ctx)).toHaveLength(H);
    expect(cur.events.history.every((h) => h.params?.rivalId === rivalId)).toBe(true);
  });
});
