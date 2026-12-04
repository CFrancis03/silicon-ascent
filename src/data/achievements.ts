// Achievements (docs/specs/progression.md §4.4). Conditions reuse the events' EventCondition/StatKey through
// `{ kind: 'state' }`. Timing is derived from the condition tree: only state/runStat/difficulty/scenario
// leaves → checked every BALANCE.meta.achievementCheckWeeks during the run; outcome/endStat → at the run
// end; profile → against the profile when the run is credited. Ids are stored in profiles: never rename one.
// Money thresholds are nominal dollars (milestones, not balance). `lpReward` is a one-time payout.
import type { AchCondition, AchievementDef, RunStatKey, StatKey } from '../sim/types';

const stat = (s: StatKey, op: '>=' | '<=', value: number): AchCondition => ({ kind: 'state', cond: { kind: 'stat', stat: s, op, value } });
const run = (s: RunStatKey, op: '>=' | '<=', value: number): AchCondition => ({ kind: 'runStat', stat: s, op, value });
const era = (min: number): AchCondition => ({ kind: 'state', cond: { kind: 'era', min, max: 6 } });
const year = (min: number): AchCondition => ({ kind: 'state', cond: { kind: 'year', min, max: 9999 } });
const all = (...of: AchCondition[]): AchCondition => ({ kind: 'all', of });
const won: AchCondition = { kind: 'outcome', victory: 'any', defeat: null };
const victory = (path: 'marketCap' | 'dominance' | 'moonshot' | 'legacy'): AchCondition => ({ kind: 'outcome', victory: path, defeat: null });
const defeat = (reason: 'bankruptcy' | 'fired' | 'timeout' | 'sold'): AchCondition => ({ kind: 'outcome', victory: null, defeat: reason });

/** The garage start; achievements a later start makes impossible or trivial are limited to it. */
const GARAGE = 'garage-1978';

interface Spec {
  id: string;
  name: string;
  description: string;
  lp: number;
  condition: AchCondition;
  story?: boolean;
  hidden?: boolean;
  unlocks?: string;
  /** Scenario ids it can be earned from (default: any). */
  scenarios?: string[];
}

const spec = (s: Spec): AchievementDef => ({
  id: s.id,
  name: s.name,
  description: s.description,
  hidden: s.hidden ?? false,
  storyOk: s.story ?? false,
  lpReward: s.lp,
  unlocksScenario: s.unlocks ?? null,
  scenarios: s.scenarios ?? null,
  condition: s.condition,
});

export const achievements: readonly AchievementDef[] = [
  // --- company milestones (tick) ---
  spec({ id: 'first-hire', name: 'First Hire', description: 'Hire your first employee.', lp: 1, story: true, condition: stat('staff', '>=', 2) }),
  spec({ id: 'first-ship', name: 'First Ship', description: 'Have a product on the market.', lp: 1, story: true, condition: stat('liveProducts', '>=', 1) }),
  spec({ id: 'ramen-profitable', name: 'Ramen Profitable', description: 'Make more than you spend in a week.', lp: 2, story: true, condition: stat('runwayWeeks', '>=', 1e9) }),
  spec({ id: 'full-house', name: 'Full House', description: 'Employ 50 people.', lp: 2, condition: stat('staff', '>=', 50) }),
  spec({ id: 'campus-life', name: 'Campus Life', description: 'Employ 200 people.', lp: 4, condition: stat('staff', '>=', 200) }),
  spec({ id: 'star-power', name: 'Star Power', description: 'Employ five star performers at once.', lp: 3, condition: stat('stars', '>=', 5) }),
  spec({ id: 'happy-shop', name: 'Happy Shop', description: 'Keep average morale at 85 with at least 20 staff.', lp: 3, condition: all(stat('staff', '>=', 20), stat('moraleAvg', '>=', 85)) }),
  spec({ id: 'household-name', name: 'Household Name', description: 'Reach 80 consumer reputation.', lp: 3, condition: stat('repConsumer', '>=', 80) }),
  spec({ id: 'enterprise-grade', name: 'Enterprise Grade', description: 'Reach 80 enterprise reputation.', lp: 3, condition: stat('repEnterprise', '>=', 80) }),
  spec({ id: 'investor-darling', name: 'Investor Darling', description: 'Reach 85 investor reputation.', lp: 3, condition: stat('repInvestor', '>=', 85) }),
  spec({ id: 'ring-the-bell', name: 'Ring the Bell', description: 'Take the company public.', lp: 3, unlocks: 'cloud-2016', condition: stat('isPublic', '>=', 1) }),
  spec({ id: 'unicorn', name: 'Unicorn', description: 'Reach a $1B valuation.', lp: 2, condition: run('peakValuation', '>=', 1e9) }),
  spec({ id: 'decacorn', name: 'Decacorn', description: 'Reach a $10B valuation.', lp: 4, condition: run('peakValuation', '>=', 1e10) }),
  spec({ id: 'trillion-club', name: 'Trillion Club', description: 'Reach a $1T valuation.', lp: 8, condition: run('peakValuation', '>=', 1e12) }),
  spec({ id: 'ten-million', name: 'Ten Million Strong', description: 'Serve ten million users.', lp: 2, story: true, condition: stat('usersLog', '>=', 7) }),
  spec({ id: 'billion-users', name: 'Billion Users', description: 'Serve a billion users.', lp: 6, condition: stat('usersLog', '>=', 9) }),
  spec({ id: 'market-leader', name: 'Market Leader', description: 'Hold half of a segment.', lp: 2, condition: stat('topSegmentShare', '>=', 0.5) }),
  spec({ id: 'three-crowns', name: 'Three Crowns', description: 'Hold over half of three segments at once.', lp: 5, condition: stat('segmentsAbove50', '>=', 3) }),
  spec({ id: 'platform-builder', name: 'Platform Builder', description: 'Earn a quarter of the market through products built on your platforms.', lp: 4, unlocks: 'pocket-2007', condition: stat('legacyShare', '>=', 0.25) }),
  // --- eras and calendar ---
  spec({ id: 'pc-revolution', name: 'PC Revolution', description: 'Reach the Desktop Era.', lp: 1, story: true, unlocks: 'beige-box-1986', condition: era(2) }),
  spec({ id: 'into-the-web', name: 'Into the Web', description: 'Reach the Network Era.', lp: 2, story: true, unlocks: 'web-1995', condition: era(3) }),
  spec({ id: 'bubble-survivor', name: 'Bubble Survivor', description: 'Be around in 2003 after starting before 1999.', lp: 4, story: true, unlocks: 'crash-2001', condition: all(year(2003), run('startYear', '<=', 1998)) }),
  spec({ id: 'crunch-survivor', name: 'Crunch Survivor', description: 'Be around in 2010 after starting before 2008.', lp: 4, condition: all(year(2010), run('startYear', '<=', 2007)) }),
  spec({ id: 'frontier', name: 'The Frontier', description: 'Reach the Intelligence Era.', lp: 4, story: true, condition: era(6) }),
  // --- research and craft ---
  spec({ id: 'tech-hoarder', name: 'Tech Hoarder', description: 'Own 70 technologies.', lp: 3, condition: run('purchasedCount', '>=', 70) }),
  spec({ id: 'first-moonshot', name: 'First Moonshot', description: 'Complete a moonshot project.', lp: 5, condition: run('moonshotsCompleted', '>=', 1) }),
  spec({ id: 'doctrinaire', name: 'Doctrinaire', description: 'Commit to eight doctrines.', lp: 3, condition: run('doctrines', '>=', 8) }),
  spec({ id: 'spotless', name: 'Spotless', description: 'Keep tech debt at 5 or less with at least 30 staff.', lp: 4, condition: all(stat('staff', '>=', 30), run('techDebt', '<=', 5)) }),
  spec({ id: 'data-baron', name: 'Data Baron', description: 'Hold a billion records.', lp: 3, condition: stat('dataLog', '>=', 9) }),
  // --- victories and endings (end) ---
  spec({ id: 'win-market-cap', name: 'Market Cap Victory', description: 'Win by market capitalisation.', lp: 10, condition: victory('marketCap') }),
  spec({ id: 'win-dominance', name: 'Dominance Victory', description: 'Win by market dominance.', lp: 10, condition: victory('dominance') }),
  spec({ id: 'win-moonshot', name: 'Moonshot Victory', description: 'Win by completing a moonshot.', lp: 10, unlocks: 'frontier-2026', condition: victory('moonshot') }),
  spec({ id: 'win-legacy', name: 'Legacy Victory', description: 'Win by legacy.', lp: 10, condition: victory('legacy') }),
  spec({ id: 'specialist', name: 'Specialist', description: 'Win from the garage start while owning 50 technologies or fewer.', lp: 8, scenarios: [GARAGE], condition: all(won, run('purchasedCount', '<=', 50)) }),
  spec({ id: 'bootstrapped', name: 'Bootstrapped', description: 'Win from the garage start without raising a single funding round.', lp: 15, scenarios: [GARAGE], condition: all(won, stat('rounds', '<=', 0)) }),
  spec({ id: 'majority-owner', name: 'Majority Owner', description: 'Win while the founder still owns half the company.', lp: 8, condition: all(won, stat('founderEquity', '>=', 0.5)) }),
  spec({ id: 'phoenix', name: 'Phoenix', description: 'Win after your cash hit zero at some point.', lp: 6, condition: all(won, run('minCashTracked', '<=', 0)) }),
  spec({ id: 'speedrun', name: 'Speedrun', description: 'Win within 2,100 weeks.', lp: 10, condition: all(won, run('tick', '<=', 2100)) }),
  spec({ id: 'photo-finish', name: 'Photo Finish', description: 'Win in the last weeks of the game.', lp: 5, hidden: true, condition: all(won, run('tick', '>=', 3444)) }),
  spec({ id: 'hard-won', name: 'Hard Won', description: 'Win on Hard or Brutal.', lp: 10, condition: all(won, { kind: 'difficulty', min: 'hard' }) }),
  spec({ id: 'brutal-victory', name: 'Brutal Victory', description: 'Win on Brutal.', lp: 15, condition: all(won, { kind: 'difficulty', min: 'brutal' }) }),
  spec({ id: 'comeback-kid', name: 'Comeback Kid', description: 'Win from the Struggling Web Co. start.', lp: 8, condition: all(won, { kind: 'scenario', id: 'web-1995' }) }),
  spec({ id: 'golden-exit', name: 'Golden Exit', description: 'Sell the company and walk away with a billion.', lp: 4, condition: all(defeat('sold'), { kind: 'endStat', stat: 'founderWealth', op: '>=', value: 1e9 }) }),
  spec({ id: 'survivor', name: 'Survivor', description: 'Still standing in 2045.', lp: 3, story: true, condition: defeat('timeout') }),
  spec({ id: 'smoking-crater', name: 'Smoking Crater', description: 'Go bankrupt within a year.', lp: 1, story: true, hidden: true, condition: all(defeat('bankruptcy'), run('weeksPlayed', '<=', 52)) }),
  spec({ id: 'you-are-fired', name: 'You Are Fired', description: 'Get fired by your own board.', lp: 1, story: true, hidden: true, condition: defeat('fired') }),
  // --- profile ---
  spec({ id: 'veteran', name: 'Veteran', description: 'Finish 10 runs.', lp: 5, story: true, condition: { kind: 'profile', stat: 'finished', value: 10 } }),
  spec({ id: 'grand-slam', name: 'Grand Slam', description: 'Win by all four victory paths.', lp: 15, condition: { kind: 'profile', stat: 'distinctPaths', value: 4 } }),
  spec({ id: 'world-tour', name: 'World Tour', description: 'Win from every scenario.', lp: 15, condition: { kind: 'profile', stat: 'scenarioWins', value: 7 } }),
];
