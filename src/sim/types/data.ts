// Shape of game content (src/data/index.ts exports `gameData: GameData`).
import type {
  Component,
  DoctrineGroup,
  EraDef,
  EventDef,
  MacroEpisodeDef,
  NamePools,
  ProductCategory,
  RivalArchetypeDef,
  Segment,
  StrategyArchetype,
  TechNode,
} from './content';

import type { AchievementDef, FounderNodeDef, ScenarioDef } from './meta';

export type { ScenarioDef } from './meta';

export interface GameData {
  readonly meta: {
    readonly defaultCompanyName: string;
  };
  readonly scenarios: readonly ScenarioDef[];
  readonly techTree: readonly TechNode[];
  readonly doctrineGroups: readonly DoctrineGroup[];
  readonly categories: readonly ProductCategory[];
  readonly components: readonly Component[];
  readonly segments: readonly Segment[];
  readonly archetypes: readonly StrategyArchetype[];
  readonly names: NamePools;
  readonly events: readonly EventDef[];
  readonly rivalArchetypes: readonly RivalArchetypeDef[];
  readonly eras: readonly EraDef[];
  readonly macroEpisodes: readonly MacroEpisodeDef[];
  /** Meta-progression content (progression.md): founder tree nodes and achievements. */
  readonly founderTree: readonly FounderNodeDef[];
  readonly achievements: readonly AchievementDef[];
}
