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
};
