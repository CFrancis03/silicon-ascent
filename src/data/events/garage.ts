// Garage-era events (era 1-2, 1978-1983): computer clubs, hobby magazines, mail order, landlords and bank managers.
// They exist so the first two years do not replay the same four events (play-test F23). Magnitudes match the other
// era-1 events; amounts are 1978 dollars (scaled by era at resolve time). Every choice carries a real cost.
// Chances were halved in the M25 balance pass (bad ones a little more) so the set adds variety without adding
// ~50% more random events (and twice the bad ones) to years 1–2; see reports/balance-log.md "M25".
import type { EventDef } from '../../sim/types/content';
import {
  atLeast, atMost, ch, debt, era, ev, flat, mmul, morale, prod, rep, rev, rivalFx, roll, salary, staff, lose, rp,
} from './helpers';

/** M28 B8: garage events need a garage: the first two eras, still private, and a small team. */
const GARAGE = [era(1, 2), atMost('isPublic', 0), atMost('staff', 25)];

export const garageEvents: EventDef[] = [
  ev({
    id: 'computer_club_demo', title: 'The Computer Club Wants a Demo', category: 'market', tone: 'good', mode: 'random', cooldown: 52, chance: 0.001,
    text: 'The local hobbyist computer club meets in a church hall on Thursdays, and its newsletter reaches every tinkerer in three counties. They have asked you to bring {product}.',
    when: [...GARAGE, atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Give a proper talk', 'Cash {cash:-3000} for handouts; burnout {burnout:3} for all staff; awareness of {product} {awareness:0.12}.', [flat(-3_000), staff('all', 'burnout', 3), prod('subject', { awareness: 0.12 })]),
      ch('Lend them a unit', 'Quality of {product} -1 (a worn demo unit gets a bad name); awareness {awareness:0.08}, users {users:0.04}.', [prod('subject', { quality: -1, awareness: 0.08, users: 0.04 })]),
      ch('Send a flyer and stay home', 'Consumer reputation {rep:-1}; awareness {awareness:0.03}.', [rep('consumer', -1), prod('subject', { awareness: 0.03 })]),
    ],
  }),
  ev({
    id: 'magazine_review', title: 'A Hobby Magazine Wants to Review You', category: 'market', tone: 'mixed', mode: 'random', cooldown: 52, chance: 0.0012,
    text: 'The editor of a monthly hobby magazine will print four pages on {product}, if a working sample arrives before the deadline. Nobody says what the verdict will be.',
    when: [...GARAGE, atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Hand-pick a polished sample', 'Cash {cash:-4000}; burnout {burnout:4} for all staff; awareness of {product} {awareness:0.18}.', [flat(-4_000), staff('all', 'burnout', 4), prod('subject', { awareness: 0.18 })]),
      ch('Send a stock unit and take your chances', '55% chance of a rave (awareness {awareness:0.2}, consumer reputation {rep:2}), otherwise a lukewarm piece (awareness {awareness:-0.08}, consumer reputation {rep:-2}).',
        [roll(0.55, [prod('subject', { awareness: 0.2 }), rep('consumer', 2)], [prod('subject', { awareness: -0.08 }), rep('consumer', -2)], { stat: 'repConsumer', per: 0.004 })]),
      ch('Buy a full-page advertisement instead', 'Cash -2 weeks of revenue and {cash:-2000}; awareness {awareness:0.1}; consumer reputation {rep:-1} as readers spot the trade.', [rev(-2), flat(-2_000), prod('subject', { awareness: 0.1 }), rep('consumer', -1)]),
    ],
  }),
  ev({
    id: 'mail_order_offer', title: 'A Mail-Order House Offers a Catalog Slot', category: 'market', tone: 'good', mode: 'random', cooldown: 78, chance: 0.0009,
    text: 'A mail-order outfit that ships boxes of hobby electronics across the country will list {product} on a full catalog page, on terms printed in very small type.',
    when: [...GARAGE, atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Take the catalog page', 'Users of {product} {users:0.1}; price sensitivity {mul:1.1} for 52 weeks as buyers compare catalogs.', [prod('subject', { users: 0.1 }), mmul('priceSensitivity', 1.1, 52)]),
      ch('Take a quarter page, pay for a coupon', 'Cash -2 weeks of revenue and {cash:-1000}; awareness {awareness:0.1}, users {users:0.04}.', [rev(-2), flat(-1_000), prod('subject', { awareness: 0.1, users: 0.04 })]),
      ch('Keep selling direct', 'Investor reputation {rep:-1} for turning down reach.', [rep('investor', -1)]),
    ],
  }),
  ev({
    id: 'user_group_schematics', title: 'The User Group Asks for Your Schematics', category: 'market', tone: 'mixed', mode: 'random', cooldown: 78, chance: 0.0009,
    text: 'Owners of {product} have formed a user group, swapped modifications by post, and now politely request the full documentation. Rivals read the same newsletter.',
    when: [...GARAGE, atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Publish everything', 'Consumer reputation {rep:3}; rivals copy your work {mul:1.25} faster for 26 weeks.', [rep('consumer', 3), mmul('rivalCopySpeed', 1.25, 26)]),
      ch('Share the manual, keep the schematics', 'Cash {cash:-2000} for printing; consumer reputation {rep:1}.', [flat(-2_000), rep('consumer', 1)]),
      ch('Politely refuse', 'Consumer reputation {rep:-3}; freshness of {product} -0.1 as the modding scene moves on.', [rep('consumer', -3), prod('subject', { fresh: -0.1 })]),
    ],
  }),
  ev({
    id: 'big_retailer_buyer', title: 'A Department Store Buyer Takes a Look', category: 'market', tone: 'mixed', mode: 'random', cooldown: 104, chance: 0.0008,
    text: 'A buyer from a national department store wanders through a trade table, picks up {product}, and asks how many you could deliver by autumn. Your answer will be remembered.',
    when: [...GARAGE, atLeast('liveProducts', 1), atLeast('staff', 2)], product: 'best',
    choices: [
      ch('Promise the full order', 'Burnout {burnout:6} for all staff; tech debt +0.05 from rushed work; users of {product} {users:0.12}.', [staff('all', 'burnout', 6), debt(0.05), prod('subject', { users: 0.12 })]),
      ch('Offer a small trial order', 'Cash -1 week of revenue; users {users:0.05}, awareness {awareness:0.05}.', [rev(-1), prod('subject', { users: 0.05, awareness: 0.05 })]),
      ch('Say you are not ready', 'Investor reputation {rep:-2}; consumer reputation {rep:1} for not over-promising.', [rep('investor', -2), rep('consumer', 1)]),
    ],
  }),
  ev({
    id: 'engineer_outside_offer', title: 'A Key Engineer Has an Offer Elsewhere', category: 'people', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.0015,
    text: '{employee} left a job advertisement from a big minicomputer firm on the bench, circled in pencil. Nobody has asked about it yet.',
    when: [...GARAGE, atLeast('staff', 3)], employee: 'best',
    choices: [
      ch('Match the offer', 'Their salary +25%; loyalty +25.', [salary('subject', 1.25), staff('subject', 'loyalty', 25)]),
      ch('Offer a bigger role instead', 'Cash {cash:-4000} for a better bench and tools; loyalty +20; morale {morale:-1} as others notice.', [flat(-4_000), staff('subject', 'loyalty', 20), morale(-1)]),
      ch('Wish them well', '{employee} leaves; hardware research -2 weeks.', [lose('subject'), rp('hardware', -2)]),
    ],
  }),
  ev({
    id: 'landlord_power_bill', title: 'The Landlord Has Seen the Power Bill', category: 'ops', tone: 'bad', mode: 'random', cooldown: 104, chance: 0.0009,
    text: 'The premises were rented as "storage". The landlord has now noticed the soldering smoke, the cars parked on the lawn and a power meter that spins like a top.',
    when: [...GARAGE, atLeast('staff', 2)],
    choices: [
      ch('Pay the surcharge', 'Cash {cash:-6000}.', [flat(-6_000)]),
      ch('Move the bench to a friend\'s barn', 'Cash {cash:-2000}; morale {morale:-2}; development speed {mul:0.9} for 8 weeks during the move.', [flat(-2_000), morale(-2), mmul('devSpeed', 0.9, 8)]),
      ch('Sign a proper lease', 'Cash {cash:-10000} now; morale {morale:1}; staff costs {mul:1.03} for 52 weeks (rent in disguise).', [flat(-10_000), morale(1), mmul('salaryCost', 1.03, 52)]),
    ],
  }),
  ev({
    id: 'bank_manager_visit', title: 'The Bank Manager Wants a Word', category: 'finance', tone: 'bad', mode: 'random', cooldown: 104, chance: 0.0009,
    text: 'The manager of the branch that holds your equipment loan has asked to "see the premises". He arrives in a three-piece suit and keeps looking at the extension cords.',
    when: [...GARAGE, atLeast('staff', 2)],
    choices: [
      ch('Pay down part of the loan', 'Cash {cash:-8000}; investor reputation {rep:1}.', [flat(-8_000), rep('investor', 1)]),
      ch('Show him the order book', 'Cash {cash:-1000} for lunch; 55% chance he is impressed (investor reputation {rep:3}), otherwise he tightens terms (interest costs {mul:1.15} for 26 weeks).',
        [flat(-1_000), roll(0.55, [rep('investor', 3)], [mmul('interestRate', 1.15, 26)], { stat: 'repInvestor', per: 0.004 })]),
      ch('Ask for an extension', 'Interest costs {mul:1.1} for 26 weeks; investor reputation {rep:-1}.', [mmul('interestRate', 1.1, 26), rep('investor', -1)]),
    ],
  }),
  ev({
    id: 'pirated_copies', title: 'Copies of Your Work Turn Up at the Swap Meet', category: 'legal', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.0009,
    text: 'A friend reports a table at the weekend swap meet selling duplicated copies of {product} for half your price. The quality is poor, and customers will blame you for it.',
    when: [...GARAGE, atLeast('liveProducts', 1)], product: 'best',
    choices: [
      ch('Send a stern letter', 'Cash {cash:-2000} for the lawyer; consumer reputation {rep:-1}; awareness of {product} {awareness:0.04}.', [flat(-2_000), rep('consumer', -1), prod('subject', { awareness: 0.04 })]),
      ch('Add copy protection', 'Tech debt +0.05; development speed {mul:0.9} for 8 weeks; users of {product} {users:-0.03} as honest customers grumble.', [debt(0.05), mmul('devSpeed', 0.9, 8), prod('subject', { users: -0.03 })]),
      ch('Treat it as free advertising', 'Cash -1 week of revenue; awareness {awareness:0.12}.', [rev(-1), prod('subject', { awareness: 0.12 })]),
    ],
  }),
  ev({
    id: 'chip_price_drop', title: 'The Chip Makers Cut Their Prices', category: 'ops', tone: 'good', mode: 'random', cooldown: 104, chance: 0.0009,
    text: 'A glut of memory and logic chips has distributors slashing their list prices, and a sales rep is on the phone offering a bulk deal that expires on Friday.',
    when: [...GARAGE, atLeast('liveHardware', 1)],
    choices: [
      ch('Stock up for a year', 'Cash {cash:-8000} tied up in parts; unit cost {mul:0.9} for 26 weeks.', [flat(-8_000), mmul('unitCost', 0.9, 26)]),
      ch('Pass the saving to customers', 'Cash -1 week of revenue; users of your best product {users:0.05}.', [rev(-1), prod('best', { users: 0.05 })]),
      ch('Buy only what you need', 'Investor reputation {rep:-1}; unit cost {mul:0.95} for 13 weeks.', [rep('investor', -1), mmul('unitCost', 0.95, 13)]),
    ],
  }),
  ev({
    id: 'local_paper_story', title: 'The Local Paper Sends a Reporter', category: 'market', tone: 'mixed', mode: 'random', cooldown: 78, chance: 0.001,
    text: 'A reporter from the town newspaper heard about the "little computer company" on the edge of town and would like a photograph, a quote and, if possible, a punchline.',
    when: [...GARAGE, atLeast('staff', 2)],
    choices: [
      ch('Let them in', 'Consumer reputation {rep:3}; burnout {burnout:3} for all staff from the interruptions.', [rep('consumer', 3), staff('all', 'burnout', 3)]),
      ch('Talk up the big plans', 'Investor reputation {rep:3}; 40% chance the quote backfires (consumer reputation {rep:-4}).', [rep('investor', 3), roll(0.4, [rep('consumer', -4)], [])]),
      ch('Say nothing', 'Morale {morale:-1}; rivals get the column inches (grudge +2 for your closest rival).', [morale(-1), rivalFx('strongest', { grudge: 2 })]),
    ],
  }),
];
