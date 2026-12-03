import { describe, expect, it } from 'vitest';
import { DEFAULT_BALANCE_ARGS, parseBalanceArgs } from './args';

describe('parseBalanceArgs', () => {
  it('returns defaults with no args', () => {
    expect(parseBalanceArgs([])).toEqual(DEFAULT_BALANCE_ARGS);
  });

  it('parses space- and equals-separated flags', () => {
    expect(parseBalanceArgs(['--runs', '200', '--difficulty', 'hard', '--seed=7'])).toEqual({
      runs: 200,
      difficulty: 'hard',
      seed: 7,
    });
  });

  it('rejects bad input', () => {
    expect(() => parseBalanceArgs(['--runs', '0'])).toThrow();
    expect(() => parseBalanceArgs(['--runs'])).toThrow();
    expect(() => parseBalanceArgs(['--difficulty', 'impossible'])).toThrow();
    expect(() => parseBalanceArgs(['--bogus'])).toThrow();
  });
});
