// Operations, security and supply events (random; docs/specs/events-eras.md §9).
import type { EventDef } from '../../sim/types/content';
import {
  atLeast, burn, ch, data, morale, debt, era, ev, flat, mmul, prod, rep, roll, rp, rev, staff,
} from './helpers';

export const opsEvents: EventDef[] = [
  ev({
    id: 'outage_major', title: 'Major Outage', category: 'ops', tone: 'bad', mode: 'random', cooldown: 26, chance: 0.002,
    text: 'Pagers are going off across the building: {product} has been down for hours and customers are ringing support to ask why it is down.',
    when: [atLeast('liveService', 1)], scale: { stat: 'debtRatio', k: 4, max: 8 }, mods: ['outageChance'], product: 'service',
    choices: [
      ch('Patch and pray', 'Users of {product} {users:-0.05}, consumer reputation {rep:-4}; outages {mul:1.3} as likely for 13 weeks.',
        [prod('subject', { users: -0.05 }), rep('consumer', -4), mmul('outageChance', 1.3, 13)]),
      ch('All hands on deck', 'Research -3 weeks across disciplines; burnout {burnout:10} for all staff.', [rp('all', -3), staff('all', 'burnout', 10)]),
      ch('Issue service credits', 'Cash -2 weeks of revenue; enterprise reputation {rep:-1}.', [rev(-2), rep('enterprise', -1)]),
    ],
  }),
  ev({
    id: 'outage_minor', title: 'Brief Service Blip', category: 'ops', tone: 'bad', mode: 'random', cooldown: 13, chance: 0.004,
    text: 'A misconfigured update takes {product} offline for an afternoon. Support is busy, but nobody is shouting yet.',
    when: [atLeast('liveService', 1)], scale: { stat: 'debtRatio', k: 2, max: 4 }, mods: ['outageChance'], product: 'service',
    choices: [
      ch('Wait it out', 'Consumer reputation {rep:-1}, users of {product} {users:-0.02}.', [rep('consumer', -1), prod('subject', { users: -0.02 })]),
      ch('Hotfix overnight', 'Burnout {burnout:5} for all staff, morale {morale:-1}.', [staff('all', 'burnout', 5), morale(-1)]),
      ch('Pay for failover capacity', 'Cash -1 week of revenue; outages {mul:0.85} as likely for 26 weeks.', [rev(-1), mmul('outageChance', 0.85, 26)]),
    ],
  }),
  ev({
    id: 'security_breach', title: 'Intruders in the Database', category: 'ops', tone: 'bad', major: true, mode: 'random', cooldown: 52, chance: 0.0015,
    text: 'An anonymous message claims your user table is for sale. Your security lead has not slept since reading it.',
    when: [atLeast('usersLog', 4)], scale: { stat: 'dataLog', k: 0.3, max: 3 }, mods: ['breachChance'],
    choices: [
      ch('Quietly fix it', 'Data liability +5; 40% chance it leaks anyway (consumer reputation {rep:-10}, liability +20).',
        [data(0, 5), roll(0.4, [rep('consumer', -10), data(0, 20)], [])]),
      ch('Disclose immediately', 'Consumer reputation {rep:-4}, cash -2 weeks of revenue.', [rep('consumer', -4), rev(-2)]),
      ch('Hire a security firm', 'Cash {cash:-40000}, networking research -2 weeks; breaches {mul:0.7} as likely for 52 weeks.',
        [flat(-40_000), rp('networking', -2), mmul('breachChance', 0.7, 52)]),
    ],
  }),
  ev({
    id: 'ransomware', title: 'Ransom Note on Every Screen', category: 'ops', tone: 'bad', major: true, mode: 'random', cooldown: 104, chance: 0.0012,
    text: 'Every workstation shows the same message and a countdown. Your backups are, you hope, somewhere else.',
    when: [era(4), atLeast('staff', 20)], mods: ['breachChance'],
    choices: [
      ch('Pay the ransom', 'Cash -10 weeks of burn; attackers return: breaches {mul:1.3} as likely for 52 weeks.', [burn(-10), mmul('breachChance', 1.3, 52)]),
      ch('Restore from backups', 'Research -6 weeks across disciplines; burnout {burnout:10} for all staff.', [rp('all', -6), staff('all', 'burnout', 10)]),
      ch('Negotiate and report', 'Coin flip: cash -4 weeks of burn, or -14 weeks of burn with consumer reputation {rep:-5}.',
        [roll(0.5, [burn(-4)], [burn(-14), rep('consumer', -5)])]),
    ],
  }),
  ev({
    id: 'data_leak', title: 'Misplaced Backup Tape', category: 'ops', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.0015,
    text: 'A contractor has left an unencrypted copy of customer records somewhere it should not be. It may be nothing. It may not.',
    when: [atLeast('dataLog', 2)], mods: ['breachChance'],
    choices: [
      ch('Say nothing', 'Data liability +15; 50% chance it surfaces (consumer reputation {rep:-8}).', [data(0, 15), roll(0.5, [rep('consumer', -8)], [])]),
      ch('Notify customers', 'Consumer reputation {rep:-3}, enterprise reputation {rep:-2}.', [rep('consumer', -3), rep('enterprise', -2)]),
      ch('Purge and audit', 'Cash -3 weeks of revenue; 15% of stored data deleted.', [rev(-3), data(-0.15, 0)]),
    ],
  }),
  ev({
    id: 'fab_fire', title: 'Fire at the Fabrication Plant', category: 'ops', tone: 'bad', mode: 'random', cooldown: 156, chance: 0.0008,
    text: 'The plant that makes your chips has lost a production hall to a fire. The supplier insists deliveries will resume "shortly".',
    when: [atLeast('liveHardware', 1)], product: 'hardware',
    choices: [
      ch('Absorb the shortfall', 'Unit costs {mul:1.25} for 26 weeks.', [mmul('unitCost', 1.25, 26)]),
      ch('Fly in parts from elsewhere', 'Cash -5 weeks of revenue.', [rev(-5)]),
      ch('Move to a new supplier', '{product} sales {users:-0.08} while you retool, but quality +2.', [prod('subject', { users: -0.08, quality: 2 })]),
    ],
  }),
  ev({
    id: 'legacy_code_crisis', title: 'Nobody Understands the Billing Module', category: 'ops', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'The engineer who wrote the core system left years ago and a customer needs a change that touches all of it. The comments just say "do not touch".',
    when: [atLeast('debtRatio', 1)], scale: { stat: 'debtRatio', k: 1, max: 4 },
    choices: [
      ch('Patch around it', 'Development {mul:0.85} for 26 weeks as workarounds pile up.', [mmul('devSpeed', 0.85, 26)]),
      ch('Freeze features for a rewrite', 'Development {mul:0.7} for 13 weeks; tech debt -0.3.', [mmul('devSpeed', 0.7, 13), debt(-0.3)]),
      ch('Hire rewrite contractors', 'Cash -10 weeks of burn; tech debt -0.2.', [burn(-10), debt(-0.2)]),
    ],
  }),
  ev({
    id: 'cloud_bill_shock', title: 'The Invoice Has a Comma in It', category: 'ops', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'Someone left a batch job running over a long weekend and the compute bill arrived with more digits than expected.',
    when: [atLeast('computeRented', 1)],
    choices: [
      ch('Pay it', 'Cash -6 weeks of burn.', [burn(-6)]),
      ch('Dispute the charges', 'Coin flip: cash -2 weeks of burn, or -8 weeks with compute prices {mul:1.1} for 26 weeks.',
        [roll(0.5, [burn(-2)], [burn(-8), mmul('computeCost', 1.1, 26)])]),
      ch('Optimize the workloads', 'Software research -3 weeks, tech debt +0.05; compute costs {mul:0.85} for 52 weeks.',
        [rp('software', -3), debt(0.05), mmul('computeCost', 0.85, 52)]),
    ],
  }),
  ev({
    id: 'compute_provider_down', title: 'Your Cloud Provider Is Down', category: 'ops', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.002,
    text: 'The datacenter that runs {product} has lost power and the status page is, itself, down.',
    when: [atLeast('computeRented', 1), atLeast('liveService', 1)], product: 'service',
    choices: [
      ch('Wait for the provider', 'Users of {product} {users:-0.04}, consumer reputation {rep:-2}.', [prod('subject', { users: -0.04 }), rep('consumer', -2)]),
      ch('Fail over to a second region', 'Cash -4 weeks of burn; networking research -2 weeks.', [burn(-4), rp('networking', -2)]),
      ch('Claim the SLA credits', 'Enterprise reputation {rep:-2}; cash +2 weeks of revenue.', [rep('enterprise', -2), rev(2)]),
    ],
  }),
  ev({
    id: 'critical_bug', title: 'Critical Bug in the Field', category: 'ops', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'A customer found a bug in {product} that eats their data. They have already told everyone they know.',
    when: [atLeast('liveProducts', 1)], scale: { stat: 'debtRatio', k: 2, max: 5 }, product: 'newest',
    choices: [
      ch('Fix it in the next release', 'Quality of {product} -3.', [prod('subject', { quality: -3 })]),
      ch('Emergency patch', 'Burnout {burnout:6} for all staff, cash -1 week of revenue.', [staff('all', 'burnout', 6), rev(-1)]),
      ch('Recall and reship', 'Users of {product} {users:-0.1}, consumer reputation {rep:-2}; quality +4.', [prod('subject', { users: -0.1, quality: 4 }), rep('consumer', -2)]),
    ],
  }),
  ev({
    id: 'bug_bounty_report', title: 'A Stranger Found a Hole', category: 'ops', tone: 'mixed', mode: 'random', cooldown: 52, chance: 0.002,
    text: 'A security researcher politely describes how they could read your customers\' files, and asks what you plan to do about it.',
    when: [era(3), atLeast('liveProducts', 1)], mods: ['breachChance'],
    choices: [
      ch('Patch quietly', 'Breaches {mul:1.15} as likely for 26 weeks (the researcher is not thrilled).', [mmul('breachChance', 1.15, 26)]),
      ch('Pay a bounty', 'Cash {cash:-10000}; breaches {mul:0.8} as likely for 52 weeks.', [flat(-10_000), mmul('breachChance', 0.8, 52)]),
      ch('Hire the researcher', 'Cash {cash:-25000}; networking research +3 weeks.', [flat(-25_000), rp('networking', 3)]),
    ],
  }),
  ev({
    id: 'supplier_shortage', title: 'Key Component Shortage', category: 'ops', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.003,
    text: 'The factory that supplies your key part has told every customer the same thing: quantities are limited and prices are "under review".',
    when: [atLeast('liveHardware', 1)], product: 'hardware',
    choices: [
      ch('Absorb the cost', 'Unit costs {mul:1.3} for 26 weeks.', [mmul('unitCost', 1.3, 26)]),
      ch('Pay for allocation', 'Cash -4 weeks of revenue.', [rev(-4)]),
      ch('Redesign the board', 'Quality of {product} -4; hardware research -4 weeks.', [prod('subject', { quality: -4 }), rp('hardware', -4)]),
    ],
  }),
];
