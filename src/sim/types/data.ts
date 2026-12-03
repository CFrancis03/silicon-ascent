// Shape of game content (src/data/index.ts exports `gameData: GameData`). Placeholder for M0;
// content-specific types (tech nodes, segments, events, rivals, founders) are added as systems land.

export interface ScenarioDef {
  readonly id: string;
  readonly name: string;
  /** Absolute tick (weeks since 1978-01-02) the scenario starts at. */
  readonly startTick: number;
}

export interface GameData {
  readonly meta: {
    readonly defaultCompanyName: string;
  };
  readonly scenarios: readonly ScenarioDef[];
}
