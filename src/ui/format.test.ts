import { describe, expect, it } from 'vitest';
import { noun, pluralize, roleCount, sentenceCase } from './format';
import { goalProgressText } from './components/milestoneText';
import { weeklyNumber } from './weekly';

describe('plural helpers', () => {
  it('pluralize', () => {
    expect(pluralize(1, 'week')).toBe('1 week');
    expect(pluralize(0, 'week')).toBe('0 weeks');
    expect(pluralize(2, 'person', 'people')).toBe('2 people');
    expect(pluralize(1, 'person', 'people')).toBe('1 person');
  });
  it('noun and roleCount', () => {
    expect(noun(1, 'designer')).toBe('designer');
    expect(roleCount(1, 'engineer')).toBe('1 engineer');
    expect(roleCount(3, 'engineer')).toBe('3 engineers');
    expect(roleCount(3, 'sales')).toBe('3 sales');
  });
  it('sentenceCase', () => {
    expect(sentenceCase('Points Above The Cap Are Lost')).toBe('Points above the cap are lost');
  });
});

describe('Next goals text', () => {
  it('reads as plain progress', () => {
    expect(goalProgressText('moonshot', 0.65, 4.8, 0, 13)).toBe('Research: 14% of target · hold 13 weeks');
    expect(goalProgressText('legacy', 20, 40, 5, 13)).toBe('Legacy: 50% of target · held 5 of 13 weeks');
    expect(goalProgressText('dominance', 3, 3, 1, 1)).toBe('Segments led: target met · held 1 of 1 week');
  });
});

describe('weekly numbering', () => {
  it('is 1-based for players', () => {
    expect(weeklyNumber(0)).toBe(1);
  });
});
