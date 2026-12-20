// Finance, legal and reactive events (docs/specs/events-eras.md §9). Reactive events are pushed into the queue by
// other systems (rivals, finance) with parameters; they never fire on their own.
import type { EventDef } from '../../sim/types/content';
import {
  absorbed, acquire, affords, atLeast, atMost, board, cashFrac, ch, data, equity, era, ev, flat, followAllow, followLock, followPayoff, guidance, layoff, morale,
  param, prod, rep, rev, rivalFx, roll, salary, sell, sentiment, staff, target, lose, worth,
} from './helpers';

export const financeEvents: EventDef[] = [
  ev({
    id: 'tax_audit', title: 'The Tax Authority Calls', category: 'finance', tone: 'bad', mode: 'random', cooldown: 156, chance: 0.002,
    text: 'An auditor has taken a desk in your conference room and asks for every receipt since the company was founded. They are friendly. This is the worrying part.',
    when: [atLeast('revenueScaled', 50_000)],
    choices: [
      ch('Cooperate fully', 'Cash -4 weeks of revenue.', [rev(-4)]),
      ch('Contest the findings', 'Cash {cash:-25000} in fees; 50% chance of vindication (investor reputation {rep:1}), otherwise cash -10 weeks of revenue.',
        [flat(-25_000), roll(0.5, [rep('investor', 1)], [rev(-10)])]),
      ch('Restructure to settle', 'Cash -2 weeks of revenue, board pressure {board:5}.', [rev(-2), board(5)]),
    ],
  }),
  ev({
    id: 'angel_cold_call', title: 'An Angel Investor Calls', category: 'finance', tone: 'good', mode: 'random', once: true, chance: 0.005,
    text: 'A local investor has read about you in a trade newsletter and offers lunch. They say they like "scrappy" and small enough to hug.',
    // M35b: an equity-for-cash offer, so never under a weekly "no venture rounds" twist (meta.weekly.bans.rounds).
    when: [era(1, 2), atMost('rounds', 0), atMost('roundsBanned', 0)],
    choices: [
      // M30 D8: priced at the company value (stake x price fraction): 10% at 0.6, 6% at 1.0, 2% at 0.9.
      ch('Take the money', 'Cash {value:0.06}; founder equity {equity:-0.1}.', [worth(0.06), equity(-0.1)]),
      ch('Negotiate terms', '50% chance of the same cash {value:0.06} for less equity: founder equity {equity:-0.06}; otherwise the offer sours (investor reputation {rep:-2}).',
        [roll(0.5, [worth(0.06), equity(-0.06)], [rep('investor', -2)])]),
      ch('Ask for a smaller check', 'Cash {value:0.018}; founder equity {equity:-0.02}.', [worth(0.018), equity(-0.02)]),
    ],
  }),
  ev({
    id: 'activist_investor', title: 'An Activist Takes a Stake', category: 'finance', tone: 'bad', major: true, mode: 'random', cooldown: 104, chance: 0.006,
    text: 'A hedge fund has disclosed a 6% holding and published a letter that begins "We admire the company, and have some suggestions".',
    when: [atLeast('isPublic', 1), atMost('sentiment', 0.8)],
    choices: [
      ch('Engage with them', 'Board pressure {board:10}, investor reputation {rep:-2}.', [board(10), rep('investor', -2)]),
      ch('Announce a buyback', 'Cash -15% of your cash pile; board pressure {board:-10}, sentiment x1.05.', [cashFrac(-0.15), board(-10), sentiment(1.05)]),
      ch('Adopt a poison pill', 'Investor reputation {rep:-4}; board pressure {board:-5}.', [rep('investor', -4), board(-5)]),
    ],
  }),
  ev({
    id: 'short_seller_report', title: 'A Short Seller Publishes', category: 'finance', tone: 'bad', mode: 'random', cooldown: 104, chance: 0.003,
    text: 'A 90-page report asserts that your numbers do not add up. The stock is down before your communications team has finished reading the title.',
    when: [atLeast('isPublic', 1)],
    choices: [
      ch('Ignore it', 'Market sentiment x0.9.', [sentiment(0.9)]),
      ch('Publish a rebuttal', 'Cash -3 weeks of revenue; 50% chance sentiment recovers x1.05, otherwise x0.85.',
        [rev(-3), roll(0.5, [sentiment(1.05)], [sentiment(0.85)])]),
      ch('Sue for defamation', 'Cash {cash:-40000}, investor reputation {rep:-2}; market sentiment x0.97.', [flat(-40_000), rep('investor', -2), sentiment(0.97)]),
    ],
  }),
  ev({
    id: 'class_action', title: 'A Class Action Is Filed', category: 'legal', tone: 'bad', major: true, mode: 'random', cooldown: 156, chance: 0.0015,
    text: 'A law firm has found a thousand angry customers and a theory. The complaint is 40 pages long and names you personally.',
    when: [atLeast('usersLog', 4)], scale: { stat: 'dataLiability', k: 0.02, max: 3 },
    choices: [
      ch('Settle', 'Cash -12 weeks of revenue.', [rev(-12)]),
      ch('Fight', 'Cash -6 weeks of revenue; 50% chance of dismissal, otherwise cash -25 weeks of revenue and consumer reputation {rep:-6}.',
        [rev(-6), roll(0.5, [rep('enterprise', 1)], [rev(-25), rep('consumer', -6)], { stat: 'repEnterprise', per: 0.003 })]),
      ch('Settle and reform', 'Cash -6 weeks of revenue; 10% of stored data deleted; consumer reputation {rep:2}.', [rev(-6), data(-0.1, 0), rep('consumer', 2)]),
    ],
  }),
  ev({
    id: 'analyst_downgrade', title: 'An Analyst Downgrades You', category: 'finance', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.004,
    text: 'The analyst who covers you has moved to "neutral" in a note that mentions "execution risk" four times.',
    when: [atLeast('isPublic', 1)],
    choices: [
      ch('Shrug it off', 'Market sentiment x0.94.', [sentiment(0.94)]),
      ch('Hold an investor day', 'Cash -3 weeks of revenue; morale {morale:-1} as executives travel; sentiment x1.03.', [rev(-3), morale(-1), sentiment(1.03)]),
      ch('Buy back shares', 'Cash -8% of your cash pile; sentiment x1.05.', [cashFrac(-0.08), sentiment(1.05)]),
    ],
  }),

  // --- reactive (queued by rivals / finance) ---------------------------------------------------------------
  ev({
    id: 'star_poached', title: 'A Rival Is After Your Star', category: 'people', tone: 'bad', mode: 'reactive', params: ['rival', 'employee', 'amount'],
    text: '{rival} has offered {employee} a package worth {amount} per week. The offer letter was left, conveniently, on the shared printer.',
    choices: [
      ch('Let them go', '{employee} leaves for {rival}, who gets a research boost.', [lose('subject', { toRival: true })]),
      ch('Counter the offer', 'Match {amount} per week and lose morale as word spreads (morale {morale:-2}); 50% chance they stay (better with loyalty), else they leave anyway.',
        [salary('subject', 1, 'param'), morale(-2), roll(0.5, [], [lose('subject', { toRival: true })], { stat: 'subjectLoyalty', per: 0.005 })]),
      ch('Offer retention equity', 'Founder equity {equity:-0.005}; loyalty +40; 90% chance they stay.',
        [equity(-0.005), staff('subject', 'loyalty', 40), roll(0.9, [], [lose('subject', { toRival: true })])]),
    ],
  }),
  ev({
    id: 'patent_suit', title: 'Patent Suit from a Rival', category: 'legal', tone: 'bad', mode: 'reactive', params: ['rival', 'product', 'amount'],
    text: '{rival} claims {product} infringes a technology they developed first, and are demanding {amount}.',
    choices: [
      ch('Settle', 'Cash {param:-1}.', [param(-1)]),
      ch('Fight', 'Cash {cash:-30000} in fees; 45% chance of a win (rival grudge +10; better with enterprise standing), otherwise cash {param:-2} (twice the demand) and awareness of {product} {awareness:-0.3}.',
        [flat(-30_000), roll(0.45, [rivalFx('subject', { grudge: 10 })], [param(-2), prod('subject', { awareness: -0.3 })], { stat: 'repEnterprise', per: 0.003 })]),
      ch('Cross-license', 'Give {rival} one of your technologies.', [rivalFx('subject', { tech: 1 })]),
    ],
  }),
  ev({
    id: 'rival_acquisition_offer', title: 'An Offer to Buy the Company', major: true, category: 'finance', tone: 'mixed', mode: 'reactive', params: ['rival', 'amount'],
    text: '{rival} has made an offer of {amount} for the whole company. The cover letter says it is "friendly".',
    choices: [
      ch('Decline', '{rival} resents it (grudge +20); board pressure {board:5}.', [rivalFx('subject', { grudge: 20 }), board(5)]),
      ch('Accept', 'The game ends with a sale at the offered price.', [sell(1)]),
      ch('Negotiate', '50%: {rival} raises the price by 15% and you SELL (the game ends); 50%: no sale, {rival} grows hostile (grudge +25) and investors sour (-2).',
        [roll(0.5, [sell(1.15)], [rivalFx('subject', { grudge: 25 }), rep('investor', -2)])]),
    ],
  }),
  ev({
    id: 'distressed_rival_sale', title: 'A Rival Is Up for Sale', category: 'finance', tone: 'mixed', mode: 'reactive', params: ['rival', 'amount'],
    text: '{rival} is running out of money and has quietly let it be known that a buyer could name a price. Their current ask is {amount}.',
    choices: [
      ch('Pass', 'Another company absorbs {rival} and gets stronger.', [absorbed()]),
      ch('Buy it', 'Pay {amount} and take over their products and technology.', [acquire(1)], [affords('param', 1)]),
    ],
  }),
  // M39 D2 (m39-living-market.md §D2): queued by the rivals step when a fast follower targets an uncontested product.
  ev({
    id: 'rival_follow_announce', title: 'A Rival Is Coming', major: true, category: 'market', tone: 'bad', mode: 'reactive', params: ['rival', 'product', 'amount'],
    text: '{rival} has announced a product to take on {product}, shipping in about {amount} weeks. Nobody else sells in that market yet.',
    choices: [
      ch('Let them come', 'Nothing now; their product ships when it is ready.', [followAllow()]),
      ch('Lock in the channel', 'Pay a few weeks of {product} revenue: their launch gets no buzz and starts unknown, and {product} sells better against it for a while after.', [followLock()]),
      ch('Pay them to stay out', 'Pay {rival} months of {product} revenue: the entry is cancelled and {rival} will not follow you for years. The money makes a competitor stronger.', [followPayoff()]),
    ],
  }),
  ev({
    id: 'earnings_call', title: 'Quarterly Earnings Call', major: true, priority: 2, category: 'finance', tone: 'mixed', mode: 'reactive', params: ['amount'],
    text: 'Results are in ({amount}% versus expectations). The analysts are on the line, and the next quarter\'s guidance is up to you.',
    choices: [
      ch('Guide conservatively', 'Guide 5% under trend; market sentiment x0.97.', [guidance(0.95), sentiment(0.97)]),
      ch('Hype the outlook', 'Guide 10% above trend with a better margin (+2 points); sentiment x1.06, but misses will be punished.', [guidance(1.1, 0.02), sentiment(1.06)]),
      ch('Talk long-term', 'Guide at trend with a lower margin (-5 points); sentiment x0.95, board pressure {board:5}.', [guidance(1, -0.05), sentiment(0.95), board(5)]),
    ],
  }),
  ev({
    id: 'board_ultimatum', title: 'The Board Demands Action', major: true, priority: 2, category: 'finance', tone: 'bad', mode: 'reactive', params: ['amount'],
    text: 'The directors have called an unscheduled meeting and brought a lawyer. They want a plan, and they want it this week.',
    choices: [
      ch('Promise a turnaround', 'Revenue target x1.3 within 52 weeks; board pressure {board:-15}.', [target(1.3, 52), board(-15)]),
      ch('Cut costs hard', 'Lay off the weakest 15% of staff; board pressure {board:-25}.', [layoff(0.15), board(-25)]),
      ch('Accept an independent chair', 'Founder equity {equity:-0.02}, cash {cash:-50000}; board pressure {board:-30}.', [equity(-0.02), flat(-50_000), board(-30)]),
    ],
  }),
];
