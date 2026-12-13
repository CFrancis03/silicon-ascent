// Tutorial content (docs/specs/tutorial.md §4): three chapters of guided steps. A step advances on a successful
// player action (`onAction`), on game state (`check`), on a UI signal (`signal`), or with the Next button.
// Every step can also be skipped. Copy: short sentences, plain words, second person, at most 45 words.
import { isLiveStage } from '../../sim';
import type { Action, GameState } from '../../sim';
import type { ScreenId } from '../store';
import type { TourSignal } from './signals';

export type ChapterId = 1 | 2 | 3;
export const CHAPTER_IDS: readonly ChapterId[] = [1, 2, 3];

export interface TutorialStep {
  id: string;
  chapter: ChapterId;
  title: string;
  body: string;
  /** Screen the step is about; if another screen is open the card points at its nav button instead. */
  screen: ScreenId;
  /** data-tour anchors, first one present on the page wins. */
  anchors: string[];
  /** data-tour anchors the card must not cover (for example the live quote inside a big highlighted panel). */
  avoid?: string[];
  /** Advance when this holds for a successful player action (`before` and `after` are the game around it). */
  onAction?: (a: Action, before: GameState, after: GameState) => boolean;
  /** Advance when this holds for the game state (e.g. a product launched). */
  check?: (g: GameState) => boolean;
  /** Advance on a UI signal (sort, filter, selection). */
  signal?: TourSignal;
  /** When `test` is false the step is info-only and shows `missing`. */
  requires?: { test: (g: GameState) => boolean; missing: string };
  /** Set speed to 0 when the step opens. */
  pauseOnEnter?: boolean;
}

export interface Chapter {
  id: ChapterId;
  name: string;
  /** Rough play time shown in offers. */
  minutes: number;
  steps: readonly TutorialStep[];
}

const hasStaff = {
  test: (g: GameState) => g.company.staff.filter((e) => !e.isFounder).length >= 2,
  missing: 'Hire a few people first.',
};
const hasPair = {
  test: (g: GameState) => {
    const n = new Map<string, number>();
    for (const e of g.company.staff) n.set(e.role, (n.get(e.role) ?? 0) + 1);
    return [...n.values()].some((c) => c >= 2);
  },
  missing: 'You need two people with the same role.',
};
const hasResearcher = {
  test: (g: GameState) => g.company.staff.some((e) => e.role === 'engineer' || e.role === 'researcher'),
  missing: 'Hire an engineer or researcher first.',
};
const hasLive = {
  test: (g: GameState) => g.products.some((p) => isLiveStage(p.stage)),
  missing: 'This line appears once you sell something.',
};

/** Number of people among `ids` whose focus differs between two games. */
function movedCount(ids: readonly string[], before: GameState, after: GameState): number {
  const old = new Map(before.company.staff.map((e) => [e.id, JSON.stringify(e.assignment)]));
  let n = 0;
  for (const e of after.company.staff) if (ids.includes(e.id) && old.has(e.id) && old.get(e.id) !== JSON.stringify(e.assignment)) n++;
  return n;
}

const CH1: TutorialStep[] = [
  {
    id: 'welcome', chapter: 1, title: 'One week per tick', screen: 'dashboard', anchors: ['speed', 'topbar'], pauseOnEnter: true,
    body: 'Each tick is one week. The game starts paused. Press Space to run, 1, 2 or 3 for 1x, 2x or 4x speed, and . to step one week. Hover any number to see where it comes from.',
  },
  {
    id: 'hire', chapter: 1, title: 'Hire someone', screen: 'people', anchors: ['candidates'],
    onAction: (a) => a.type === 'hire',
    body: 'Engineers build and research. Designers raise quality. Sales, ops and support let you sell more. Hire a candidate you can afford. Salary is paid every week.',
  },
  {
    id: 'research', chapter: 1, title: 'Queue research', screen: 'tech', anchors: ['tech-graph', 'research-queue'],
    onAction: (a) => a.type === 'queueResearch',
    body: 'Tech unlocks parts, products and bonuses. Click a node you can research, check its cost and time on the right, and press Queue.',
  },
  {
    id: 'design', chapter: 1, title: 'Design a product', screen: 'products', anchors: ['new-product', 'designer'], avoid: ['designer-quote'],
    onAction: (a) => a.type === 'designProduct',
    body: 'Press New product. Pick a category, parts, quality, price and a team with at least one engineer. The preview shows how buyers will see it. Then start development.',
  },
  {
    id: 'launch', chapter: 1, title: 'Wait for launch', screen: 'products', anchors: ['product-list'],
    check: (g) => g.products.some((p) => p.launchedTick !== null),
    body: 'Development takes a few weeks. Press 2 to go faster. The game pauses by itself when an event needs you.',
  },
  {
    id: 'marketing', chapter: 1, title: 'Tell people about it', screen: 'products', anchors: ['marketing', 'product-list'],
    onAction: (a) => a.type === 'setMarketing' && a.budget > 0,
    body: 'Nobody buys what they have not heard of. Select your product and set a weekly marketing budget. Awareness grows slowly and fades if you stop paying.',
  },
  {
    id: 'runway', chapter: 1, title: 'Watch your runway', screen: 'dashboard', anchors: ['runway', 'cash'],
    body: 'Runway is how many weeks of cash you have left at this burn. Amber means act soon. Four weeks at zero cash is bankruptcy.',
  },
  {
    id: 'funding', chapter: 1, title: 'Raising money', screen: 'finance', anchors: ['funding'],
    body: 'You can sell part of the company for cash, or take a loan. Raise before you are desperate. The term sheet shows what you give up before you sign.',
  },
  {
    id: 'events', chapter: 1, title: 'Events', screen: 'events', anchors: ['event-history', 'nav-events'],
    body: 'Events pause the game and ask you to choose. Press 1 to 9 or click a choice. This screen keeps the history.',
  },
  {
    id: 'victory', chapter: 1, title: 'Four ways to win', screen: 'dashboard', anchors: ['victory'],
    body: 'Market Cap, Dominance, Moonshot and Legacy. They open in later eras. That is the core loop: hire, research, build, sell, fund. Chapter 2 starts once you have a team.',
  },
];

const CH2: TutorialStep[] = [
  {
    id: 'staff-table', chapter: 2, title: 'Your staff', screen: 'people', anchors: ['staff-table'], pauseOnEnter: true, requires: hasStaff,
    body: 'One row per person. Late in the game you may have hundreds. Sort and filter instead of scrolling.',
  },
  {
    id: 'staff-sort', chapter: 2, title: 'Sort', screen: 'people', anchors: ['staff-table-head'], signal: 'staff.sorted', requires: hasStaff,
    body: 'Click a column header to sort. Try Skill or Quit risk. Shift-click adds a second sort.',
  },
  {
    id: 'staff-filter', chapter: 2, title: 'Filter', screen: 'people', anchors: ['staff-filters'], signal: 'staff.filtered', requires: hasStaff,
    body: 'Chips narrow the list. Bench shows people with nothing useful to do. At risk shows people who may quit.',
  },
  {
    id: 'bulk-focus', chapter: 2, title: 'Move people together', screen: 'people', anchors: ['staff-bulk-bar', 'staff-table'], requires: hasPair,
    onAction: (a, b, g) => a.type === 'assignMany' && a.employeeIds.length >= 2 && movedCount(a.employeeIds, b, g) >= 1,
    body: 'Select rows (shift-click for a range), then use Set focus. Moved people work at half speed for 4 weeks while they settle in.',
  },
  {
    id: 'research-push', chapter: 2, title: 'Research push', screen: 'people', anchors: ['research-push'], requires: hasResearcher,
    onAction: (a) => a.type === 'assignMany' && a.assignment.kind === 'research',
    body: 'Pick a discipline to see research per week now and after the move. One click moves the group. Revert push puts them back, with another ramp.',
  },
  {
    id: 'market-headline', chapter: 2, title: 'The Market screen', screen: 'market', anchors: ['market-headline'],
    body: 'This screen answers three questions: where you win or lose, where the money is, and what buyers want. The top line is the short answer.',
  },
  {
    id: 'market-table', chapter: 2, title: 'Segments', screen: 'market', anchors: ['market-table'], signal: 'market.segmentSelected',
    body: 'Each row is a group of buyers. Size and Growth show the money. Your share and Trend show whether you are winning. Click a row.',
  },
  {
    id: 'market-why', chapter: 2, title: 'Why you are behind', screen: 'market', anchors: ['market-why', 'market-detail'], requires: hasLive,
    body: 'This line compares your best product with the best rival here and names the biggest reason you are behind. Hover it for the full list.',
  },
  {
    id: 'lifecycle', chapter: 2, title: 'Products age', screen: 'products', anchors: ['product-stage-col', 'product-list'],
    body: 'Products go through launch, growth, maturity and decline. Newer rivals and older parts make yours look dated. An update or new version keeps it fresh.',
  },
  {
    id: 'tech-debt', chapter: 2, title: 'Tech debt', screen: 'finance', anchors: ['tech-debt'],
    body: 'Rushing and running many products builds tech debt. It slows development and lowers quality and morale. Set a paydown share here to work it off.',
  },
];

const CH3: TutorialStep[] = [
  {
    id: 'doctrine-find', chapter: 3, title: 'Doctrines', screen: 'tech', anchors: ['tech-search'], pauseOnEnter: true, signal: 'tech.doctrineSelected',
    body: 'Doctrines are big choices. Taking one locks out its alternatives for the whole run. Type doctrine in the search box and click one.',
  },
  {
    id: 'doctrine-read', chapter: 3, title: 'Read before you pick', screen: 'tech', anchors: ['tech-side-panel'],
    body: 'The panel shows what it gives, what it costs, and what it locks out. No doctrine is best for every company. Pick the ones that fit your plan.',
  },
  {
    id: 'moonshot', chapter: 3, title: 'Moonshots', screen: 'tech', anchors: ['tech-search', 'tech-side-panel'], signal: 'tech.moonshotSelected',
    body: 'Moonshots are huge, risky projects and three of them win the game. Search moonshot and click one. Related techs raise the chance. A failure costs time.',
  },
  {
    id: 'rounds', chapter: 3, title: 'Funding rounds', screen: 'finance', anchors: ['funding'],
    body: 'Each round gives cash for part of your company. Investors set revenue targets. The term sheet shows the dilution and the target before you sign.',
  },
  {
    id: 'board', chapter: 3, title: 'The board', screen: 'finance', anchors: ['board'],
    body: 'Missed targets raise board pressure. If it fills up while you own less than half the company, the board fires you.',
  },
  {
    id: 'rivals', chapter: 3, title: 'Know your rivals', screen: 'rivals', anchors: ['rival-list'],
    body: 'Each rival has a style. Incumbents buy threats. Fast followers copy hits. Blitzscalers sell at a loss. Open collectives undercut. Hardware titans charge premium prices.',
  },
  {
    id: 'rival-moves', chapter: 3, title: 'Rivals react', screen: 'rivals', anchors: ['rival-moves'],
    body: 'Win a segment and rivals respond: price wars, poaching, lawsuits, copies, buyout offers. This feed shows what they did recently.',
  },
  {
    id: 'paths', chapter: 3, title: 'Pick a path', screen: 'dashboard', anchors: ['victory'],
    body: 'Market Cap, Dominance, Moonshot and Legacy each open in a later era. Choose one or two early and build toward them.',
  },
  {
    id: 'tracking', chapter: 3, title: 'Track it', screen: 'dashboard', anchors: ['victory'],
    body: 'Hover each bar here. Dominance uses Your share on Market. Market Cap uses company value on Finance. Moonshots live on the Tech Tree. Legacy counts sales on your platforms. Help has the rest.',
  },
];

export const CHAPTERS: readonly Chapter[] = [
  { id: 1, name: 'First steps', minutes: 5, steps: CH1 },
  { id: 2, name: 'Running the company', minutes: 3, steps: CH2 },
  { id: 3, name: 'Strategy', minutes: 3, steps: CH3 },
];

export const ALL_STEPS: readonly TutorialStep[] = CHAPTERS.flatMap((c) => c.steps);

export function chapterOf(id: ChapterId): Chapter {
  return CHAPTERS[id - 1] as Chapter;
}

export function stepOf(chapter: ChapterId | null, index: number): TutorialStep | undefined {
  return chapter === null ? undefined : chapterOf(chapter).steps[index];
}
