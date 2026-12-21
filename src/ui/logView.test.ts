import { describe, expect, it } from 'vitest';
import { compactLogMoney } from './logView';

describe('compactLogMoney', () => {
  it('shortens large whole-dollar figures, signs included', () => {
    expect(compactLogMoney('Revenue $248,412,052,529 vs $191,692 expected; net -$1,500,000.')).toBe('Revenue $248.4B vs $191.7k expected; net -$1.5M.');
  });

  it('leaves short figures, cents and compact text alone', () => {
    const text = 'Stock split at $1,240 a share ($12.40 each), $3.5M raised.';
    expect(compactLogMoney(text)).toBe(text);
  });
});
