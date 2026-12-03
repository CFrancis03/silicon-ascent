// Era and macro-cycle definitions (docs/specs/events-eras.md §3). Era windows are the earliest/latest calendar year
// an era may start; the world system transitions on tech progress inside the window. Numeric macro levels live in
// BALANCE.world.episodes; the ids here are the contract that event conditions refer to.
import type { EraDef, MacroEpisodeDef } from '../sim/types/content';

export const eras: EraDef[] = [
  {
    era: 1, id: 'garage', name: 'The Garage Era', startYear: 1978, window: null,
    themes: ['hobbyist', 'kits', 'cassette', 'bbs'],
    blurb: 'Computers are kits and curiosities, sold by mail to people who own a soldering iron.',
  },
  {
    era: 2, id: 'desktop', name: 'The Desktop Era', startYear: 1985, window: [1983, 1988],
    themes: ['personal_computer', 'floppy', 'gui', 'office'],
    blurb: 'The beige box reaches every office and many living rooms; software becomes a business of its own.',
  },
  {
    era: 3, id: 'internet', name: 'The Network Era', startYear: 1995, window: [1992, 1998],
    themes: ['internet', 'browser', 'dotcom', 'multimedia'],
    blurb: 'Everything gets a modem and a web address; money chases anything with a domain name.',
  },
  {
    era: 4, id: 'mobile', name: 'The Mobile Era', startYear: 2005, window: [2002, 2008],
    themes: ['smartphone', 'social', 'broadband', 'app_store'],
    blurb: 'Computing moves into pockets and social graphs; platforms start taking a cut of everything.',
  },
  {
    era: 5, id: 'cloud', name: 'The Cloud Era', startYear: 2015, window: [2012, 2018],
    themes: ['cloud', 'saas', 'big_data', 'deep_learning'],
    blurb: 'Compute is rented by the hour, data is the new oil, and regulators finally notice.',
  },
  {
    era: 6, id: 'ai', name: 'The Intelligence Era', startYear: 2025, window: [2022, 2028],
    themes: ['foundation_models', 'agents', 'robotics', 'energy'],
    blurb: 'Machines write, reason and drive; the frontier is limited by electricity and trust.',
  },
];

export const macroEpisodes: MacroEpisodeDef[] = [
  { id: 'dotcom', name: 'The Dot-Com Mania', era: 3, window: [1997, 1999], hasBubble: true,
    bubbleEventId: 'dotcom_mania', bustEventId: 'dotcom_crash' },
  { id: 'creditCrunch', name: 'The Credit Crunch', era: 4, window: [2007, 2009], hasBubble: false,
    bubbleEventId: null, bustEventId: 'credit_crunch' },
  { id: 'crypto', name: 'The Token Bubble', era: 5, window: [2017, 2021], hasBubble: true,
    bubbleEventId: 'crypto_mania', bustEventId: 'crypto_winter' },
  { id: 'aiBoom', name: 'The Intelligence Boom', era: 6, window: [2026, 2032], hasBubble: true,
    bubbleEventId: 'ai_boom_mania', bustEventId: 'ai_bust' },
];
