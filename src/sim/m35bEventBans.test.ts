// M35b (rules rev 18): a weekly twist that bans venture rounds (meta.weekly.bans.rounds, "Bootstrapped") also bans
// the event choices that sell founder equity for cash; normal runs (meta.weekly = null) are unaffected.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { makeContext } from './context';
import { createGame } from './create';
import { NO_PARAMS, choiceStatus, eventEligible, statValue } from './events';
import { weeklyChallenge } from './meta/weekly';
import type { EventChoice, EventCondition, EventDef, EventEffect, GameState } from './types';

/** Every effect of a choice, chance branches included. */
function flatEffects(effects: readonly EventEffect[]): EventEffect[] {
  return effects.flatMap((e) => (e.kind === 'chance' ? [e, ...flatEffects(e.then), ...flatEffects(e.else)] : [e]));
}

/** A choice that sells founder equity for cash: an equity cut and a cash gain anywhere in it. */
function sellsEquityForCash(choice: EventChoice): boolean {
  const all = flatEffects(choice.effects);
  return all.some((e) => e.kind === 'equity' && e.delta < 0) && all.some((e) => e.kind === 'cash' && e.value > 0);
}

const gatesRounds = (conds: readonly EventCondition[]): boolean =>
  conds.some((c) => c.kind === 'stat' && c.stat === 'roundsBanned' && c.op === '<=' && c.value === 0);

function withBans(state: GameState, rounds: boolean, loans = false): GameState {
  return { ...state, meta: { ...state.meta, weekly: { weekIndex: 0, mutatorIds: ['bootstrapped'], sprint: null, bans: { rounds, loans, ipoBeforeEra: 0, sale: false, contracts: [] } } } };
}

const fundingChoices: { def: EventDef; choice: EventChoice; index: number }[] = gameData.events.flatMap((def) =>
  def.choices.flatMap((choice, index) => (sellsEquityForCash(choice) ? [{ def, choice, index }] : [])),
);

describe('M35b: weekly "no venture rounds" bans equity-for-cash event choices', () => {
  it('finds the funding choices (angel, bubble and defensive rounds)', () => {
    const ids = new Set(fundingChoices.map((f) => f.def.id));
    for (const id of ['angel_cold_call', 'dotcom_mania', 'dotcom_crash', 'ai_boom_mania', 'recession_hits']) expect(ids.has(id)).toBe(true);
  });

  it('every equity-for-cash choice is gated on roundsBanned, by the choice or by its event', () => {
    for (const { def, choice } of fundingChoices) {
      expect(gatesRounds(choice.requires) || gatesRounds(def.trigger.conditions), `${def.id}: ${choice.label}`).toBe(true);
    }
  });

  it('an event never loses its auto-resolve choice (choice 0) to the ban', () => {
    for (const { def, index } of fundingChoices) {
      if (index === 0) expect(gatesRounds(def.trigger.conditions), def.id).toBe(true);
    }
  });

  it('roundsBanned reads 1 only under the rounds ban', () => {
    const s = createGame({ seed: 7, difficulty: 'normal' });
    const ctx = makeContext(s);
    expect(s.meta.weekly).toBeNull();
    expect(statValue(s, 'roundsBanned', ctx, NO_PARAMS)).toBe(0);
    expect(statValue(withBans(s, false, true), 'roundsBanned', ctx, NO_PARAMS)).toBe(0);
    expect(statValue(withBans(s, true), 'roundsBanned', ctx, NO_PARAMS)).toBe(1);
  });

  it('banned: the choices are unavailable with the twist text and the angel never fires; normal runs: offered', () => {
    const s = createGame({ seed: 7, difficulty: 'normal' });
    const ctx = makeContext(s);
    const banned = withBans(s, true);
    for (const { def, choice } of fundingChoices) {
      if (gatesRounds(choice.requires)) {
        expect(choiceStatus(banned, choice, NO_PARAMS, ctx)).toEqual({ available: false, reason: 'Weekly twist: no venture rounds.' });
        expect(choiceStatus(s, choice, NO_PARAMS, ctx).available, `${def.id}: ${choice.label}`).toBe(true);
      }
    }
    const angel = gameData.events.find((e) => e.id === 'angel_cold_call');
    if (!angel) throw new Error('no angel_cold_call');
    expect(eventEligible(s, angel, ctx, null, 1978)).toBe(true);
    expect(eventEligible(banned, angel, ctx, null, 1978)).toBe(false);
  });

  it('a real sprint week with the Bootstrapped twist bans them too (weekly-m36 + M39 G sprint)', () => {
    let week = -1;
    for (let i = 0; i < 200 && week < 0; i++) if (weeklyChallenge(i).mutatorIds.includes('bootstrapped')) week = i;
    expect(week).toBeGreaterThanOrEqual(0);
    const s = createGame({ seed: weeklyChallenge(week).seed, difficulty: weeklyChallenge(week).difficulty, weekly: week });
    const ctx = makeContext(s);
    expect(s.meta.weekly?.sprint).not.toBeNull();
    expect(s.meta.weekly?.bans.rounds).toBe(true);
    expect(statValue(s, 'roundsBanned', ctx, NO_PARAMS)).toBe(1);
    for (const { choice } of fundingChoices) {
      if (gatesRounds(choice.requires)) expect(choiceStatus(s, choice, NO_PARAMS, ctx).available).toBe(false);
    }
  });

  it('no event effect hands out a loan (nothing to gate under bans.loans)', () => {
    const kinds = new Set(gameData.events.flatMap((d) => d.choices.flatMap((c) => flatEffects(c.effects).map((e) => e.kind))));
    for (const k of kinds) expect(k.toLowerCase()).not.toContain('loan');
  });
});
