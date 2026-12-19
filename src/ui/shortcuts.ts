// Single list of keyboard shortcuts: drives the "?" help overlay so it cannot drift from the handlers' documentation.
import { SCREENS } from './store';

export interface ShortcutGroup {
  title: string;
  items: { keys: string[]; label: string }[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Time',
    items: [
      { keys: ['Space'], label: 'Pause / resume' },
      { keys: ['1', '2', '3'], label: 'Speed 1x / 2x / 4x' },
      { keys: ['.'], label: 'Advance one week while paused' },
    ],
  },
  {
    title: 'Screens',
    items: SCREENS.map((s) => ({ keys: [s.key.toUpperCase()], label: s.label })),
  },
  {
    title: 'Decisions',
    items: [
      { keys: ['1', '...', '9'], label: 'Pick the numbered choice in an event or offer window' },
      { keys: ['Esc'], label: 'Close help, the product designer or a selection; leave a text field' },
      { keys: ['V'], label: 'Switch between the Simple and Detailed view' },
      { keys: ['G'], label: 'Focus the tutorial step card, when one is showing' },
      { keys: ['?'], label: 'Show or hide this help' },
    ],
  },
  {
    title: 'Tech tree (graph focused)',
    items: [
      { keys: ['Arrows'], label: 'Pan' },
      { keys: ['+', '-'], label: 'Zoom' },
      { keys: ['0'], label: 'Fit the whole tree' },
      { keys: ['Enter'], label: 'In search: jump to the next match' },
    ],
  },
];
