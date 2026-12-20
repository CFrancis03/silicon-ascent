// Era-anchored and macro-cycle events (docs/specs/events-eras.md §9). Anchored events fire inside a window; the
// dawn/macro ones are gated by `eraStarted` / `macro` conditions, so their weekly chance is 1 inside that window.
import type { EventDef } from '../../sim/types/content';
import {
  atLeast, board, burn, ch, data, debt, era, eraStarted, ev, flat, layoff, macroStarted, madd, mmul, morale, rep, rev, rivalFx,
  roll, rp, sentiment, target, equity, worth, year, NO_ROUND_BAN,
} from './helpers';

const dawn = (n: 2 | 3 | 4 | 5 | 6, title: string, text: string): EventDef =>
  ev({
    id: `era${n}_dawn`, title, text, category: 'era', tone: 'mixed', major: true, mode: 'anchored', once: true, chance: 1,
    when: [eraStarted(n, 4)],
    choices: [
      ch('Stay the course', 'Your current line ages faster: obsolescence {mul:1.15} for 52 weeks.', [mmul('obsolescence', 1.15, 52)]),
      ch('Retool for the new era', 'Cash -6 weeks of burn, +0.15 tech debt; development {mul:1.1} for 52 weeks.',
        [burn(-6), debt(0.15), mmul('devSpeed', 1.1, 52)]),
      ch('Rebrand around the new era', 'Cash {cash:-20000}, consumer reputation {rep:4}; marketing {mul:1.1} for 26 weeks.',
        [flat(-20_000), rep('consumer', 4), mmul('marketingEff', 1.1, 26)]),
    ],
  });

export const worldEvents: EventDef[] = [
  dawn(2, 'The Beige Box Arrives', 'Personal computers stop being hobbies: dealers, magazines and office managers all want one, and the garage tinkerers are suddenly competing with catalogues.'),
  dawn(3, 'Everything Gets a Modem', 'A document format that anyone can link to turns the phone line into a marketplace, and every board meeting now has the word "online" in it.'),
  dawn(4, 'The Phone Eats the Desktop', 'Touchscreens, app marketplaces and always-on networks reshuffle what a computer is, and who gets to sit between the maker and the customer.'),
  dawn(5, 'Compute by the Hour', 'Racks of rented machines replace closets of owned ones, and everything your customers touch now logs something about them.'),
  dawn(6, 'The Machines Start Reasoning', 'Systems that write code, answer questions and drive vehicles move from demos to invoices, and the power bill of a frontier lab starts to look like a small country.'),

  ev({
    id: 'dotcom_mania', title: 'The Domain Name Gold Rush',
    text: 'Investors are funding any company with a web address and a slide deck. Your competitors are raising at absurd valuations and hiring faster than they can seat people.',
    category: 'macro', tone: 'mixed', major: true, mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('bubble', 'dotcom')],
    choices: [
      ch('Stay disciplined', 'Investors read caution as lack of ambition: investor reputation {rep:-3}.', [rep('investor', -3)]),
      // M30 D8: 5% at 0.8 of the bubble valuation.
      ch('Raise a bubble round', 'Cash {value:0.04} at today\'s bubble valuation, founder equity {equity:-0.05}; the board expects 2.5x revenue within two years.',
        [worth(0.04), equity(-0.05), target(2.5, 104)], NO_ROUND_BAN),
      ch('Spend on growth', 'Cash -8 weeks of burn; marketing {mul:1.2} for 52 weeks.', [burn(-8), mmul('marketingEff', 1.2, 52)]),
    ],
  }),
  ev({
    id: 'dotcom_crash', title: 'The Bubble Bursts',
    text: 'The index has lost half its value in a quarter. Venture funds stop returning calls, and the companies that had no revenue are discovering what that means.',
    category: 'macro', tone: 'bad', major: true, mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('recession', 'dotcom')],
    choices: [
      ch('Hold course', 'Board pressure {board:15} and staff worry about the future: morale {morale:-3}.', [board(15), morale(-3)]),
      ch('Cut deep', 'Lay off the weakest 20% of staff; investors approve: investor reputation {rep:3}.', [layoff(0.2), rep('investor', 3)]),
      // M30 D8: 6% at 0.6 of the crashed valuation.
      ch('Take a bridge round', 'Cash {value:0.036}, founder equity {equity:-0.06}, investor reputation {rep:-5}.', [worth(0.036), equity(-0.06), rep('investor', -5)], NO_ROUND_BAN),
    ],
  }),
  ev({
    id: 'credit_crunch', title: 'Lenders Stop Lending',
    text: 'A banking panic freezes credit across the economy. Customers delay purchases and every refinancing conversation begins with a long silence.',
    category: 'macro', tone: 'bad', major: true, mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('recession', 'creditCrunch')],
    choices: [
      ch('Ride it out', 'Board pressure {board:10}, morale {morale:-2}.', [board(10), morale(-2)]),
      ch('Cut costs', 'Lay off the weakest 10% of staff.', [layoff(0.1)]),
      ch('Buy distressed teams', 'Cash -26 weeks of burn; research +8 weeks across all disciplines.', [burn(-26), rp('all', 8)]),
    ],
  }),
  ev({
    id: 'privacy_regulation', title: 'The Data Protection Act',
    text: 'Lawmakers finally write down what a company may do with other people\'s data. Your compliance lawyers have been rereading your storage policy with expressions you do not like.',
    category: 'legal', tone: 'bad', major: true, mode: 'anchored', once: true, chance: 0.05, forceYear: 2018,
    when: [era(4), year(2016, 2018), atLeast('dataLog', 3)],
    choices: [
      ch('Minimal compliance', 'Data liability +25; privacy incidents {mul:1.3} as likely for 104 weeks.', [data(0, 25), mmul('privacyRisk', 1.3, 104)]),
      ch('Full compliance', 'Cash -13 weeks of burn, 30% of stored data deleted; enterprise reputation {rep:4}.',
        [burn(-13), data(-0.3, 0), rep('enterprise', 4)]),
      ch('Lobby against it', 'Cash {cash:-50000}, consumer reputation {rep:-5}; a coin flip for friendlier rules (data gain {mul:1.1} for 104 weeks) or +20 liability.',
        [flat(-50_000), rep('consumer', -5), roll(0.5, [mmul('dataGain', 1.1, 104)], [data(0, 20)])]),
    ],
  }),
  ev({
    id: 'crypto_mania', title: 'Everyone Is Launching a Token',
    text: 'Retail investors are buying digital coins backed by white papers. A founder you used to respect has renamed their company after a ledger.',
    category: 'macro', tone: 'mixed', mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('bubble', 'crypto')],
    choices: [
      ch('Ignore the hype', 'Investors wonder whether you are paying attention: investor reputation {rep:-2}.', [rep('investor', -2)]),
      ch('Launch a token', 'Cash +4 weeks of revenue, consumer reputation {rep:-6}, data liability +10 (regulators notice).',
        [rev(4), rep('consumer', -6), data(0, 10)]),
      ch('Blockchain pivot', 'Tech debt +0.2; marketing {mul:1.2} for 52 weeks.', [debt(0.2), mmul('marketingEff', 1.2, 52)]),
    ],
  }),
  ev({
    id: 'crypto_winter', title: 'The Token Bubble Deflates',
    text: 'The coins that were going to replace money have lost nine tenths of their value, and the conference sponsorship money has gone with them.',
    category: 'macro', tone: 'bad', mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('recession', 'crypto')],
    choices: [
      ch('Hold position', 'Board pressure {board:5}, market sentiment x0.9.', [board(5), sentiment(0.9)]),
      ch('Cut the speculative bets', 'Lay off the weakest 10% of staff.', [layoff(0.1)]),
      ch('Pivot to AI', 'Cash -8 weeks of burn; data research +6 weeks.', [burn(-8), rp('data', 6)]),
    ],
  }),
  ev({
    id: 'ai_boom_mania', title: 'Everyone Has a Model Now',
    text: 'Every pitch deck has a language model on page two. Capital is cheap, GPUs are scarce and your best researchers are fielding calls from people who say "frontier" a lot.',
    category: 'macro', tone: 'mixed', major: true, mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('bubble', 'aiBoom')],
    choices: [
      ch('Stay the course', 'Investors want a story: investor reputation {rep:-2}.', [rep('investor', -2)]),
      // M30 D8: 5% at 0.8 of the boom valuation.
      ch('Raise at the peak', 'Cash {value:0.04} at today\'s valuation, founder equity {equity:-0.05}; the board expects 2x revenue within two years.',
        [worth(0.04), equity(-0.05), target(2, 104)], NO_ROUND_BAN),
      ch('Race for compute', 'Cash -10 weeks of burn; data research +6 weeks, development {mul:1.1} for 52 weeks.',
        [burn(-10), rp('data', 6), mmul('devSpeed', 1.1, 52)]),
    ],
  }),
  ev({
    id: 'ai_bust', title: 'The Model Bubble Pops',
    text: 'A flagship model launch underwhelms and the market remembers that revenue is a number. Three well-funded labs announce "strategic reviews" in the same week.',
    category: 'macro', tone: 'bad', major: true, mode: 'anchored', once: true, chance: 1,
    when: [macroStarted('recession', 'aiBoom')],
    choices: [
      ch('Hold the line', 'Board pressure {board:8}, market sentiment x0.9.', [board(8), sentiment(0.9)]),
      ch('Trim the lab', 'Lay off the weakest 10% of staff; investor reputation {rep:2}.', [layoff(0.1), rep('investor', 2)]),
      ch('Acqui-hire the casualties', 'Cash -20 weeks of burn; research +6 weeks across all disciplines.', [burn(-20), rp('all', 6)]),
    ],
  }),
  ev({
    id: 'recession_hits', title: 'The Economy Turns',
    text: 'Orders slow, budgets freeze and your customers start asking about payment terms. Nobody can say how long it will last.',
    category: 'macro', tone: 'bad', major: true, mode: 'anchored', chance: 1, cooldown: 52,
    when: [macroStarted('recession', null)],
    choices: [
      ch('Hold steady', 'Board pressure {board:10}, morale {morale:-2}.', [board(10), morale(-2)]),
      ch('Cut costs', 'Lay off the weakest 12% of staff.', [layoff(0.12)]),
      // M30 D8: 4% at 0.6 of the recession valuation.
      ch('Raise a defensive round', 'Cash {value:0.024}, founder equity {equity:-0.04}, investor reputation {rep:-3}.', [worth(0.024), equity(-0.04), rep('investor', -3)], NO_ROUND_BAN),
    ],
  }),
  ev({
    id: 'y2k_bug', title: 'The Two-Digit Year Problem',
    text: 'Programmers who saved two bytes a decade ago are now consultants at triple rates. Your own code stores the year as two digits, and the calendar is not negotiable.',
    category: 'ops', tone: 'bad', mode: 'anchored', once: true, chance: 0.04, forceYear: 1999,
    when: [era(3), year(1998, 1999)],
    choices: [
      ch('Hope for the best', 'Tech debt +0.1; 35% chance of a visible failure (consumer reputation {rep:-6}, cash -4 weeks of revenue).',
        [debt(0.1), roll(0.35, [rep('consumer', -6), rev(-4)], [])]),
      ch('Audit every line', 'Cash -8 weeks of burn; software research -3 weeks while the team reads old code.', [burn(-8), rp('software', -3)]),
      ch('Hire contractors', 'Cash -6 weeks of revenue; enterprise reputation {rep:2}.', [rev(-6), rep('enterprise', 2)]),
    ],
  }),
  ev({
    id: 'open_source_wave', title: 'Free Software Gets Good',
    text: 'Volunteer projects now ship tools that are good enough, and free. Your customers have started asking why they should pay for what a mailing list gives away.',
    category: 'market', tone: 'mixed', mode: 'anchored', once: true, chance: 0.03, forceYear: 2001,
    when: [era(3), year(1998, 2001)],
    choices: [
      ch('Ignore it', 'Customers get pickier about price: price sensitivity {mul:1.15} for 52 weeks.', [mmul('priceSensitivity', 1.15, 52)]),
      ch('Embrace it', 'Consumer reputation {rep:3}, but your rivals learn from your openness (they gain a technology).',
        [rep('consumer', 3), rivalFx('all', { tech: 1 })]),
      ch('Defend with licensing', 'Cash {cash:-30000} on lawyers, consumer reputation {rep:-3}; enterprise reputation {rep:2}.',
        [flat(-30_000), rep('consumer', -3), rep('enterprise', 2)]),
    ],
  }),
  ev({
    id: 'smartphone_shock', title: 'The Pocket Computer',
    text: 'A touchscreen phone with a real browser sells out in a weekend. Every product review in your category now includes the sentence "but on a phone".',
    category: 'market', tone: 'mixed', mode: 'anchored', once: true, chance: 0.03, forceYear: 2009,
    when: [era(4), year(2007, 2009)],
    choices: [
      ch('Wait and see', 'Your line looks dated: obsolescence {mul:1.2} for 52 weeks.', [mmul('obsolescence', 1.2, 52)]),
      ch('Pivot to mobile', 'Cash -10 weeks of burn, tech debt +0.2; software research +4 weeks.', [burn(-10), debt(0.2), rp('software', 4)]),
      ch('Partner with a platform', 'Platform terms cost you: platform attraction {mul:0.9} for 52 weeks; marketing {mul:1.1} for 52 weeks.',
        [mmul('platformAttract', 0.9, 52), mmul('marketingEff', 1.1, 52)]),
    ],
  }),
  ev({
    id: 'remote_work_shift', title: 'The Office Empties',
    text: 'A public health emergency sends everyone home. Some staff love the commute-free life; others have not seen a colleague in months.',
    category: 'people', tone: 'mixed', mode: 'anchored', once: true, chance: 0.05, forceYear: 2021,
    when: [era(5), year(2020, 2021)],
    choices: [
      ch('Insist on the office', 'Quit rates {mul:1.2} for 52 weeks, morale {morale:-2}.', [mmul('quitChance', 1.2, 52), morale(-2)]),
      ch('Go fully remote', 'Rent costs {mul:0.85} for 104 weeks, but culture frays: morale target -2 for 104 weeks.',
        [mmul('rentCost', 0.85, 104), madd('moraleTarget', -2, 104)]),
      ch('Hybrid with stipends', 'Cash -4 weeks of burn; burnout builds as the lines blur (+6 all staff).',
        [burn(-4), { kind: 'staff', who: 'all', field: 'burnout', delta: 6 }]),
    ],
  }),
  ev({
    id: 'chip_export_controls', title: 'Export Controls on Accelerators',
    text: 'Governments restrict the sale of the fastest AI chips across borders. Your procurement team now needs a lawyer and a geography lesson.',
    category: 'legal', tone: 'bad', mode: 'anchored', once: true, chance: 0.03, forceYear: 2028,
    when: [era(6), year(2023, 2028)],
    choices: [
      ch('Comply and absorb it', 'Unit costs {mul:1.2} for 52 weeks.', [mmul('unitCost', 1.2, 52)]),
      ch('Stockpile hardware', 'Cash -12 weeks of burn; compute costs {mul:0.9} for 52 weeks.', [burn(-12), mmul('computeCost', 0.9, 52)]),
      ch('Redesign around the limits', 'Hardware research -4 weeks; development {mul:1.1} for 52 weeks.', [rp('hardware', -4), mmul('devSpeed', 1.1, 52)]),
    ],
  }),
  ev({
    id: 'ai_safety_act', title: 'The Frontier Model Safety Act',
    text: 'Legislators require evaluations, incident reports and a named executive responsible for any system "of general capability". Your general counsel has bought a bigger whiteboard.',
    category: 'legal', tone: 'bad', mode: 'anchored', once: true, chance: 0.03, forceYear: 2030,
    when: [era(6), year(2025, 2030)],
    choices: [
      ch('Minimal compliance', 'Data liability +15; breaches {mul:1.2} as likely for 104 weeks.', [data(0, 15), mmul('breachChance', 1.2, 104)]),
      ch('Run a full safety program', 'Cash -10 weeks of burn, development {mul:0.9} for 52 weeks; enterprise reputation {rep:4}.',
        [burn(-10), mmul('devSpeed', 0.9, 52), rep('enterprise', 4)]),
      ch('Lobby for lighter rules', 'Cash {cash:-60000}, consumer reputation {rep:-4}; a coin flip for a lighter regime (research {mul:1.1} for 52 weeks) or +15 liability.',
        [flat(-60_000), rep('consumer', -4), roll(0.5, [mmul('rp.all', 1.1, 52)], [data(0, 15)])]),
    ],
  }),
];
