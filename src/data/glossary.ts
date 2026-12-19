// Help → Learn glossary (docs/specs/tutorial.md §7, §7.1). Tooltip text for <Term id> and the Learn tab's A–Z list.
//
// Numbers: tunable numbers are never written into the text. A `{key}` placeholder stands in for them and the
// UI fills it from LEARN_VALUES (learnValues.ts, read from BALANCE), so retuning balance.ts keeps the copy
// true. Fixed facts of the game's structure (five disciplines, three reputation tracks) are plain words.
//
// Style: plain words, short sentences, second person, no exclamation marks, no real company or product names.
// Limits (checked by `npm run validate:data`): text ≤ 30 words and ≤ 280 characters; ids unique kebab-case;
// every seeAlso id exists; no empty strings; every placeholder is a LEARN_VALUES key.
//
// Order here is the spec's reading order (roughly the order a new player meets each idea). The UI sorts A–Z.
import type { LearnScreenId } from './screenGuides';

/** Glossary entry id (kebab-case). Not a literal union: `npm run validate:data` checks every reference. */
export type GlossaryId = string;

export interface GlossaryEntry {
  readonly id: GlossaryId;
  /** The word as shown: heading in Learn, underlined word in <Term>. */
  readonly term: string;
  /** The definition: tooltip and Learn text. May contain `{key}` placeholders (see file header). */
  readonly text: string;
  /** Related entries, shown as links under the text. */
  readonly seeAlso?: readonly GlossaryId[];
  /** The screen where the idea matters most (Learn can show the entry with that screen's card). */
  readonly screen?: LearnScreenId;
  /** Other words the Learn search should match (abbreviations, UI labels). */
  readonly aliases?: readonly string[];
}

export const glossary: readonly GlossaryEntry[] = [
  // --- Time and money ---------------------------------------------------------------------------------------
  {
    id: 'tick',
    term: 'Tick',
    text: 'One week of game time. Runs start in {startYear} and end in {endYear}.',
    seeAlso: ['era', 'victory-paths'],
    screen: 'dashboard',
    aliases: ['week', 'turn'],
  },
  {
    id: 'era',
    term: 'Era',
    text: 'One of {eraCount} periods of computing. Each new era resets markets, buyer tastes and tech.',
    seeAlso: ['tick', 'buyer-wants', 'obsolescence'],
    screen: 'tech',
  },
  {
    id: 'cash',
    term: 'Cash',
    text: 'Money in the bank. {bankruptWeeks} weeks in a row at zero or below is bankruptcy.',
    seeAlso: ['burn', 'runway'],
    screen: 'dashboard',
    aliases: ['bankruptcy'],
  },
  {
    id: 'burn',
    term: 'Burn',
    text: 'Weekly running cost: salaries, rent, compute and overheads. Marketing and unit costs come on top.',
    seeAlso: ['runway', 'cash', 'office'],
    screen: 'dashboard',
    aliases: ['net burn', 'costs'],
  },
  {
    id: 'runway',
    term: 'Runway',
    text: 'Weeks until cash runs out at last week’s loss rate. A profitable company has no limit.',
    seeAlso: ['cash', 'burn'],
    screen: 'dashboard',
  },

  // --- Research ---------------------------------------------------------------------------------------------
  {
    id: 'research-points',
    term: 'Research points (RP)',
    text: 'Weekly research output per discipline. Researchers make the most. Techs cost RP.',
    seeAlso: ['discipline', 'tech-cost', 'focus'],
    screen: 'tech',
    aliases: ['RP', 'research per week'],
  },
  {
    id: 'discipline',
    term: 'Discipline',
    text: 'Hardware, Software, Networking, Data/AI or Design. Each tech belongs to one; RP is earned per discipline.',
    seeAlso: ['research-points', 'research-push'],
    screen: 'tech',
  },
  {
    id: 'tech-cost',
    term: 'Tech cost',
    text: 'Each tech you own makes the next dearer; future-era techs cost extra. Specialize.',
    seeAlso: ['research-points', 'era'],
    screen: 'tech',
  },
  {
    id: 'process',
    term: 'Process',
    text: 'A tech that changes how the company works. Permanent, and usually with a downside.',
    seeAlso: ['doctrine'],
    screen: 'tech',
  },
  {
    id: 'doctrine',
    term: 'Doctrine',
    text: 'A big strategic choice. Taking it locks out its alternatives for the run.',
    seeAlso: ['process', 'victory-paths'],
    screen: 'tech',
  },
  {
    id: 'moonshot',
    term: 'Moonshot',
    text: 'A huge, risky project with a success chance. Related techs raise it. Three of them win the game.',
    seeAlso: ['victory-paths', 'compute'],
    screen: 'tech',
  },

  // --- People -----------------------------------------------------------------------------------------------
  {
    id: 'focus',
    term: 'Focus',
    text: 'What someone works on: a product, a research discipline, or company work. Role limits the choices.',
    seeAlso: ['ramp', 'research-push', 'bench'],
    screen: 'people',
    aliases: ['assignment', 'set focus'],
  },
  {
    id: 'ramp',
    term: 'Ramp',
    text: 'Settling-in time at {rampOutputPct}% output: {hireRampWeeks} weeks per hire, {refocusRampWeeks} weeks after a new focus.',
    seeAlso: ['focus', 'research-push'],
    screen: 'people',
    aliases: ['settling in'],
  },
  {
    id: 'research-push',
    term: 'Research push',
    text: 'Moves a group into one research discipline at once. Revert push puts them back, with another ramp.',
    seeAlso: ['ramp', 'focus', 'research-points'],
    screen: 'people',
    aliases: ['revert push'],
  },
  {
    id: 'bench',
    term: 'Bench',
    text: 'Staff on company work, which they can’t do. They draw pay and produce nothing. Give them a focus.',
    seeAlso: ['focus', 'burn'],
    screen: 'people',
    aliases: ['benched', 'idle'],
  },
  {
    id: 'crunch',
    term: 'Crunch',
    text: 'Overtime. Output rises {crunchOutputPct}%, but morale drops and burnout builds weekly.',
    seeAlso: ['burnout', 'morale'],
    screen: 'people',
    aliases: ['overtime'],
  },
  {
    id: 'morale',
    term: 'Morale',
    text: 'How happy someone is. Pay, crunch, burnout and tech debt move it. Low morale cuts output and drives quits.',
    seeAlso: ['quit-risk', 'burnout', 'loyalty'],
    screen: 'people',
  },
  {
    id: 'burnout',
    term: 'Burnout',
    text: 'Builds in crunch, fades without it. High burnout cuts output; at maximum, {burnoutLeaveWeeks} weeks of leave.',
    seeAlso: ['crunch', 'morale', 'quit-risk'],
    screen: 'people',
  },
  {
    id: 'loyalty',
    term: 'Loyalty',
    text: 'Grows each week someone stays. Loyal people quit less and are harder to poach.',
    seeAlso: ['quit-risk', 'poaching'],
    screen: 'people',
  },
  {
    id: 'quit-risk',
    term: 'Quit risk',
    text: 'A person’s weekly chance of leaving. Low morale and high burnout raise it; loyalty lowers it.',
    seeAlso: ['morale', 'burnout', 'loyalty'],
    screen: 'people',
    aliases: ['at risk'],
  },
  {
    id: 'office',
    term: 'Office',
    text: 'Sets your headcount limit and weekly rent. Moving costs money and slows everyone briefly.',
    seeAlso: ['burn'],
    screen: 'people',
    aliases: ['headcount'],
  },

  // --- Products ---------------------------------------------------------------------------------------------
  {
    id: 'tech-debt',
    term: 'Tech debt',
    text: 'Builds with development work and live products. Slows development, lowers quality and morale. Engineers pay it down.',
    seeAlso: ['quality', 'morale'],
    screen: 'finance',
    aliases: ['debt paydown', 'paydown'],
  },
  {
    id: 'lifecycle',
    term: 'Lifecycle',
    text: 'Launch, growth, maturity, decline. Staleness or better rivals cause decline. Updates revive it.',
    seeAlso: ['freshness', 'obsolescence'],
    screen: 'products',
    aliases: ['stage', 'decline'],
  },
  {
    id: 'quality',
    term: 'Quality',
    text: '{qualityMin} to {qualityMax}. Set at launch by target, design work, dev mode and tech debt.',
    seeAlso: ['tech-debt', 'lifecycle'],
    screen: 'products',
    aliases: ['dev mode'],
  },
  {
    id: 'freshness',
    term: 'Freshness',
    text: 'How new a product feels. It falls weekly and stale products sell less. Updates restore it.',
    seeAlso: ['lifecycle', 'obsolescence'],
    screen: 'products',
  },
  {
    id: 'obsolescence',
    term: 'Obsolescence',
    text: 'Parts from older eras lose appeal, so old builds score lower on features.',
    seeAlso: ['era', 'freshness', 'lifecycle'],
    screen: 'products',
  },
  {
    id: 'awareness',
    term: 'Awareness',
    text: 'Share of buyers who consider your product. Marketing and brand raise it; it fades without spend.',
    seeAlso: ['reputation', 'share'],
    screen: 'products',
    aliases: ['marketing'],
  },
  {
    id: 'business-model',
    term: 'Business model',
    text: 'How a product earns: sale, license, subscription, freemium or ads. Categories allow some.',
    seeAlso: ['platform', 'capacity'],
    screen: 'products',
  },
  {
    id: 'platform',
    term: 'Platform',
    text: 'A product others build on, like an OS or app store. Its owner takes a fee.',
    seeAlso: ['network-effect', 'business-model', 'victory-paths'],
    screen: 'products',
    aliases: ['platform fees', 'hosted'],
  },
  {
    id: 'network-effect',
    term: 'Network effect',
    text: 'More users and more products make a platform attract still more buyers.',
    seeAlso: ['platform'],
    screen: 'market',
  },

  // --- Market -----------------------------------------------------------------------------------------------
  {
    id: 'segment',
    term: 'Segment',
    text: 'A group of buyers, like Home Users, with its own size, growth and tastes.',
    seeAlso: ['pool', 'share', 'buyer-wants', 'price-sensitivity'],
    screen: 'market',
  },
  {
    id: 'pool',
    term: 'Pool',
    text: 'One product category inside a segment. Products compete within a pool.',
    seeAlso: ['segment', 'share'],
    screen: 'market',
  },
  {
    id: 'share',
    term: 'Share',
    text: 'Your part of a segment’s revenue, averaged over recent weeks. Dominance uses it.',
    seeAlso: ['segment', 'victory-paths'],
    screen: 'market',
    aliases: ['your share', 'market share'],
  },
  {
    id: 'buyer-wants',
    term: 'Buyer wants',
    text: 'How much a segment values each feature. Wants drift in an era and jump in a new one.',
    seeAlso: ['segment', 'era'],
    screen: 'market',
    aliases: ['wants', 'tastes'],
  },
  {
    id: 'price-sensitivity',
    term: 'Price sensitivity',
    text: 'How strongly a segment shops on price. High prices lose more buyers there.',
    seeAlso: ['segment', 'price-war'],
    screen: 'market',
  },
  {
    id: 'reputation',
    term: 'Reputation',
    text: 'Consumer, Enterprise and Investor scores. They affect sales, hiring and funding terms.',
    seeAlso: ['awareness', 'stockout', 'investor-target'],
    screen: 'finance',
    aliases: ['rep'],
  },
  {
    id: 'capacity',
    term: 'Capacity',
    text: 'Revenue your ops, sales and support staff can serve weekly. Demand above it is lost.',
    seeAlso: ['stockout', 'business-model'],
    screen: 'market',
    aliases: ['fulfillment'],
  },
  {
    id: 'stockout',
    term: 'Stockout',
    text: 'Demand you couldn’t serve. Those sales are lost, and long shortages hurt consumer reputation.',
    seeAlso: ['capacity', 'reputation'],
    screen: 'market',
    aliases: ['shortage', 'turned away'],
  },
  {
    id: 'compute',
    term: 'Compute',
    text: 'Server power from a later era. Hosted products and Data/AI research need it. Rent or build.',
    seeAlso: ['data', 'moonshot'],
    screen: 'finance',
  },
  {
    id: 'data',
    term: 'Data',
    text: 'Comes from users. Speeds Data/AI research and raises ad revenue. Privacy events can hurt.',
    seeAlso: ['compute', 'business-model'],
  },

  // --- Finance ----------------------------------------------------------------------------------------------
  {
    id: 'equity',
    term: 'Equity',
    text: 'The share of the company you own. Funding rounds and stock payments reduce it.',
    seeAlso: ['dilution', 'board-pressure'],
    screen: 'finance',
    aliases: ['ownership'],
  },
  {
    id: 'dilution',
    term: 'Dilution',
    text: 'The share you give up when raising money. Down rounds dilute more.',
    seeAlso: ['equity', 'term-sheet'],
    screen: 'finance',
    aliases: ['down round'],
  },
  {
    id: 'term-sheet',
    term: 'Term sheet',
    text: 'An investor’s offer: cash, share given up, and a revenue target. Expires after {termSheetWeeks} weeks.',
    seeAlso: ['dilution', 'investor-target'],
    screen: 'finance',
    aliases: ['funding round', 'round'],
  },
  {
    id: 'investor-target',
    term: 'Investor target',
    text: 'Revenue you promised with a round. Missing it raises board pressure and hurts investor reputation.',
    seeAlso: ['board-pressure', 'term-sheet'],
    screen: 'finance',
    aliases: ['revenue target'],
  },
  {
    id: 'board-pressure',
    term: 'Board pressure',
    text: 'Rises on missed targets, losses or low cash. Full pressure below {controlEquityPct}% ownership gets you fired.',
    seeAlso: ['investor-target', 'equity'],
    screen: 'finance',
    aliases: ['board', 'fired'],
  },
  {
    id: 'valuation',
    term: 'Valuation',
    text: 'Company worth: a revenue multiple adjusted for growth, margin and reputation. After the IPO, market cap.',
    seeAlso: ['equity', 'victory-paths'],
    screen: 'finance',
    aliases: ['company value', 'market cap', 'IPO'],
  },

  // --- Rivals -----------------------------------------------------------------------------------------------
  {
    id: 'price-war',
    term: 'Price war',
    text: 'A rival cuts prices to take your buyers. Match, hold on quality, or change segment.',
    seeAlso: ['price-sensitivity', 'copy'],
    screen: 'rivals',
  },
  {
    id: 'copy',
    term: 'Copy',
    text: 'A rival clones a hit. The clone is cheaper and lands about {copyWeeks} weeks later.',
    seeAlso: ['price-war', 'lifecycle'],
    screen: 'rivals',
    aliases: ['clone'],
  },
  {
    id: 'poaching',
    term: 'Poaching',
    text: 'Hiring someone away from another company. Rivals target underpaid, disloyal staff. You can too, at a premium.',
    seeAlso: ['loyalty', 'quit-risk'],
    screen: 'rivals',
    aliases: ['poach'],
  },

  // --- Winning and progression ------------------------------------------------------------------------------
  {
    id: 'victory-paths',
    term: 'Victory paths',
    text: 'Market Cap, Dominance ({dominanceSharePct}% in {dominanceSegments} segments), Moonshot, or Legacy. Most must be held a while.',
    seeAlso: ['valuation', 'share', 'moonshot', 'platform'],
    screen: 'dashboard',
    aliases: ['victory', 'win', 'Dominance', 'Legacy'],
  },
  {
    id: 'legacy-points',
    term: 'Legacy points (LP)',
    text: 'Earned each run from score and achievements. Spend them in the Founder tree, capped at {founderBonusCapPct}%.',
    seeAlso: ['victory-paths'],
    aliases: ['LP', 'Founder tree'],
  },
];
