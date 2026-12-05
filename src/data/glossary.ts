// Help → Learn glossary (docs/specs/tutorial.md §7, §7.1). Tooltip text for <Term id> and the Learn tab's A–Z list.
//
// Numbers: tunable numbers are never written into the text. A `{key}` placeholder stands in for them and the
// UI fills it from LEARN_VALUES (learnValues.ts, read from BALANCE), so retuning balance.ts keeps the copy
// true. Fixed facts of the game's structure (five disciplines, three reputation tracks) are plain words.
//
// Style: plain words, short sentences, second person, no exclamation marks, no real company or product names.
// Limits (checked by `npm run validate:data`): text ≤ 45 words and ≤ 280 characters; ids unique kebab-case;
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
    text: 'One week of game time. A run starts in {startYear} and ends in {endYear} if nobody has won by then.',
    seeAlso: ['era', 'victory-paths'],
    screen: 'dashboard',
    aliases: ['week', 'turn'],
  },
  {
    id: 'era',
    term: 'Era',
    text:
      'One of {eraCount} periods of computing. A new era resizes markets, changes what buyers want and opens new tech. ' +
      'Research by you and your rivals moves the world into the next era.',
    seeAlso: ['tick', 'buyer-wants', 'obsolescence'],
    screen: 'tech',
  },
  {
    id: 'cash',
    term: 'Cash',
    text: 'Money in the bank. Ending {bankruptWeeks} weeks in a row at zero or below is bankruptcy, and the run is over.',
    seeAlso: ['burn', 'runway'],
    screen: 'dashboard',
    aliases: ['bankruptcy'],
  },
  {
    id: 'burn',
    term: 'Burn',
    text:
      'What the company spends each week to keep running: salaries, rent, compute and other overheads. ' +
      'Marketing and the cost of each unit sold come on top.',
    seeAlso: ['runway', 'cash', 'office'],
    screen: 'dashboard',
    aliases: ['net burn', 'costs'],
  },
  {
    id: 'runway',
    term: 'Runway',
    text:
      'Weeks until cash runs out if you keep losing money at last week’s rate, after revenue and all costs. ' +
      'A company that makes money has no runway limit.',
    seeAlso: ['cash', 'burn'],
    screen: 'dashboard',
  },

  // --- Research ---------------------------------------------------------------------------------------------
  {
    id: 'research-points',
    term: 'Research points (RP)',
    text:
      'What your staff produce for research each week, per discipline. Researchers make the most. ' +
      'Engineers on research make less, and engineers and designers on products add a little. Tech costs RP.',
    seeAlso: ['discipline', 'tech-cost', 'focus'],
    screen: 'tech',
    aliases: ['RP', 'research per week'],
  },
  {
    id: 'discipline',
    term: 'Discipline',
    text: 'Hardware, Software, Networking, Data/AI or Design. Each tech belongs to one, and RP is earned per discipline.',
    seeAlso: ['research-points', 'research-push'],
    screen: 'tech',
  },
  {
    id: 'tech-cost',
    term: 'Tech cost',
    text:
      'Every tech you own makes the next one dearer, and techs from a future era cost extra. ' +
      'Techs already found elsewhere cost less. You can’t research everything, so specialize.',
    seeAlso: ['research-points', 'era'],
    screen: 'tech',
  },
  {
    id: 'process',
    term: 'Process',
    text:
      'A tech that changes how your company works instead of what it can build. The change is permanent, ' +
      'and most processes have a downside as well as an upside.',
    seeAlso: ['doctrine'],
    screen: 'tech',
  },
  {
    id: 'doctrine',
    term: 'Doctrine',
    text:
      'A big strategic choice. Taking it locks out its alternatives for the rest of the run. ' +
      'No doctrine is best for every company, so pick the ones that fit your plan.',
    seeAlso: ['process', 'victory-paths'],
    screen: 'tech',
  },
  {
    id: 'moonshot',
    term: 'Moonshot',
    text:
      'A huge, risky project with a success chance. Related techs raise the chance. A failure keeps part of ' +
      'the progress but you must wait to retry. Finishing one of the three victory moonshots wins the game.',
    seeAlso: ['victory-paths', 'compute'],
    screen: 'tech',
  },

  // --- People -----------------------------------------------------------------------------------------------
  {
    id: 'focus',
    term: 'Focus',
    text: 'What a person works on: a product, a research discipline, or company work. Their role limits which focus is allowed.',
    seeAlso: ['ramp', 'research-push', 'bench'],
    screen: 'people',
    aliases: ['assignment', 'set focus'],
  },
  {
    id: 'ramp',
    term: 'Ramp',
    text:
      'Time spent settling in at {rampOutputPct}% output: {hireRampWeeks} weeks for a new hire, ' +
      'and {refocusRampWeeks} weeks after a move to a new product or research focus.',
    seeAlso: ['focus', 'research-push'],
    screen: 'people',
    aliases: ['settling in'],
  },
  {
    id: 'research-push',
    term: 'Research push',
    text: 'Moving a group of people into one research discipline at once. Revert push puts them back, with another ramp.',
    seeAlso: ['ramp', 'focus', 'research-points'],
    screen: 'people',
    aliases: ['revert push'],
  },
  {
    id: 'bench',
    term: 'Bench',
    text:
      'Engineers, designers and researchers on company work, which they can’t do. They draw a salary and produce nothing. ' +
      'Give them a product or research focus.',
    seeAlso: ['focus', 'burn'],
    screen: 'people',
    aliases: ['benched', 'idle'],
  },
  {
    id: 'crunch',
    term: 'Crunch',
    text: 'Overtime. Output rises by {crunchOutputPct}%, but morale drops and burnout builds every week it lasts.',
    seeAlso: ['burnout', 'morale'],
    screen: 'people',
    aliases: ['overtime'],
  },
  {
    id: 'morale',
    term: 'Morale',
    text:
      'How happy someone is. Pay against the market, crunch, burnout, tech debt, overloaded teams and company ' +
      'wins and losses move it. Low morale cuts output and makes people quit.',
    seeAlso: ['quit-risk', 'burnout', 'loyalty'],
    screen: 'people',
  },
  {
    id: 'burnout',
    term: 'Burnout',
    text:
      'Builds during crunch and fades without it. High burnout cuts output and stops skills growing. ' +
      'At the maximum the person takes {burnoutLeaveWeeks} weeks of leave. Very high burnout also raises quit risk.',
    seeAlso: ['crunch', 'morale', 'quit-risk'],
    screen: 'people',
  },
  {
    id: 'loyalty',
    term: 'Loyalty',
    text:
      'Grows a little every week a person stays. Raises add to it; pay cuts and firing colleagues take it away. ' +
      'Loyal people quit less and are harder to poach.',
    seeAlso: ['quit-risk', 'poaching'],
    screen: 'people',
  },
  {
    id: 'quit-risk',
    term: 'Quit risk',
    text:
      'A person’s chance of leaving each week. Low morale drives it, very high burnout adds to it and loyalty ' +
      'lowers it. The founder never quits.',
    seeAlso: ['morale', 'burnout', 'loyalty'],
    screen: 'people',
    aliases: ['at risk'],
  },
  {
    id: 'office',
    term: 'Office',
    text:
      'Sets your headcount limit and your weekly rent. Moving to a bigger office costs money and slows ' +
      'everyone down for a few weeks.',
    seeAlso: ['burn'],
    screen: 'people',
    aliases: ['headcount'],
  },

  // --- Products ---------------------------------------------------------------------------------------------
  {
    id: 'tech-debt',
    term: 'Tech debt',
    text:
      'Builds with development work, faster when you rush, and a little each week for every live product. ' +
      'It slows development and lowers quality and morale. A paydown share of engineering time works it off.',
    seeAlso: ['quality', 'morale'],
    screen: 'finance',
    aliases: ['debt paydown', 'paydown'],
  },
  {
    id: 'lifecycle',
    term: 'Lifecycle',
    text:
      'Launch, growth, maturity, decline. A product declines when it goes stale or rivals outclass its features. ' +
      'An update or a new version brings it back.',
    seeAlso: ['freshness', 'obsolescence'],
    screen: 'products',
    aliases: ['stage', 'decline'],
  },
  {
    id: 'quality',
    term: 'Quality',
    text:
      '{qualityMin} to {qualityMax}. Set at launch by your quality target, how much design work it got, ' +
      'the dev mode (rush, normal or polish) and tech debt. Updates can raise it a little.',
    seeAlso: ['tech-debt', 'lifecycle'],
    screen: 'products',
    aliases: ['dev mode'],
  },
  {
    id: 'freshness',
    term: 'Freshness',
    text: 'How new a product feels. It falls a little every week, and stale products sell less. Updates restore part of it.',
    seeAlso: ['lifecycle', 'obsolescence'],
    screen: 'products',
  },
  {
    id: 'obsolescence',
    term: 'Obsolescence',
    text: 'Parts from older eras lose appeal as the world moves on, so a product built on old parts scores lower on features over time.',
    seeAlso: ['era', 'freshness', 'lifecycle'],
    screen: 'products',
  },
  {
    id: 'awareness',
    term: 'Awareness',
    text:
      'The share of buyers who even consider your product. Marketing, brand and word of mouth raise it. ' +
      'It fades without spending.',
    seeAlso: ['reputation', 'share'],
    screen: 'products',
    aliases: ['marketing'],
  },
  {
    id: 'business-model',
    term: 'Business model',
    text:
      'How a product earns: one-time sale, licensing, subscription, freemium or ads. Each category allows some of them. ' +
      'Platforms also take fees from products sold on them.',
    seeAlso: ['platform', 'capacity'],
    screen: 'products',
  },
  {
    id: 'platform',
    term: 'Platform',
    text:
      'A product others build on, like an operating system, console, phone or app store. ' +
      'Its owner takes a fee from the products sold on it.',
    seeAlso: ['network-effect', 'business-model', 'victory-paths'],
    screen: 'products',
    aliases: ['platform fees', 'hosted'],
  },
  {
    id: 'network-effect',
    term: 'Network effect',
    text:
      'Platforms with more users attract more buyers, and so do platforms with more products built for them. ' +
      'Products on a popular platform sell better too.',
    seeAlso: ['platform'],
    screen: 'market',
  },

  // --- Market -----------------------------------------------------------------------------------------------
  {
    id: 'segment',
    term: 'Segment',
    text: 'A group of buyers, like Home Users or Enterprise, with its own size, growth and tastes.',
    seeAlso: ['pool', 'share', 'buyer-wants', 'price-sensitivity'],
    screen: 'market',
  },
  {
    id: 'pool',
    term: 'Pool',
    text: 'One product category inside a segment, like personal computers for Home Users. Products compete inside a pool.',
    seeAlso: ['segment', 'share'],
    screen: 'market',
  },
  {
    id: 'share',
    term: 'Share',
    text: 'Your part of all revenue in a segment, averaged over recent weeks so it moves smoothly. Dominance uses it.',
    seeAlso: ['segment', 'victory-paths'],
    screen: 'market',
    aliases: ['your share', 'market share'],
  },
  {
    id: 'buyer-wants',
    term: 'Buyer wants',
    text:
      'How much a segment values each feature, such as performance or usability. ' +
      'Wants drift during an era and jump when a new era begins.',
    seeAlso: ['segment', 'era'],
    screen: 'market',
    aliases: ['wants', 'tastes'],
  },
  {
    id: 'price-sensitivity',
    term: 'Price sensitivity',
    text: 'How strongly a segment shops on price. In a price-sensitive segment a high price loses more buyers.',
    seeAlso: ['segment', 'price-war'],
    screen: 'market',
  },
  {
    id: 'reputation',
    term: 'Reputation',
    text:
      'Three scores: Consumer, Enterprise and Investor. They affect sales, business deals, the candidates you ' +
      'attract and funding terms. Each drifts slowly back toward a resting level.',
    seeAlso: ['awareness', 'stockout', 'investor-target'],
    screen: 'finance',
    aliases: ['rep'],
  },
  {
    id: 'capacity',
    term: 'Capacity',
    text:
      'How much revenue your ops, sales and support staff can serve each week. Hardware ships through ops, ' +
      'subscriptions and ads lean on support, other business products on sales. Demand above it is lost.',
    seeAlso: ['stockout', 'business-model'],
    screen: 'market',
    aliases: ['fulfillment'],
  },
  {
    id: 'stockout',
    term: 'Stockout',
    text: 'Demand you couldn’t serve. Those sales go to nobody, and long shortages hurt your consumer reputation.',
    seeAlso: ['capacity', 'reputation'],
    screen: 'market',
    aliases: ['shortage', 'turned away'],
  },
  {
    id: 'compute',
    term: 'Compute',
    text:
      'Server power, available from a later era. Hosted products need it for their users, and later still a ' +
      'shortfall slows Data/AI research and moonshots. Rent it, or build your own once you have the tech.',
    seeAlso: ['data', 'moonshot'],
    screen: 'finance',
  },
  {
    id: 'data',
    term: 'Data',
    text:
      'Comes from your users. It speeds up Data/AI research and raises ad revenue. ' +
      'Privacy events can turn it into a liability.',
    seeAlso: ['compute', 'business-model'],
  },

  // --- Finance ----------------------------------------------------------------------------------------------
  {
    id: 'equity',
    term: 'Equity',
    text: 'The share of the company you own. You start with all of it. Funding rounds and paying with stock reduce it.',
    seeAlso: ['dilution', 'board-pressure'],
    screen: 'finance',
    aliases: ['ownership'],
  },
  {
    id: 'dilution',
    term: 'Dilution',
    text: 'The share of the company you give up when you raise money. A down round, at a lower price than the last, dilutes you more.',
    seeAlso: ['equity', 'term-sheet'],
    screen: 'finance',
    aliases: ['down round'],
  },
  {
    id: 'term-sheet',
    term: 'Term sheet',
    text: 'An investor’s offer: cash, the share of the company you give up, and a revenue target. It expires after {termSheetWeeks} weeks.',
    seeAlso: ['dilution', 'investor-target'],
    screen: 'finance',
    aliases: ['funding round', 'round'],
  },
  {
    id: 'investor-target',
    term: 'Investor target',
    text:
      'Revenue you promised by a date when you took a round. Missing it raises board pressure and hurts your ' +
      'investor reputation. Hitting it eases pressure.',
    seeAlso: ['board-pressure', 'term-sheet'],
    screen: 'finance',
    aliases: ['revenue target'],
  },
  {
    id: 'board-pressure',
    term: 'Board pressure',
    text:
      'Rises when you miss targets, post losing quarters or run low on cash, and eases over time. ' +
      'Full pressure while you own under {controlEquityPct}% of the company gets you fired.',
    seeAlso: ['investor-target', 'equity'],
    screen: 'finance',
    aliases: ['board', 'fired'],
  },
  {
    id: 'valuation',
    term: 'Valuation',
    text:
      'What the company is worth: a multiple of revenue, adjusted for growth, margin and reputation. ' +
      'After the IPO, it is your market cap.',
    seeAlso: ['equity', 'victory-paths'],
    screen: 'finance',
    aliases: ['company value', 'market cap', 'IPO'],
  },

  // --- Rivals -----------------------------------------------------------------------------------------------
  {
    id: 'price-war',
    term: 'Price war',
    text:
      'A rival cuts prices to take your buyers. You can match, hold and compete on quality, or move to another ' +
      'segment. Deep cuts lose money on every sale.',
    seeAlso: ['price-sensitivity', 'copy'],
    screen: 'rivals',
  },
  {
    id: 'copy',
    term: 'Copy',
    text:
      'A rival, most often a fast follower, clones a hit product. The clone is cheaper and arrives about ' +
      '{copyWeeks} weeks later. Update yours or move up-market first.',
    seeAlso: ['price-war', 'lifecycle'],
    screen: 'rivals',
    aliases: ['clone'],
  },
  {
    id: 'poaching',
    term: 'Poaching',
    text:
      'Hiring someone away from another company. Rivals go after skilled people who are underpaid or not loyal. ' +
      'You can poach their stars too, at a premium.',
    seeAlso: ['loyalty', 'quit-risk'],
    screen: 'rivals',
    aliases: ['poach'],
  },

  // --- Winning and progression ------------------------------------------------------------------------------
  {
    id: 'victory-paths',
    term: 'Victory paths',
    text:
      'Market Cap: a huge company value while public. Dominance: {dominanceSharePct}% share in ' +
      '{dominanceSegments} segments. Moonshot: finish a victory moonshot. Legacy: your platforms host most ' +
      'platform sales. Each opens in a later era; all but Moonshot must be held a while.',
    seeAlso: ['valuation', 'share', 'moonshot', 'platform'],
    screen: 'dashboard',
    aliases: ['victory', 'win', 'Dominance', 'Legacy'],
  },
  {
    id: 'legacy-points',
    term: 'Legacy points (LP)',
    text:
      'Earned at the end of every run from its score and achievements. Spend them in the Founder tree on ' +
      'bonuses for later runs. Founder bonuses are capped at {founderBonusCapPct}%.',
    seeAlso: ['victory-paths'],
    aliases: ['LP', 'Founder tree'],
  },
];
