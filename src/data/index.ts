// Game content entry point: assembles `gameData` from the typed content files in this folder.
import type { GameData } from '../sim/types';
import { achievements } from './achievements';
import { archetypes } from './archetypes';
import { categories } from './categories';
import { components } from './components';
import { doctrineGroups } from './doctrines';
import { eras, macroEpisodes } from './eras';
import { founderTree } from './founderTree';
import { events } from './events';
import { names } from './names';
import { rivalArchetypes } from './rivals';
import { scenarios } from './scenarios';
import { segments } from './segments';
import { techTree } from './techTree';
import { weeklyBannedPairs, weeklyMutators } from './weeklyMutators';

export const gameData: GameData = {
  meta: {
    defaultCompanyName: 'Garage Computing',
  },
  scenarios,
  techTree,
  doctrineGroups,
  categories,
  components,
  segments,
  archetypes,
  names,
  events,
  rivalArchetypes,
  eras,
  macroEpisodes,
  founderTree,
  achievements,
  weeklyMutators,
  weeklyBannedPairs,
};

// Help → Learn content (docs/specs/tutorial.md §7). UI-only: not part of `gameData`, which the sim reads, so
// these are separate named exports. The modules have no side effects; a sim-only bundle tree-shakes them out.
export { glossary } from './glossary';
export type { GlossaryEntry, GlossaryId } from './glossary';
export { LEARN_SCREEN_IDS, screenGuides } from './screenGuides';
export type { LearnScreenId, ScreenGuide } from './screenGuides';
export { LEARN_PLACEHOLDER, LEARN_VALUES } from './learnValues';
export type { LearnValueKey } from './learnValues';
