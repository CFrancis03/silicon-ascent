// Game content entry point: assembles `gameData` from the typed content files in this folder.
import type { GameData } from '../sim/types';
import { archetypes } from './archetypes';
import { categories } from './categories';
import { components } from './components';
import { doctrineGroups } from './doctrines';
import { names } from './names';
import { segments } from './segments';
import { techTree } from './techTree';

export const gameData: GameData = {
  meta: {
    defaultCompanyName: 'Garage Computing',
  },
  scenarios: [],
  techTree,
  doctrineGroups,
  categories,
  components,
  segments,
  archetypes,
  names,
};
