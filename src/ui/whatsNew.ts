// "What's new": recent player-facing changes in plain words. UI copy only (not part of the rules hash), so it lives here and not in src/data.
// Bump WHATS_NEW_ID when you add an entry: players who saw an older id get the dot on the Help button again.

export interface NewsItem {
  /** Milestone tag, shown small. */
  tag: string;
  title: string;
  /** One or two plain sentences: what changed for the player and where to find it. */
  text: string;
}

export const WHATS_NEW_ID = '2026-12-19';

export const WHATS_NEW: readonly NewsItem[] = [
  { tag: 'M36', title: 'Weekly challenge', text: 'Each week brings a shared seed with a twist or two. Find it on the This week card and the Legacy screen; your best result per week is kept, and past weeks are listed.' },
  { tag: 'M35', title: 'Lab pricing and the Dominance clock', text: 'Labs now cost more as your company grows, and the Dominance goal counts weeks of credit toward a win. Hover either number to see how it is worked out.' },
  { tag: 'M34', title: 'Feedback link', text: 'Help has a Send feedback link. It opens a prefilled GitHub issue with a short run summary; company and founder names are left out unless you opt in.' },
  { tag: 'M33', title: 'Sound, motion, era card and share card', text: 'Optional sound effects (off by default if your system asks for reduced motion), a card when a new era begins, a launch card for shipped products, and a share card at the end of a run. Reduced motion is respected everywhere.' },
  { tag: 'M32', title: 'Simple view', text: 'New players start in Simple, which shows only the few numbers that drive the next decision. Press V or use the S and D buttons in the top bar to switch.' },
  { tag: 'M31', title: 'Advisor and post-mortem', text: 'The Fix next panel on the Dashboard lists survival problems with a button to jump to each one. When a run ends, the post-mortem shows what went wrong and when.' },
];
