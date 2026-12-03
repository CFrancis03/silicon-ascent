import { describe, expect, it } from 'vitest';
import { formatInt, formatMoney } from './format';

describe('format (deterministic, locale-independent)', () => {
  it('groups thousands with commas and rounds to whole units', () => {
    expect(formatInt(0)).toBe('0');
    expect(formatInt(999.4)).toBe('999');
    expect(formatInt(1000)).toBe('1,000');
    expect(formatInt(1234567.8)).toBe('1,234,568');
    expect(formatInt(-1500)).toBe('-1,500');
    expect(formatMoney(6000)).toBe('$6,000');
    expect(formatMoney(-1500)).toBe('-$1,500');
    expect(formatMoney(0.4)).toBe('$0');
  });
});
