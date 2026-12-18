// People and culture events (random; docs/specs/events-eras.md §9).
import type { EventDef } from '../../sim/types/content';
import {
  atLeast, atMost, board, burn, rev, ch, debt, era, equity, ev, flat, lose, madd, mmul, morale, rep, rivalFx, roll, rp, salary, staff,
} from './helpers';

export const peopleEvents: EventDef[] = [
  ev({
    id: 'burnout_wave', title: 'The Wave of Exhaustion', category: 'people', tone: 'bad', mode: 'random', cooldown: 52, chance: 0.01,
    text: 'Three people have fallen asleep in the same meeting, and a fourth resigned by sticky note. The office smells of cold coffee and quiet despair.',
    when: [atLeast('burnoutAvg', 60)],
    choices: [
      ch('Push through', 'Quit rates {mul:1.3} for 26 weeks, morale {morale:-3}.', [mmul('quitChance', 1.3, 26), morale(-3)]),
      ch('Mandatory rest', 'Research -4 weeks across disciplines; burnout {burnout:-15} for all staff.', [rp('all', -4), staff('all', 'burnout', -15)]),
      ch('Bring in contractors', 'Cash -8 weeks of burn; burnout {burnout:-8} for all staff.', [burn(-8), staff('all', 'burnout', -8)]),
    ],
  }),
  ev({
    id: 'union_drive', title: 'A Petition Circulates', category: 'people', tone: 'bad', mode: 'random', cooldown: 156, chance: 0.006,
    text: 'Staff have started meeting after hours with a folder of signatures. They are polite, organized and very serious.',
    when: [atMost('moraleAvg', 40), atLeast('staff', 50)],
    choices: [
      ch('Resist', 'Quit rates {mul:1.2} for 52 weeks, consumer reputation {rep:-3}.', [mmul('quitChance', 1.2, 52), rep('consumer', -3)]),
      ch('Recognize the union', 'All salaries +10%; morale {morale:10} for all staff, morale target +4 for 104 weeks.',
        [salary('all', 1.1), staff('all', 'morale', 10), madd('moraleTarget', 4, 104)]),
      ch('Negotiate a charter', 'Cash -10 weeks of burn; loyalty +5 for all staff; salary costs {mul:1.05} for 104 weeks.',
        [burn(-10), staff('all', 'loyalty', 5), mmul('salaryCost', 1.05, 104)]),
    ],
  }),
  ev({
    id: 'founder_burnout', title: 'The Founder Hits a Wall', category: 'people', tone: 'bad', mode: 'random', cooldown: 156, chance: 0.002,
    text: 'You have not taken a day off since the company was a shoebox of parts. Your co-workers are starting to tiptoe around you.',
    when: [atLeast('staff', 10)],
    choices: [
      ch('Push on', 'Morale {morale:-3}; morale target -2 for 26 weeks.', [morale(-3), madd('moraleTarget', -2, 26)]),
      ch('Take a sabbatical', 'Research -6 weeks across disciplines; board pressure {board:8}.', [rp('all', -6), board(8)]),
      ch('Hire a chief operating officer', 'Cash {cash:-40000}, founder equity {equity:-0.02}; morale target +2 for 52 weeks.', [flat(-40_000), equity(-0.02), madd('moraleTarget', 2, 52)]),
    ],
  }),
  ev({
    id: 'star_wants_startup', title: 'A Star Wants Their Own Company', category: 'people', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.003,
    text: '{employee} asks for a quiet word and then, after some throat-clearing, explains that they have an idea and a term sheet.',
    when: [atLeast('stars', 1)], employee: 'bestResearcher',
    choices: [
      ch('Let them go', '{employee} leaves.', [lose('subject')]),
      ch('Counteroffer', 'Their salary +30%; loyalty +30.', [salary('subject', 1.3), staff('subject', 'loyalty', 30)]),
      ch('Fund an internal lab', 'Cash {cash:-50000}, morale {morale:-1} as others notice; their loyalty +35.', [flat(-50_000), morale(-1), staff('subject', 'loyalty', 35)]),
    ],
  }),
  ev({
    id: 'culture_scandal', title: 'A Manager Behaves Badly', category: 'people', tone: 'bad', mode: 'random', cooldown: 104, chance: 0.002,
    text: 'An anonymous email with screenshots circulates through the company. HR has gone very quiet.',
    when: [atLeast('staff', 15)],
    choices: [
      ch('Brush it off', 'Morale {morale:-4}, consumer reputation {rep:-3}.', [morale(-4), rep('consumer', -3)]),
      ch('Investigate and dismiss', 'Lose a manager, morale {morale:-2}; consumer reputation {rep:2}.', [lose('random', { role: 'manager' }), morale(-2), rep('consumer', 2)]),
      ch('Reset the culture', 'Cash -8 weeks of burn; morale {morale:6} for all staff.', [burn(-8), staff('all', 'morale', 6)]),
    ],
  }),
  ev({
    id: 'visa_crunch', title: 'Immigration Rules Tighten', category: 'people', tone: 'bad', mode: 'random', cooldown: 104, chance: 0.002,
    text: 'New rules make hiring engineers from abroad slow and uncertain. Three offers in your pipeline are now stuck in a queue.',
    when: [era(4), atLeast('staff', 20)],
    choices: [
      ch('Absorb it', 'Candidate quality -3 for 52 weeks.', [madd('candidateSkill', -3, 52)]),
      ch('Open an overseas office', 'Cash -10 weeks of burn, tech debt +0.05 from coordination overhead.', [burn(-10), debt(0.05)]),
      ch('Sponsor and lobby', 'Cash {cash:-30000}, investor reputation {rep:-1}.', [flat(-30_000), rep('investor', -1)]),
    ],
  }),
  ev({
    id: 'hiring_fair', title: 'Campus Recruiting Season', category: 'people', tone: 'good', mode: 'random', cooldown: 52, chance: 0.004,
    text: 'The university career fair is next week. The best students will talk to whoever has the nicest booth and the best snacks.',
    when: [atLeast('staff', 3)],
    choices: [
      ch('Send one recruiter', 'Cash {cash:-8000}; hiring costs {mul:0.9} for 26 weeks.', [flat(-8_000), mmul('hiringCost', 0.9, 26)]),
      ch('Take a full booth', 'Cash -3 weeks of burn; candidate quality +6 for 26 weeks.', [burn(-3), madd('candidateSkill', 6, 26)]),
      ch('Poach from rivals\' booths', 'Candidate quality +6 for 26 weeks; the strongest rival holds a grudge.', [madd('candidateSkill', 6, 26), rivalFx('strongest', { grudge: 10 })]),
    ],
  }),
  ev({
    id: 'mentor_offer', title: 'A Veteran Offers Advice', category: 'people', tone: 'good', mode: 'random', cooldown: 156, chance: 0.003,
    text: 'A retired executive who built two companies offers to meet weekly. They would like a small stake and a say in how you hire.',
    when: [era(1, 4), atLeast('staff', 3)],
    choices: [
      ch('Accept the stake', 'Founder equity {equity:-0.01}; skills grow {mul:1.15} for 52 weeks.', [equity(-0.01), mmul('skillGrowth', 1.15, 52)]),
      ch('Pay a consulting fee', 'Cash {cash:-20000}; skills grow {mul:1.1} for 52 weeks.', [flat(-20_000), mmul('skillGrowth', 1.1, 52)]),
      ch('Take the investor intros only', 'Cash {cash:-10000} for the dinners; investor reputation {rep:3}.', [flat(-10_000), rep('investor', 3)]),
    ],
  }),
  ev({
    id: 'offsite_request', title: 'The Team Asks for an Offsite', category: 'people', tone: 'mixed', mode: 'random', cooldown: 52, chance: 0.004,
    text: 'The team has a spreadsheet of venues. The spreadsheet has a tab titled "Why this is good for productivity".',
    when: [atLeast('staff', 10), atMost('moraleAvg', 65)],
    choices: [
      ch('Decline', 'Morale {morale:-2}; morale {morale:-5} for all staff.', [morale(-2), staff('all', 'morale', -5)]),
      ch('Fund a proper offsite', 'Cash -3 weeks of burn, research -2 weeks across disciplines; morale {morale:8} and burnout {burnout:-10} for all staff.',
        [burn(-3), rp('all', -2), staff('all', 'morale', 8), staff('all', 'burnout', -10)]),
      ch('Pizza and a whiteboard', 'Cash {cash:-2000}; research -1 week; morale {morale:3} for all staff.', [flat(-2_000), rp('all', -1), staff('all', 'morale', 3)]),
    ],
  }),
  ev({
    id: 'whistleblower', title: 'An Engineer Raises a Concern', category: 'people', tone: 'bad', mode: 'random', cooldown: 156, chance: 0.0015,
    text: 'Someone from engineering has written a long, careful memo about a corner your company cut. They have also emailed it to a journalist.',
    when: [atLeast('staff', 30)],
    choices: [
      ch('Bury it', 'Board pressure {board:10}; 40% chance it leaks (consumer reputation {rep:-10}).', [board(10), roll(0.4, [rep('consumer', -10)], [])]),
      ch('Investigate properly', 'Cash -4 weeks of burn, enterprise reputation {rep:-2}; morale {morale:3} for all staff.', [burn(-4), rep('enterprise', -2), staff('all', 'morale', 3)]),
      ch('Fire and settle', 'Cash -6 weeks of revenue, morale {morale:-4} for all staff.', [rev(-6), staff('all', 'morale', -4)]),
    ],
  }),
  ev({
    id: 'key_manager_quits', title: 'A Key Manager Resigns', category: 'people', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.003,
    text: 'The person who held three teams together has accepted a role elsewhere. They will "stay through the transition", for about two weeks.',
    when: [atLeast('staff', 20)],
    choices: [
      ch('Let them go', 'Lose a manager; manager span -1 for 13 weeks.', [lose('random', { role: 'manager' }), madd('managerSpan', -1, 13)]),
      ch('Counteroffer', 'Cash -4 weeks of burn; 60% chance they stay, otherwise they go anyway.',
        [burn(-4), roll(0.6, [], [lose("random", { role: "manager" })])]),
      ch('Hire an interim executive', 'Cash -8 weeks of burn; manager span +1 for 13 weeks.', [burn(-8), madd('managerSpan', 1, 13)]),
    ],
  }),
  ev({
    id: 'skills_gap', title: 'The New Stack Nobody Knows', category: 'people', tone: 'bad', mode: 'random', cooldown: 78, chance: 0.003,
    text: 'The technology everybody wants to talk about is not one your team has shipped before. Interview loops have turned into pop quizzes.',
    when: [era(4), atLeast('staff', 10)],
    choices: [
      ch('Muddle through', 'Skills grow {mul:0.85} as fast for 52 weeks.', [mmul('skillGrowth', 0.85, 52)]),
      ch('Fund a training program', 'Cash -6 weeks of burn, research -3 weeks across disciplines; skills grow {mul:1.2} for 52 weeks.',
        [burn(-6), rp('all', -3), mmul('skillGrowth', 1.2, 52)]),
      ch('Hire specialists', 'Hiring costs {mul:1.2} for 26 weeks; candidate quality +6 for 26 weeks.', [mmul('hiringCost', 1.2, 26), madd('candidateSkill', 6, 26)]),
    ],
  }),
];
