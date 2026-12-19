import { describe, expect, it } from 'vitest';
import { DEFAULT_BALANCE_ARGS, parseBalanceArgs } from './args';
import type { BotDef } from './bots/types';
import { buildJobs, commandLine } from './harness';

describe('parseBalanceArgs', () => {
  it('returns defaults with no args', () => {
    expect(parseBalanceArgs([])).toEqual(DEFAULT_BALANCE_ARGS);
  });

  it('parses space- and equals-separated flags', () => {
    expect(parseBalanceArgs(['--runs', '200', '--difficulty', 'hard', '--seed=7'])).toEqual({
      ...DEFAULT_BALANCE_ARGS,
      runs: 200,
      difficulty: 'hard',
      seed: 7,
    });
  });

  it('parses bots, workers, out and max-ticks', () => {
    expect(
      parseBalanceArgs(['--bots', 'random, naive', '--workers=2', '--out', 'tmp/reports', '--max-ticks', '300']),
    ).toEqual({
      ...DEFAULT_BALANCE_ARGS,
      bots: ['random', 'naive'],
      workers: 2,
      out: 'tmp/reports',
      maxTicks: 300,
    });
  });

  it('parses the milestone shadow switch (M27 chunk 3 pass 0)', () => {
    expect(parseBalanceArgs(['--shadow-milestones']).shadowMilestones).toBe(true);
    expect(DEFAULT_BALANCE_ARGS.shadowMilestones).toBe(false);
    expect(() => parseBalanceArgs(['--shadow-milestones=1'])).toThrow();
  });

  it('parses the no-labs switch (M35 labs A/B check) and puts it in the command line', () => {
    expect(parseBalanceArgs(['--no-labs']).noLabs).toBe(true);
    expect(DEFAULT_BALANCE_ARGS.noLabs).toBe(false);
    expect(() => parseBalanceArgs(['--no-labs=1'])).toThrow();
    expect(commandLine(parseBalanceArgs(['--no-labs', '--runs', '5']))).toBe('npm run balance -- --runs 5 --difficulty hard --seed 1 --no-labs');
    const fake: BotDef = { id: 'x', name: 'x', kind: 'strategy', status: 'ready', description: '', create: () => ({ id: 'x', name: 'x', act: () => [] }) };
    expect(buildJobs({ runs: 1, seed: 1, difficulty: 'hard', maxTicks: null, noLabs: true }, [fake])[0]?.noLabs).toBe(true);
    expect(buildJobs({ runs: 1, seed: 1, difficulty: 'hard', maxTicks: null }, [fake])[0]?.noLabs).toBeUndefined();
  });

  it('rejects bad input', () => {
    expect(() => parseBalanceArgs(['--runs', '0'])).toThrow();
    expect(() => parseBalanceArgs(['--runs'])).toThrow();
    expect(() => parseBalanceArgs(['--difficulty', 'impossible'])).toThrow();
    expect(() => parseBalanceArgs(['--bogus'])).toThrow();
    expect(() => parseBalanceArgs(['--bots', ','])).toThrow();
    expect(() => parseBalanceArgs(['--bots', 'random,random'])).toThrow();
    expect(() => parseBalanceArgs(['--workers', '0'])).toThrow();
    expect(() => parseBalanceArgs(['--out', ''])).toThrow();
  });
});
