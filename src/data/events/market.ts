// Market and customer events (random; docs/specs/events-eras.md §9).
import type { EventDef } from '../../sim/types/content';
import {
  anyOf, atLeast, burn, morale, ch, debt, era, ev, flat, live, madd, mmul, prod, rep, rev, rivalFx, roll, rp, staff,
} from './helpers';

export const marketEvents: EventDef[] = [
  ev({
    id: 'viral_hit', title: 'It Went Viral', category: 'market', tone: 'good', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'Word of {product} has jumped from one friend, club and shop counter to the next, and everyone seems to be trying it. Your phones have not stopped ringing since breakfast.',
    when: [atLeast('liveProducts', 1)], scale: { stat: 'repConsumer', k: 0.02, max: 3 }, product: 'best',
    choices: [
      ch('Ride the wave', 'Awareness of {product} {awareness:0.3}, freshness +0.3; burnout {burnout:5} for all staff, outages {mul:1.5} as likely for 8 weeks.',
        [prod('subject', { awareness: 0.3, fresh: 0.3 }), staff('all', 'burnout', 5), mmul('outageChance', 1.5, 8)]),
      ch('Scale up fast', 'Cash -2 weeks of revenue; users of {product} {users:0.2}, awareness {awareness:0.3}.', [rev(-2), prod('subject', { users: 0.2, awareness: 0.3 })]),
      ch('Cash in', 'Cash +2 weeks of revenue; consumer reputation {rep:-3} for looking opportunistic.', [rev(2), rep('consumer', -3)]),
    ],
  }),
  ev({
    id: 'patent_troll', title: 'A Letter from a Patent Holding Company', category: 'legal', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.002,
    text: 'A firm that makes nothing has acquired a patent that reads, if you squint, like a description of {product}. Their demand letter is very polite and very expensive.',
    when: [atLeast('liveProducts', 1), atLeast('revenueScaled', 100_000)], product: 'best',
    choices: [
      ch('Pay the license', 'Cash -4 weeks of revenue.', [rev(-4)]),
      ch('Fight in court', 'Cash {cash:-20000}; 60% chance of a win (enterprise reputation {rep:2}, better with enterprise standing), otherwise cash -8 weeks of revenue.',
        [flat(-20_000), roll(0.6, [rep('enterprise', 2)], [rev(-8)], { stat: 'repEnterprise', per: 0.002 })]),
      ch('Design around it', 'Quality of {product} -3; software research -2 weeks.', [prod('subject', { quality: -3 }), rp('software', -2)]),
    ],
  }),
  ev({
    id: 'antitrust_investigation', title: 'Regulators Request Your Documents', category: 'legal', tone: 'bad', major: true, mode: 'random', cooldown: 156, chance: 0.004,
    text: 'A letter arrives from a government agency with a stack of questions and a rather specific deadline. Your lawyers have started wearing darker suits.',
    when: [era(3), anyOf(atLeast('segmentsAbove50', 2), atLeast('legacyShare', 0.4))], scale: { stat: 'topSegmentShare', k: 2, max: 3 },
    choices: [
      ch('Accept a consent decree', 'Platform fees -10 points and platform attraction {mul:0.85} for 156 weeks.', [madd('platformFee', -0.1, 156), mmul('platformAttract', 0.85, 156)]),
      ch('Fight it', 'Cash -8 weeks of revenue; 50% chance of a clean result (a bit better with enterprise standing), otherwise your best product loses 25% of users and consumer reputation {rep:-5}.',
        [rev(-8), roll(0.5, [rep('enterprise', 2)], [prod('best', { users: -0.25 }), rep('consumer', -5)], { stat: 'repEnterprise', per: 0.003 })]),
      ch('Divest a product line', 'Your best product loses 15% of its users; cash -4 weeks of revenue.', [prod('best', { users: -0.15 }), rev(-4)]),
    ],
  }),
  ev({
    id: 'bad_review', title: 'A Brutal Review', category: 'market', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.0025,
    text: 'A respected critic reviewed {product} under the headline "Almost Good". The word "almost" is doing a lot of work.',
    when: [atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Ignore it', 'Awareness of {product} {awareness:-0.15}, consumer reputation {rep:-2}.', [prod('subject', { awareness: -0.15 }), rep('consumer', -2)]),
      ch('Respond with fixes', 'Burnout {burnout:4} for all staff; quality of {product} +2.', [staff('all', 'burnout', 4), prod('subject', { quality: 2 })]),
      ch('Buy ads to drown it out', 'Cash -2 weeks of revenue; awareness of {product} {awareness:0.1}.', [rev(-2), prod('subject', { awareness: 0.1 })]),
    ],
  }),
  ev({
    id: 'celebrity_endorsement', title: 'A Famous Face Likes Your Product', category: 'market', tone: 'good', mode: 'random', cooldown: 78, chance: 0.003,
    text: 'A well-known personality was photographed using {product}. Their agent has also already sent a rate card.',
    when: [atLeast('liveProducts', 1), atLeast('repConsumer', 40)], product: 'best',
    choices: [
      ch('Take the free mention', 'Awareness of {product} {awareness:0.2}; consumer reputation {rep:-2}.', [prod('subject', { awareness: 0.2 }), rep('consumer', -2)]),
      ch('Sign a full deal', 'Cash -4 weeks of revenue; awareness {awareness:0.4}, freshness +0.2.', [rev(-4), prod('subject', { awareness: 0.4, fresh: 0.2 })]),
      ch('Decline to protect the brand', 'Freshness of {product} -0.1; consumer brand +0.05 for 52 weeks.', [prod('subject', { fresh: -0.1 }), madd('brandConsumer', 0.05, 52)]),
    ],
  }),
  ev({
    id: 'trade_show', title: 'The Big Trade Show', category: 'market', tone: 'good', mode: 'random', cooldown: 52, chance: 0.0025,
    text: 'The industry gathers in a convention hall for a week of badges, demos and bad coffee. Your competitors have booked the big booths.',
    when: [era(1, 3), atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Small booth', 'Cash {cash:-5000}; awareness of {product} {awareness:0.08}.', [flat(-5_000), prod('subject', { awareness: 0.08 })]),
      ch('Flagship booth', 'Cash {cash:-20000}, burnout {burnout:6} for all staff; awareness {awareness:0.2}.', [flat(-20_000), staff('all', 'burnout', 6), prod('subject', { awareness: 0.2 })]),
      ch('Skip it and mail out demos', 'Consumer reputation {rep:-1}; awareness {awareness:0.04}.', [rep('consumer', -1), prod('subject', { awareness: 0.04 })]),
    ],
  }),
  ev({
    id: 'enterprise_rfp', title: 'A Big Buyer Issues a Tender', category: 'market', tone: 'good', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'A large customer is replacing its systems and has sent a 90-page request for proposals. They require answers to all of it.',
    when: [atLeast('liveProducts', 1), atLeast('repEnterprise', 30)],
    choices: [
      ch('Bid aggressively', 'Cash +4 weeks of revenue; tech debt +0.05 from the custom work.', [rev(4), debt(0.05)]),
      ch('Write a custom proposal', 'Cash -3 weeks of revenue; 50% chance of a big win (cash +10 weeks, enterprise reputation {rep:6}), else enterprise reputation {rep:-1}.',
        [rev(-3), roll(0.5, [rev(10), rep('enterprise', 6)], [rep('enterprise', -1)], { stat: 'repEnterprise', per: 0.005 })]),
      ch('Pass', 'Enterprise reputation {rep:-1}; morale {morale:-1}.', [rep('enterprise', -1), morale(-1)]),
    ],
  }),
  ev({
    id: 'government_contract', title: 'A Ministry Wants Your Software', category: 'market', tone: 'mixed', mode: 'random', cooldown: 104, chance: 0.002,
    text: 'A government department has a budget, a deadline and a procurement form with a section on "intellectual property assignment".',
    when: [era(2), atLeast('liveProducts', 1), atLeast('repEnterprise', 40)],
    choices: [
      ch('Accept standard terms', 'Cash +10 weeks of revenue; tech debt +0.1 from compliance work.', [rev(10), debt(0.1)]),
      ch('Negotiate to keep your IP', 'Cash {cash:-30000} in legal fees; cash +4 weeks of revenue, enterprise reputation {rep:3}.', [flat(-30_000), rev(4), rep('enterprise', 3)]),
      ch('Decline', 'Morale {morale:-3} for all staff; consumer reputation {rep:2}.', [staff('all', 'morale', -3), rep('consumer', 2)]),
    ],
  }),
  ev({
    id: 'standards_war', title: 'Two Standards Enter, One Leaves', category: 'market', tone: 'mixed', mode: 'random', cooldown: 104, chance: 0.003,
    text: 'The industry cannot agree whether the next connector, format or protocol should be open or proprietary, and each camp has a logo.',
    when: [era(2, 4), atLeast('liveProducts', 1)],
    choices: [
      ch('Join the consortium', 'Cash -2 weeks of revenue; network effects {mul:1.1} for 52 weeks.', [rev(-2), mmul('networkEffect', 1.1, 52)]),
      ch('Push your own standard', 'Cash -8 weeks of burn; 40% chance of success (network effects {mul:1.3} for 104 weeks), else your best product loses 15% of users and consumer reputation {rep:-3}.',
        [burn(-8), roll(0.4, [mmul('networkEffect', 1.3, 104)], [prod('best', { users: -0.15 }), rep('consumer', -3)], { stat: 'repConsumer', per: 0.004 })]),
      ch('Stay neutral', 'Network effects {mul:0.9} for 52 weeks.', [mmul('networkEffect', 0.9, 52)]),
    ],
  }),
  ev({
    id: 'platform_policy_change', title: 'The Platform Changes Its Rules', category: 'market', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.004,
    text: '{rival} has updated the terms for {product}: new fees, new review rules and a policy document nobody can quite parse.',
    when: [atLeast('hostedOnRivals', 1)], product: 'hostedOnRival', rival: 'host',
    choices: [
      ch('Comply', 'Cash -4 weeks of revenue; marketing {mul:0.9} for 26 weeks.', [rev(-4), mmul('marketingEff', 0.9, 26)]),
      ch('Appeal publicly', '{rival} resents it (grudge +10); 40% chance of a reversal, else users of {product} {users:-0.15}.',
        [rivalFx('subject', { grudge: 10 }), roll(0.4, [], [prod('subject', { users: -0.15 })])]),
      ch('Leave the platform', 'Users of {product} {users:-0.3}; software research +3 weeks.', [prod('subject', { users: -0.3 }), rp('software', 3)]),
    ],
  }),
  ev({
    id: 'app_store_feature', title: 'Featured on the Front Page', category: 'market', tone: 'good', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'The marketplace editors have picked {product} for the front page. This is the good kind of surprise, and the load testing is not done.',
    when: [era(4), live('mobile_app')], product: 'best',
    choices: [
      ch('Accept as-is', 'Awareness of {product} {awareness:0.3}, users {users:0.1}; outages {mul:1.3} as likely for 8 weeks.', [prod('subject', { awareness: 0.3, users: 0.1 }), mmul('outageChance', 1.3, 8)]),
      ch('Prepare for the surge', 'Cash -3 weeks of revenue; awareness {awareness:0.3}, users {users:0.2}.', [rev(-3), prod('subject', { awareness: 0.3, users: 0.2 })]),
      ch('Negotiate exclusivity', 'Awareness {awareness:0.4}; platform attraction {mul:0.9} for 52 weeks.', [prod('subject', { awareness: 0.4 }), mmul('platformAttract', 0.9, 52)]),
    ],
  }),
  ev({
    id: 'influencer_backlash', title: 'The Internet Is Angry', category: 'market', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.002,
    text: 'A well-followed account has turned a minor product decision into a movement. The hashtag has a mascot.',
    when: [era(4), atLeast('usersLog', 3)],
    choices: [
      ch('Ignore it', 'Consumer reputation {rep:-5}.', [rep('consumer', -5)]),
      ch('Apologize publicly', 'Morale {morale:-2}; consumer reputation {rep:-1}.', [morale(-2), rep('consumer', -1)]),
      ch('Launch a counter-campaign', 'Cash -4 weeks of revenue, consumer reputation {rep:-3}; marketing {mul:1.1} for 13 weeks.', [rev(-4), rep('consumer', -3), mmul('marketingEff', 1.1, 13)]),
    ],
  }),
  ev({
    id: 'distribution_deal', title: 'A Retail Chain Wants You', category: 'market', tone: 'good', mode: 'random', cooldown: 78, chance: 0.003,
    text: 'A large retailer wants to stock {product} on every shelf, in exchange for terms its lawyers describe as "standard".',
    when: [atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Take the exclusive', 'Users of {product} {users:0.15}; price sensitivity {mul:1.15} for 52 weeks.', [prod('subject', { users: 0.15 }), mmul('priceSensitivity', 1.15, 52)]),
      ch('Non-exclusive deal', 'Cash -2 weeks of revenue in slotting fees; users {users:0.08}.', [rev(-2), prod('subject', { users: 0.08 })]),
      ch('Decline', 'Investor reputation {rep:-2} for ignoring growth.', [rep('investor', -2)]),
    ],
  }),
  ev({
    id: 'user_revolt', title: 'Users Revolt Over a Change', category: 'market', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.002,
    text: 'The last update to {product} moved a button people used every day. Customers are discussing this at length, and not kindly.',
    when: [atLeast('usersLog', 3)], product: 'best',
    choices: [
      ch('Stand firm', 'Users of {product} {users:-0.1}, consumer reputation {rep:-4}.', [prod('subject', { users: -0.1 }), rep('consumer', -4)]),
      ch('Roll it back', 'Tech debt +0.1; freshness of {product} -0.2; consumer reputation {rep:2}.', [debt(0.1), prod('subject', { fresh: -0.2 }), rep('consumer', 2)]),
      ch('Offer a compromise', 'Cash -2 weeks of revenue; burnout {burnout:4} for all staff.', [rev(-2), staff('all', 'burnout', 4)]),
    ],
  }),
];
