// Weekly challenge mutators (docs/specs/weekly-m36.md §3). Every mutator harms or trades (an upside paired with a
// downside); none is a pure buff. Rules last the whole run unless `weeks` is a number. `bans` block player
// actions only (§5.2). The validator (tools/validate/weekly.ts) checks ranges, harm, pairs and scenario fit.
import type { WeeklyMutatorDef } from '../sim/types';

export const weeklyMutators: readonly WeeklyMutatorDef[] = [
  {
    id: 'stagflation',
    name: 'Stagflation',
    description: 'Money is dear and wages keep climbing.',
    severity: 2,
    rules: [
      { key: 'interestRate', op: 'mul', value: 1.5, weeks: 'run' },
      { key: 'salaryCost', op: 'mul', value: 1.1, weeks: 'run' },
      { key: 'fundingValuation', op: 'mul', value: 0.9, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'founders-ego',
    name: "Founder's ego",
    description: 'Brilliant, loud, and the board knows it.',
    severity: 1,
    rules: [
      { key: 'rp.all', op: 'mul', value: 1.08, weeks: 'run' },
      { key: 'boardPressure', op: 'mul', value: 1.3, weeks: 'run' },
      { key: 'quitChance', op: 'mul', value: 1.15, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'hostile-market',
    name: 'Hostile market',
    description: 'Rivals start richer and copy you faster.',
    severity: 2,
    rules: [
      { key: 'rivalCopySpeed', op: 'mul', value: 1.3, weeks: 'run' },
      { key: 'poachChance', op: 'mul', value: 1.25, weeks: 'run' },
    ],
    start: { rivalCashMult: 1.3 },
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'bootstrapped',
    name: 'Bootstrapped',
    description: 'No venture rounds. You start with more cash.',
    severity: 3,
    rules: [],
    start: { cashMult: 1.5 },
    bans: { rounds: true },
    excludeScenarios: ['cloud-2016'],
  },
  {
    id: 'cash-only',
    name: 'Cash only',
    description: 'No bank will lend to you. The board is calmer.',
    severity: 1,
    rules: [{ key: 'boardPressure', op: 'mul', value: 0.9, weeks: 'run' }],
    start: {},
    bans: { loans: true },
    excludeScenarios: [],
  },
  {
    id: 'patient-capital',
    name: 'Patient capital',
    description: 'No listing for two eras. The board is calmer.',
    severity: 1,
    rules: [{ key: 'boardPressure', op: 'mul', value: 0.85, weeks: 'run' }],
    start: {},
    bans: { ipoEraOffset: 2 },
    excludeScenarios: ['cloud-2016', 'frontier-2026'],
    // No listing or board pressure inside those sprints: identical runs with and without it.
    excludeSprintScenarios: ['garage-1978', 'beige-box-1986'],
  },
  {
    id: 'skeleton-crew',
    name: 'Skeleton crew',
    description: "Half the team left. You kept their salaries.",
    severity: 2,
    rules: [],
    start: { staffMult: 0.5, cashMult: 1.2 },
    bans: {},
    excludeScenarios: ['garage-1978'],
  },
  {
    id: 'leveraged',
    name: 'Leveraged',
    description: 'A big loan up front and more of your company.',
    severity: 2,
    rules: [],
    start: { loanFrac: 0.6, equityAdd: 0.1 },
    bans: {},
    excludeScenarios: ['garage-1978'],
  },
  {
    id: 'legacy-codebase',
    name: 'Legacy codebase',
    description: "Old shortcuts, and a team that's good at cleanup.",
    severity: 1,
    rules: [{ key: 'debtPaydown', op: 'mul', value: 1.25, weeks: 'run' }],
    start: { techDebtAdd: 30 },
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'talent-drought',
    name: 'Talent drought',
    description: 'Fewer good hires, but they learn fast.',
    severity: 2,
    rules: [
      { key: 'candidateSkill', op: 'add', value: -8, weeks: 'run' },
      { key: 'hiringCost', op: 'mul', value: 1.3, weeks: 'run' },
      { key: 'skillGrowth', op: 'mul', value: 1.2, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'supply-shock',
    name: 'Supply shock',
    description: 'Parts and compute cost more for two years.',
    severity: 1,
    rules: [
      { key: 'unitCost', op: 'mul', value: 1.2, weeks: 104 },
      { key: 'computeCost', op: 'mul', value: 1.25, weeks: 104 },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'bad-press',
    name: 'Bad press',
    description: "A scandal you didn't cause. Ads work harder.",
    severity: 1,
    rules: [
      // Brand modifiers are on the 0..1 utility scale (events use ±0.05); −0.05 ≈ five reputation points of brand.
      { key: 'brandConsumer', op: 'add', value: -0.05, weeks: 52 },
      { key: 'marketingEff', op: 'mul', value: 1.1, weeks: 'run' },
    ],
    start: { rep: { consumer: -10 } },
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'moonshot-mania',
    name: 'Moonshot mania',
    description: 'Big bets cost less. Everything else costs more.',
    severity: 1,
    rules: [
      { key: 'moonshotCost', op: 'mul', value: 0.85, weeks: 'run' },
      { key: 'researchCost', op: 'mul', value: 1.1, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'ad-winter',
    name: 'Ad winter',
    description: 'Ad money dries up. Direct sales hold up.',
    severity: 1,
    rules: [
      { key: 'adRevenue', op: 'mul', value: 0.7, weeks: 'run' },
      { key: 'salesEff', op: 'mul', value: 1.1, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
    // Hardly any ad money to dry up in sprints from 1978 and 1986, so only the sales lift was left: with dear
    // outsourcing it lowered the garage's best bot 9% where every other partner took 20–33%.
    excludeSprintScenarios: ['garage-1978', 'beige-box-1986'],
  },
  {
    id: 'crunch-culture',
    name: 'Crunch culture',
    description: 'Crunch pays more and burns faster.',
    severity: 1,
    rules: [
      { key: 'crunchOutput', op: 'mul', value: 1.2, weeks: 'run' },
      { key: 'burnoutGain', op: 'mul', value: 1.3, weeks: 'run' },
      { key: 'moraleTarget', op: 'add', value: -5, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  {
    id: 'hacker-season',
    name: 'Hacker season',
    description: 'Breaches and outages are more likely.',
    severity: 2,
    rules: [
      { key: 'breachChance', op: 'mul', value: 1.5, weeks: 'run' },
      { key: 'outageChance', op: 'mul', value: 1.3, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
    // Sprints from 1978 and 1986 end before breaches and outages exist: identical runs with and without it.
    excludeSprintScenarios: ['garage-1978', 'beige-box-1986'],
  },
  {
    id: 'privacy-crackdown',
    name: 'Privacy crackdown',
    description: 'Regulators watch every byte you keep.',
    severity: 1,
    rules: [
      { key: 'privacyRisk', op: 'mul', value: 1.5, weeks: 'run' },
      { key: 'dataGain', op: 'mul', value: 0.85, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
    // No data products in those sprints: identical runs with and without it.
    excludeSprintScenarios: ['garage-1978', 'beige-box-1986'],
  },
  {
    id: 'hot-money',
    name: 'Hot money',
    description: 'Investors pay up and expect more.',
    severity: 1,
    rules: [
      { key: 'fundingValuation', op: 'mul', value: 1.2, weeks: 'run' },
      { key: 'boardPressure', op: 'mul', value: 1.35, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: ['cloud-2016'],
  },
  {
    id: 'remote-first',
    name: 'Remote first',
    description: 'Cheap rent, harder coordination.',
    severity: 1,
    rules: [
      { key: 'rentCost', op: 'mul', value: 0.6, weeks: 'run' },
      { key: 'brooksOverhead', op: 'mul', value: 1.2, weeks: 'run' },
      { key: 'moraleTarget', op: 'add', value: -3, weeks: 'run' },
    ],
    start: {},
    bans: {},
    excludeScenarios: [],
  },
  // M39 G (m39-living-market.md §G): sprint-only twists that close the obvious routes (sprintOnly: never drawn while
  // BALANCE.weekly.sprint.weeks is 0, so the M36 rotation is unchanged then).
  {
    id: 'dear-outsourcing',
    name: 'Dear outsourcing',
    description: 'Contractors and dealers charge more, no ops or sales contracts, staff stretched.',
    severity: 2,
    rules: [
      { key: 'serviceOverflowCost', op: 'mul', value: 1.6, weeks: 'run' },
      { key: 'opsCapacity', op: 'mul', value: 0.7, weeks: 'run' },
      { key: 'supportCapacity', op: 'mul', value: 0.7, weeks: 'run' },
      // Garage era: software sold through dealers and distributors, who keep a bigger cut, in place of the sales
      // harm (the dealers were the sales channel). Without it the garage's platform route (games and an OS at margins
      // the valuation no longer rewards) lost nothing (seed 3: 0.1%). × 0.7 with the sales harm broke the software
      // bots (garage week 6: spread 3.1×).
      { key: 'salesEff', op: 'mul', value: 0.75, weeks: 'run', eras: [2, 2] },
      { key: 'salesEff', op: 'mul', value: 0.65, weeks: 'run', eras: [3, 3] },
      { key: 'salesEff', op: 'mul', value: 0.75, weeks: 'run', eras: [4, 6] },
      { key: 'softwareRevenueShare', op: 'mul', value: 0.75, weeks: 'run', eras: [1, 1] },
    ],
    start: {},
    bans: { contracts: ['ops', 'sales'] },
    // Pocket (rules rev 28): same pattern as crash Hard. The hardware route is the weakest and lives on ops capacity,
    // so weeks 1 and 8 reached 3.01–3.02× on seed 7 (2.84× on seed 4). Pocket sprints draw short shelf life.
    excludeScenarios: ['pocket-2007'],
    // Crash Hard: the hardware route starts a third of the AI route's (spread ~2.8× without twists) and lives on ops
    // capacity, so this twist took it 26% against 21% and put week 18 at 2.73–3.16×. Without the ops harm the AI
    // route lost only 11–13%. The other closers keep the spread at 2.66–2.77× there.
    excludeSprintHard: ['crash-2001'],
    sprintOnly: true,
  },
  {
    id: 'crowded-aisle',
    name: 'Crowded aisle',
    description: 'Rivals copy you at once, buyers compare prices, shelf and ad space are scarce.',
    severity: 2,
    rules: [
      { key: 'rivalCopySpeed', op: 'mul', value: 1.6, weeks: 'run' },
      { key: 'priceSensitivity', op: 'mul', value: 1.6, weeks: 'run' },
      { key: 'marketingEff', op: 'mul', value: 0.6, weeks: 'run' },
      { key: 'salesEff', op: 'mul', value: 0.6, weeks: 'run' },
      // Users split over look-alikes: platform and network products grow slower too.
      { key: 'networkEffect', op: 'mul', value: 0.6, weeks: 'run' },
      // A name stands out less in a crowded aisle, and ad inventory sells cheaper. With only the rules above the
      // platform bot (alone in search, ads and social, where nobody copies it) lost 4–6% in the pocket sprint.
      { key: 'brandConsumer', op: 'add', value: -0.4, weeks: 'run' },
      { key: 'brandEnterprise', op: 'add', value: -0.4, weeks: 'run' },
      { key: 'adRevenue', op: 'mul', value: 0.8, weeks: 'run' },
    ],
    start: { followers: 1 },
    bans: {},
    // The garage starts with no products: nothing to copy. In the pocket sprint the best route (the platform bot)
    // earns in search, ads, social and games where no rival sells or copies it: twelve variants of these rules, up
    // to the validator's limits, lowered it 8–14% (paired, 50 runs), under the 14% a closer should take. The beige
    // sprint's OS and games route is the same: 9.9–10.1% on Hard week 17 (seed 2) when it is the best bot.
    excludeScenarios: ['garage-1978', 'beige-box-1986', 'pocket-2007'],
    sprintOnly: true,
  },
  {
    id: 'short-shelf-life',
    name: 'Short shelf life',
    description: 'Products age fast; upkeep and service cost more, sales and ad rates sag.',
    severity: 2,
    rules: [
      // Rules rev 30 (after B, C and D; m39-living-market.md §G "as built, chunk 3"). Under C users are always
      // served, so the old support-capacity harm cost the outsourcing platform route nothing (pocket: 0.3% drop, medians
      // 2,970 with and without). Dearer service (× 1.6, with less in-house support) and stale ad formats (× 0.7) carry
      // the harm for the user-stock routes now; alone, dearer service took the pocket platform route 8–15%.
      // Under B the player's own obsolescence is a deep cut in contested pools: × 1.6 alone took the crash Hard
      // hardware route 31% (17% for the others), so it is × 1.2. No ops harm: with support × 0.6 it halved the pocket
      // hardware route. The sales harm is lighter from 2007 (× 0.6 took the pocket's other routes 40–50% against 24–31%
      // for the platform route). Beige: resales cut software revenue (the OS and games route was higher with the twist).
      { key: 'obsolescence', op: 'mul', value: 1.2, weeks: 'run' },
      { key: 'updateCost', op: 'mul', value: 1.6, weeks: 'run' },
      { key: 'serviceOverflowCost', op: 'mul', value: 1.6, weeks: 'run' },
      { key: 'supportCapacity', op: 'mul', value: 0.6, weeks: 'run' },
      { key: 'salesEff', op: 'mul', value: 0.6, weeks: 'run', eras: [2, 3] },
      { key: 'salesEff', op: 'mul', value: 0.8, weeks: 'run', eras: [4, 6] },
      { key: 'adRevenue', op: 'mul', value: 0.7, weeks: 'run' },
      { key: 'softwareRevenueShare', op: 'mul', value: 0.8, weeks: 'run', eras: [2, 2] },
    ],
    start: {},
    bans: {},
    // In the garage sprint it lifted the platform bot (+20%, faster teams, rivals age too) and sank the moonshot bot
    // (−37%): a spread of 3.7×.
    excludeScenarios: ['garage-1978'],
    sprintOnly: true,
  },
];

/** Pairs never drawn together (§3): an inert upside, two finance locks, a contradiction or a stacked penalty. */
export const weeklyBannedPairs: readonly (readonly [string, string])[] = [
  ['bootstrapped', 'hot-money'],
  ['bootstrapped', 'patient-capital'],
  ['cash-only', 'leveraged'],
  ['cash-only', 'stagflation'],
  ['skeleton-crew', 'talent-drought'],
  ['founders-ego', 'hot-money'],
  ['crunch-culture', 'remote-first'],
  // M39 G: legacy code on top of the garage dealer cut stacked two software harms: the AI bot fell to a third of the
  // hardware bot (garage week 6, spreads 3.0–3.1×).
  ['legacy-codebase', 'dear-outsourcing'],
];
