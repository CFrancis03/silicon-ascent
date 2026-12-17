import { describe, expect, it } from 'vitest';
import { PROBE_PARENT_MARGIN, allPass, evaluateRequirements, probeVerdict } from './requirements';
import type { BotResultSet, RequirementId, RequirementInput, RequirementResult } from './requirements';

const DOCTRINES = ['d_a1', 'd_a2', 'd_b1', 'd_b2', 'd_b3'];

/** A bot with `wins` of `runs` won; win ticks default to 2,500; doctrine picks spread over its wins. */
function bot(
  id: string,
  kind: BotResultSet['kind'],
  runs: number,
  wins: number,
  extra: Partial<BotResultSet> = {},
): BotResultSet {
  return { id, kind, runs, wins, winTicks: Array.from({ length: wins }, () => 2500), doctrineWins: {}, ...extra };
}

/** Four strategy bots that cover every doctrine between them (each ≥ 10% of its own wins). */
function strategyBots(rates: [number, number, number, number], runs = 200): BotResultSet[] {
  const ids = ['hardware', 'platform', 'saas', 'moonshot'];
  return rates.map((r, i) => {
    const wins = Math.round(r * runs);
    const doctrineWins: Record<string, number> = {};
    for (const d of DOCTRINES) doctrineWins[d] = Math.ceil(wins * 0.3);
    return bot(ids[i] ?? `s${i}`, 'strategy', runs, wins, { doctrineWins });
  });
}

function healthy(): RequirementInput {
  return {
    bots: [bot('random', 'baseline', 200, 2), bot('naive', 'baseline', 200, 20), ...strategyBots([0.3, 0.35, 0.4, 0.42])],
    doctrines: DOCTRINES,
  };
}

function get(results: RequirementResult[], id: RequirementId): RequirementResult {
  const r = results.find((x) => x.id === id);
  if (!r) throw new Error(`missing requirement ${id}`);
  return r;
}

function evalWith(patch: (input: RequirementInput) => RequirementInput): RequirementResult[] {
  return evaluateRequirements(patch(healthy()));
}

describe('evaluateRequirements', () => {
  it('passes every rule on a healthy synthetic result set', () => {
    const results = evaluateRequirements(healthy());
    expect(results.map((r) => [r.id, r.status])).toEqual([
      ['random-loses', 'PASS'],
      ['naive-loses', 'PASS'],
      ['strategy-band', 'PASS'],
      ['no-dominant', 'PASS'],
      ['doctrine-coverage', 'PASS'],
      ['victory-length', 'PASS'],
    ]);
    expect(allPass(results)).toBe(true);
  });

  describe('random bot loses ≥ 95%', () => {
    it('passes at exactly 95% losses and fails just below', () => {
      const at = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.id === 'random' ? { ...b, runs: 200, wins: 10 } : b)) }));
      expect(get(at, 'random-loses').status).toBe('PASS');
      const below = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.id === 'random' ? { ...b, runs: 200, wins: 11 } : b)) }));
      expect(get(below, 'random-loses').status).toBe('FAIL');
      expect(allPass(below)).toBe(false);
    });

    it('flags a pass whose CI straddles the threshold as marginal', () => {
      const small = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.id === 'random' ? { ...b, runs: 20, wins: 0 } : b)) }));
      expect(get(small, 'random-loses')).toMatchObject({ status: 'PASS', marginal: true });
      expect(get(evaluateRequirements(healthy()), 'random-loses').marginal).toBe(false);
    });

    it('is NO DATA when the random bot was not run', () => {
      const r = evalWith((i) => ({ ...i, bots: i.bots.filter((b) => b.id !== 'random') }));
      expect(get(r, 'random-loses').status).toBe('NO DATA');
      expect(allPass(r)).toBe(false);
    });
  });

  describe('naive bot loses ≥ 80%', () => {
    it('passes at 80% losses and fails at 79.5%', () => {
      const at = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.id === 'naive' ? { ...b, wins: 40 } : b)) }));
      expect(get(at, 'naive-loses').status).toBe('PASS');
      const below = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.id === 'naive' ? { ...b, wins: 41 } : b)) }));
      expect(get(below, 'naive-loses').status).toBe('FAIL');
    });

    it('is NO DATA when the naive bot has no finished runs', () => {
      const r = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.id === 'naive' ? { ...b, runs: 0, wins: 0 } : b)) }));
      expect(get(r, 'naive-loses').status).toBe('NO DATA');
    });
  });

  describe('≥ 4 strategy bots win 25–60% within 15 pp', () => {
    it('passes with a 15 pp spread at the band edges', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots.filter((b) => b.kind === 'baseline'), ...strategyBots([0.45, 0.5, 0.55, 0.6])] }));
      expect(get(r, 'strategy-band').status).toBe('PASS');
    });

    it('fails when one bot is below the band', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots.filter((b) => b.kind === 'baseline'), ...strategyBots([0.2, 0.3, 0.35, 0.4])] }));
      expect(get(r, 'strategy-band').status).toBe('FAIL');
    });

    it('fails when the spread exceeds 15 pp even though all are in band', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots.filter((b) => b.kind === 'baseline'), ...strategyBots([0.25, 0.3, 0.35, 0.5])] }));
      expect(get(r, 'strategy-band').status).toBe('FAIL');
    });

    it('passes when a fifth, weak strategy bot is out of band but four others qualify', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots, bot('extra', 'strategy', 200, 10)] }));
      expect(get(r, 'strategy-band').status).toBe('PASS');
    });

    it('is NO DATA with fewer than four strategy bots', () => {
      const r = evalWith((i) => ({ ...i, bots: i.bots.filter((b) => b.id !== 'saas') }));
      expect(get(r, 'strategy-band').status).toBe('NO DATA');
    });

    it('ignores baseline bots', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots.filter((b) => b.id !== 'saas'), bot('saas', 'baseline', 200, 70)] }));
      expect(get(r, 'strategy-band').status).toBe('NO DATA');
    });
  });

  describe('no single dominant strategy', () => {
    it('fails when any bot wins more than 60%', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots, bot('extra', 'strategy', 200, 130)] }));
      expect(get(r, 'no-dominant').status).toBe('FAIL');
      expect(get(r, 'no-dominant').notes).toContain('extra');
    });

    it('fails when the best strategy is more than 15 pp above the 4th best', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots, bot('extra', 'strategy', 200, 116)] })); // 58% vs 4th best 35%
      expect(get(r, 'strategy-band').status).toBe('PASS');
      expect(get(r, 'no-dominant').status).toBe('FAIL');
    });

    it('passes when the leader is within 15 pp of the 4th best', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots, bot('extra', 'strategy', 200, 100)] })); // 50% vs 35%
      expect(get(r, 'no-dominant').status).toBe('PASS');
    });
    // Hard probe gate (M28 chunk D round 2): < 5%, or ≥ 15 pp below the parent strategy bot in the same run.
    it('a probe with no parent fails at ≥ 5% on Hard (and the baselines keep their own loss rules)', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots, bot('probe-spam', 'probe', 200, 10)] }));
      expect(get(r, 'no-dominant').status).toBe('FAIL');
      expect(get(r, 'no-dominant').notes).toContain('probe-spam 5.0%: FAIL');
    });

    it('a probe built on a strategy bot passes when it wins ≥ 15 pp less than that bot (parent 42%, probe 20%)', () => {
      const r = evalWith((i) => ({ ...i, bots: [...i.bots, bot('probe-poach', 'probe', 200, 40, { parent: 'moonshot' })] }));
      expect(get(r, 'no-dominant').status).toBe('PASS');
      expect(get(r, 'no-dominant').notes).toContain('probe-poach 20.0% vs parent moonshot 42.0% (22.0 pp below; needs ≥ 15): ok');
    });

    it('fails when the probe is within 15 pp of its parent, or the parent is not in the run', () => {
      const near = evalWith((i) => ({ ...i, bots: [...i.bots, bot('probe-poach', 'probe', 200, 60, { parent: 'moonshot' })] })); // 30% vs 42%
      expect(get(near, 'no-dominant').status).toBe('FAIL');
      expect(get(near, 'no-dominant').notes).toContain('(12.0 pp below; needs ≥ 15): FAIL');
      const orphan = evalWith((i) => ({ ...i, bots: [...i.bots, bot('probe-poach', 'probe', 200, 20, { parent: 'nobody' })] }));
      expect(get(orphan, 'no-dominant').status).toBe('FAIL');
    });

    it('probeVerdict: exactly PROBE_PARENT_MARGIN below passes; under 5% always passes; only Hard fails', () => {
      const parent = bot('hardware', 'strategy', 100, 50);
      expect(probeVerdict(bot('p', 'probe', 100, 50 - PROBE_PARENT_MARGIN * 100, { parent: 'hardware' }), [parent]).pass).toBe(true);
      expect(probeVerdict(bot('p', 'probe', 100, 36, { parent: 'hardware' }), [parent]).pass).toBe(false);
      expect(probeVerdict(bot('p', 'probe', 100, 4, { parent: 'hardware' }), [bot('hardware', 'strategy', 100, 5)]).pass).toBe(true);
      const normal = evaluateRequirements({ ...healthy(), difficulty: 'normal', bots: [...healthy().bots, bot('probe-poach', 'probe', 200, 60, { parent: 'moonshot' })] });
      expect(get(normal, 'no-dominant').status).toBe('PASS');
    });
  });

  describe('every doctrine chosen by a winning bot in ≥ 10% of its wins', () => {
    it('fails when one doctrine is never picked by a winner', () => {
      const r = evalWith((i) => ({
        ...i,
        bots: i.bots.map((b) => {
          if (b.kind !== 'strategy') return b;
          const { d_b3: _drop, ...rest } = b.doctrineWins;
          return { ...b, doctrineWins: rest };
        }),
      }));
      expect(get(r, 'doctrine-coverage')).toMatchObject({ status: 'FAIL', measured: '4/5 covered' });
      expect(get(r, 'doctrine-coverage').notes).toContain('d_b3');
    });

    it('counts a doctrine at exactly 10% of one bot’s wins and rejects 9%', () => {
      const withShare = (n: number): RequirementResult[] =>
        evalWith((i) => ({
          ...i,
          bots: i.bots.map((b) => {
            if (b.kind !== 'strategy') return b;
            const doctrineWins = { ...b.doctrineWins, d_b3: b.id === 'hardware' ? n : 0 };
            return { ...b, wins: 100, runs: 300, doctrineWins };
          }),
        }));
      expect(get(withShare(10), 'doctrine-coverage').status).toBe('PASS');
      expect(get(withShare(9), 'doctrine-coverage').status).toBe('FAIL');
    });

    it('does not count picks by baseline bots', () => {
      const r = evalWith((i) => ({
        ...i,
        bots: i.bots.map((b) =>
          b.kind === 'strategy' ? { ...b, doctrineWins: { ...b.doctrineWins, d_a1: 0 } } : { ...b, doctrineWins: { d_a1: b.wins } },
        ),
      }));
      expect(get(r, 'doctrine-coverage').status).toBe('FAIL');
    });

    it('fails when strategy bots never win', () => {
      const r = evalWith((i) => ({ ...i, bots: i.bots.map((b) => (b.kind === 'strategy' ? { ...b, wins: 0, winTicks: [], doctrineWins: {} } : b)) }));
      expect(get(r, 'doctrine-coverage')).toMatchObject({ status: 'FAIL', notes: 'no strategy-bot wins' });
    });
  });

  describe('median victory run ≥ 2,000 ticks', () => {
    it('passes at exactly 2,000 and fails below', () => {
      const withTicks = (t: number): RequirementResult[] =>
        evalWith((i) => ({ ...i, bots: i.bots.map((b) => ({ ...b, winTicks: b.winTicks.map(() => t) })) }));
      expect(get(withTicks(2000), 'victory-length').status).toBe('PASS');
      expect(get(withTicks(1999), 'victory-length').status).toBe('FAIL');
    });

    it('pools every bot’s wins, so fast baseline wins drag the median down', () => {
      const r = evalWith((i) => ({
        ...i,
        bots: i.bots.map((b) => (b.id === 'naive' ? { ...b, wins: 400, runs: 400, winTicks: Array.from({ length: 400 }, () => 300) } : b)),
      }));
      expect(get(r, 'victory-length').status).toBe('FAIL');
    });

    it('is NO DATA without any victory', () => {
      const r = evalWith((i) => ({ ...i, bots: i.bots.map((b) => ({ ...b, wins: 0, winTicks: [] })) }));
      expect(get(r, 'victory-length').status).toBe('NO DATA');
    });
  });
});
