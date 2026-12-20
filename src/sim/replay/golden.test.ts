// Golden replays (docs/specs/leaderboard.md §10): every balance bot's game, replayed from its log alone, must end
// in exactly the same state and score. Plus the log size budget, measured on the busiest bot over a full run.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BOTS, botById } from '../../../tools/balance/bots/registry';
import { deriveSeed } from '../../../tools/balance/seeds';
import { BALANCE } from '../../data/balance';
import { gameData } from '../../data';
import { applyAction } from '../actions';
import { makeContext } from '../context';
import { createGame } from '../create';
import { createRng, seedRngState } from '../rng';
import { serialize } from '../save';
import { step } from '../tick';
import type { Difficulty, GameState } from '../types';
import { fnv1a64hex, rulesHash } from './rules';
import { claimMatches, outcomeKey, replayRun, scoreClaimOf } from './replayRun';

const BASE_SEED = 1;
const SEEDS_PER_BOT = 2;
/** Short runs keep the suite fast; bots that lose early finish within it (and are scored). */
const SHORT_TICKS = 156;
const DIFFICULTY_UNDER_TEST: Difficulty = 'hard';
const FULL_TIMEOUT_MS = 180_000;

/** Plays one bot game the way the balance harness does (bot.act → applyAction each → step). */
function playBot(botId: string, runIndex: number, maxTicks: number): GameState {
  const def = botById(botId);
  if (!def) throw new Error(`unknown bot ${botId}`);
  const bot = def.create();
  let state = createGame({ seed: deriveSeed(BASE_SEED, botId, runIndex, 'game'), difficulty: DIFFICULTY_UNDER_TEST });
  const ctx = makeContext(state);
  const botRng = createRng(seedRngState(deriveSeed(BASE_SEED, botId, runIndex, 'bot')));
  const limit = state.tick + maxTicks;
  while (state.status === 'running' && state.tick < limit) {
    for (const action of bot.act(state, ctx, botRng)) {
      const r = applyAction(state, action, ctx);
      if (r.error === null) state = r.state;
      if (state.status !== 'running') break;
    }
    state = step(state, [], ctx);
  }
  return state;
}

function fingerprint(s: GameState): string {
  return fnv1a64hex(serialize({ ...s, meta: { ...s.meta, runId: null, profileId: null } }));
}

interface Summary {
  tick: number;
  status: string;
  outcome: string | null;
  score: number | null;
  cash: number;
}

function summary(s: GameState): Summary {
  return { tick: s.tick, status: s.status, outcome: s.outcome ? outcomeKey(s.outcome) : null, score: s.victory.score?.total ?? null, cash: s.company.cash };
}

/** Replays `played` from its log and checks it reproduces the game exactly. */
function expectReplays(played: GameState): GameState {
  const log = played.replay;
  if (log === null) throw new Error('bot game has no replay log');
  const r = replayRun(log.opts, log, gameData, played.status === 'running' ? { endTick: played.tick } : {});
  if (!r.ok) throw new Error(`replay failed: ${r.error.code} ${r.error.message}`);
  expect(fingerprint(r.state)).toBe(fingerprint(played));
  expect(summary(r.state)).toEqual(summary(played));
  const claim = scoreClaimOf(played);
  if (claim) expect(claimMatches(r.state, claim)).toBe(true);
  return r.state;
}

// Golden summaries per rules hash (leaderboard.md §5): if a run's result changes while the rules hash does not,
// sim code changed behaviour without a new season, so SIM_RULES_REV must be bumped. When the hash changes, the
// file is rewritten with the new season's results (commit it).
const GOLDEN_PATH = new URL('./golden.json', import.meta.url);
interface Golden {
  rulesHash: string;
  runs: Record<string, Summary>;
}
const golden: Golden | null = existsSync(GOLDEN_PATH) ? (JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden) : null;
const current: Golden = { rulesHash: rulesHash(), runs: {} };

describe('golden replays of every balance bot', () => {
  for (const def of BOTS) {
    it(`${def.id}: ${SEEDS_PER_BOT} seeds × ≤${SHORT_TICKS} ticks replay to the same state and score`, () => {
      for (let run = 0; run < SEEDS_PER_BOT; run++) {
        const played = playBot(def.id, run, SHORT_TICKS);
        expect(played.replay?.count ?? 0).toBeGreaterThan(0);
        expectReplays(played);
        current.runs[`${def.id}#${run}@${SHORT_TICKS}`] = summary(played);
      }
    });
  }

  it('determinism: the same bot, seed and actions give an identical state and log twice', () => {
    const a = playBot('saas', 0, SHORT_TICKS);
    const b = playBot('saas', 0, SHORT_TICKS);
    expect(fingerprint(b)).toBe(fingerprint(a));
    expect(b.replay).toEqual(a.replay);
  });

  it(
    'full-length runs (the busiest measured bot run and a baseline) replay to the same score; the busiest log fits the size budget',
    () => {
      // Busiest measured run on rules rev 29 (M39 D: platform #8, 49.2k accepted actions in the 100-run Hard seed-1
      // strategy sample; hardware #82 50.4k; platform #3 fell to 25.8k when it won Legacy at tick 2729). Was platform #3 on
      // rules rev 21 (M39 E/F: platform #3, 46.9k actions, 163 kB JSON, among hardware and
      // platform runs 0-14; hardware #14 44.4k, hardware #5 41.7k; platform #8 fell to ~25k). Was platform #8 after the
      // M30 balance round 1 knobs (44.4k actions among hardware and platform
      // runs 0-29 of the 200-run Hard seed-1 report; hardware #17 44.2k, platform #3 43.9k). Was platform #3 on the merged
      // M30 A+B tree (45.9k actions among hardware and platform runs 0-29). Was hardware #14 on part A alone (45.6k actions, 155 kB JSON, among hardware and platform
      // runs 0-19 on the M30-A rules; platform #8 fell to 20k there when the D8 stake prices moved the RNG). Was
      // platform #8 (48.7k actions in the 100-run Hard seed-1 strategy-bot sample) on the M28-D round 2 device compute
      // rule (hardware #87 fell to ~28k there). Was hardware #87 (51k) on
      // the M28-A held fixes, platform #20 (~51k, 185 kB JSON, 36 kB gzipped) on the M27 street rules, platform #2
      // before, moonshot #4 until the M25 garage events, and platform #3 on the M14 tree. The first entry is the
      // busiest run; the size and count assertions are unchanged.
      const BUSIEST = 'platform';
      for (const [botId, run] of [
        [BUSIEST, 8],
        ['naive', 0],
      ] as const) {
        const played = playBot(botId, run, Number.POSITIVE_INFINITY);
        expect(played.status).not.toBe('running');
        expect(played.victory.score).not.toBeNull();
        expectReplays(played);
        current.runs[`${botId}#${run}@full`] = summary(played);
        if (botId === BUSIEST) {
          const json = JSON.stringify(played.replay);
          const gz = gzipSync(json).length;
          console.info(`replay log, ${botId} #${run} full run: ${played.replay?.count} actions, ${json.length} B JSON, ${gz} B gzipped`);
          expect(played.replay?.count ?? 0).toBeGreaterThan(30_000);
          expect(json.length).toBeLessThan(BALANCE.replay.maxLogBytes);
          expect(gz).toBeLessThan(BALANCE.replay.maxLogGzipBytes);
        }
      }
    },
    FULL_TIMEOUT_MS,
  );

  it('results match the golden file for this rules hash (else: bump SIM_RULES_REV)', () => {
    if (golden === null || golden.rulesHash !== current.rulesHash) {
      writeFileSync(GOLDEN_PATH, `${JSON.stringify(current, null, 2)}\n`);
      console.warn(`replay golden.json rewritten for rules hash ${current.rulesHash}`);
      return;
    }
    for (const [key, s] of Object.entries(current.runs)) {
      expect(s, `${key}: sim behaviour changed without a rules change: bump SIM_RULES_REV in src/data/balance.ts`).toEqual(golden.runs[key]);
    }
  });
});
