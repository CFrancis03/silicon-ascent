// Help → Learn "How to read this screen" cards (docs/specs/tutorial.md §7.2): one per screen.
// Card shape per the spec: what the screen is for, three "read it like this" lines, one "watch out" line.
// Text may contain `{key}` placeholders filled from LEARN_VALUES (see learnValues.ts); no tunable number is
// written into the copy. Limits (checked by `npm run validate:data`): ≤ 80 words per card, no empty lines.
import type { GlossaryId } from './glossary';

/**
 * Screen ids. Mirrors the ids of `SCREENS` in src/ui/store.ts, which src/data must not import (lint rule).
 * `npm run validate:data` reads store.ts and fails if the two lists differ, so a renamed or added screen
 * shows up there. UI code can pass its `ScreenId` straight in: the unions are identical.
 */
export const LEARN_SCREEN_IDS = ['dashboard', 'people', 'products', 'tech', 'market', 'rivals', 'finance', 'events'] as const;
export type LearnScreenId = (typeof LEARN_SCREEN_IDS)[number];

export interface ScreenGuide {
  /** Screen id (same as the UI's ScreenId). */
  readonly id: LearnScreenId;
  /** Card heading: the screen's name as the nav shows it. */
  readonly title: string;
  /** One line: what the screen is for, the question it answers. */
  readonly purpose: string;
  /** Exactly three "read it like this" lines, shown numbered. */
  readonly read: readonly [string, string, string];
  /** One "watch out" line: the mistake this screen makes easy. */
  readonly watchOut: string;
  /** Glossary entries worth linking from this card, in display order. */
  readonly terms: readonly GlossaryId[];
}

export const screenGuides: readonly ScreenGuide[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    purpose: 'Your company at a glance.',
    read: [
      'Cash and runway first. Amber or red means act now.',
      'Research per week shows where your tech effort goes.',
      'Alerts list what needs fixing, most urgent first.',
    ],
    watchOut: 'Revenue alone can hide a loss. Check net burn.',
    terms: ['cash', 'runway', 'burn', 'research-points', 'victory-paths'],
  },
  {
    id: 'people',
    title: 'Company / People',
    purpose: 'Who works for you and on what.',
    read: [
      'Sort by any column. Filters narrow the list.',
      'Select rows and use Set focus to move people together.',
      'The summary strip shows headcount and research per week by discipline.',
    ],
    watchOut: 'Every move to a new focus costs {refocusRampWeeks} weeks at {rampOutputPct}% output.',
    terms: ['focus', 'ramp', 'research-push', 'bench', 'quit-risk', 'morale', 'office'],
  },
  {
    id: 'products',
    title: 'Products',
    purpose: "What you sell and what you're building.",
    read: [
      'Stage shows where each product is in its life.',
      'Revenue, margin and share tell you if it pays.',
      'Select a product to change its price, marketing or team.',
    ],
    watchOut: 'Every live product adds a little tech debt each week.',
    terms: ['lifecycle', 'quality', 'freshness', 'awareness', 'business-model', 'tech-debt'],
  },
  {
    id: 'tech',
    title: 'Tech Tree',
    purpose: 'What you can research.',
    read: [
      'The tree grows upward: eras are rows, disciplines are columns. Drag to pan, scroll to zoom, L for the List view.',
      'Click a node for its cost, time and what it unlocks. Dots on a node mark prerequisites from other disciplines.',
      'Set a target to see the path to it.',
    ],
    watchOut: 'Each tech you own raises the cost of the next one.',
    terms: ['tech-cost', 'discipline', 'process', 'doctrine', 'moonshot'],
  },
  {
    id: 'market',
    title: 'Market',
    purpose: 'Where you win and where the money is.',
    read: [
      'The top line is the short answer.',
      "Size and Growth show the money. Your share and Trend show if you're winning.",
      "Click a segment to see what buyers want and why you're behind.",
    ],
    watchOut: 'Tastes drift during an era and jump when a new one begins.',
    terms: ['segment', 'pool', 'share', 'buyer-wants', 'price-sensitivity', 'capacity'],
  },
  {
    id: 'rivals',
    title: 'Rivals',
    purpose: "Who you're up against.",
    read: [
      'Each rival has a style that predicts its moves.',
      'Recent moves show what they did to you.',
      'You can poach their staff, or buy them on Finance.',
    ],
    watchOut: 'Overtaking, undercutting or poaching from a rival makes it more aggressive toward you.',
    terms: ['price-war', 'copy', 'poaching'],
  },
  {
    id: 'finance',
    title: 'Finance',
    purpose: 'Money in and out of the company.',
    read: [
      'Equity and valuation are at the top.',
      'Board pressure and investor targets: missing targets is how founders get fired.',
      'Funding, loans, the IPO and acquisitions are below.',
    ],
    watchOut: 'Each round dilutes you.',
    terms: ['equity', 'dilution', 'valuation', 'term-sheet', 'investor-target', 'board-pressure', 'tech-debt'],
  },
  {
    id: 'events',
    title: 'Events',
    purpose: 'Decisions and what came of them.',
    read: [
      'Pending decisions come first.',
      'History shows past choices and their results.',
      'Hover a result to see what changed.',
    ],
    watchOut: 'An event you ignore for {eventAutoWeeks} weeks applies its first choice.',
    terms: ['tick', 'era'],
  },
];
