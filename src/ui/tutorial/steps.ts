// Tutorial content: ten guided steps. Steps that map to a player action advance when that action succeeds;
// the rest (and every step, via "Skip step") advance with the Next button.
import type { Action, GameState } from '../../sim';
import type { ScreenId } from '../store';

export interface TutorialStep {
  id: string;
  title: string;
  body: string;
  /** Screen the step is about; if another screen is open the overlay points at the nav button instead. */
  screen: ScreenId;
  /** data-tour anchors, first one present on the page wins. */
  anchors: string[];
  /** Advance when this predicate holds for a successful player action. */
  onAction?: (a: Action) => boolean;
  /** Advance when this predicate holds for the game state (e.g. a product launched). */
  check?: (g: GameState) => boolean;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to the garage',
    screen: 'dashboard',
    anchors: ['speed', 'topbar'],
    body: 'One tick is one week. The game starts paused: press Space to run, 1/2/3 for 1x/2x/4x, or "." to advance a single week. Story difficulty is forgiving, so experiment. Hover any number for a breakdown of where it comes from.',
  },
  {
    id: 'hire',
    title: 'Hire your first employee',
    screen: 'people',
    anchors: ['candidates'],
    onAction: (a) => a.type === 'hire',
    body: 'You are the only founder. Engineers build products and research; designers raise quality; sales and ops let you sell more. Pick a candidate you can afford and press Hire. Mind the weekly salary: it is part of your burn.',
  },
  {
    id: 'research',
    title: 'Queue some research',
    screen: 'tech',
    anchors: ['tech-graph', 'research-queue'],
    onAction: (a) => a.type === 'queueResearch',
    body: 'Technology unlocks components, products and bonuses. Click an available node in the tree, read its cost and ETA in the side panel, and press Queue. Research points come from your engineers, per discipline.',
  },
  {
    id: 'design',
    title: 'Design a product with a team',
    screen: 'products',
    anchors: ['designer', 'new-product'],
    onAction: (a) => a.type === 'designProduct',
    body: 'Press New product, choose a category and components, set a quality target and price, and assign a team (you need an engineer). Watch the preview: estimated revenue and attractiveness update as you choose. Then Start development.',
  },
  {
    id: 'launch',
    title: 'Run time until it launches',
    screen: 'products',
    anchors: ['product-list'],
    check: (g) => g.products.some((p) => p.launchedTick !== null),
    body: 'Development finishes after some weeks and the product launches by itself. Press 2 to speed up and watch the progress column. The game pauses whenever an event needs a decision, so you will not miss one.',
  },
  {
    id: 'marketing',
    title: 'Build awareness with marketing',
    screen: 'products',
    anchors: ['marketing', 'product-list'],
    onAction: (a) => a.type === 'setMarketing' && a.budget > 0,
    body: 'Nobody buys a product they have never heard of. Select your product, then set a weekly marketing budget under "Price and marketing" and apply it. Awareness builds slowly and fades if you stop; marketing costs cash every week.',
  },
  {
    id: 'runway',
    title: 'Watch your runway',
    screen: 'dashboard',
    anchors: ['runway', 'cash'],
    body: 'Runway is how many weeks of cash you have at the current net burn. When it turns amber you need revenue or funding soon; cash at or below zero for four weeks in a row is bankruptcy. Hover the number for the arithmetic.',
  },
  {
    id: 'funding',
    title: 'Raise money when you need it',
    screen: 'finance',
    anchors: ['funding'],
    body: 'Finance has funding rounds (which dilute your equity and come with revenue promises), loans and, much later, an IPO. Raising early is cheap insurance; raising desperate is expensive. Tooltips show the dilution before you commit.',
  },
  {
    id: 'events',
    title: 'Events ask for decisions',
    screen: 'events',
    anchors: ['nav-events'],
    body: 'Random events, rival offers and market shifts pause the game and ask you to choose. Press 1 to 9 to pick the numbered choice, or click it. Ignore one for long enough and the first choice is applied automatically. The Events screen keeps the history.',
  },
  {
    id: 'victory',
    title: 'Four ways to win',
    screen: 'dashboard',
    anchors: ['victory'],
    body: 'Market Cap, Dominance, Moonshot and Legacy each have their own goal and open in later eras. The panel shows progress on all four. That is the whole loop: hire, research, build, sell, fund, repeat. Good luck; the help overlay (?) lists every shortcut.',
  },
];
