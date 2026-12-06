// One-off generator for tools/validate/frozenIds.ts and stackBaseline.ts. Run ONLY against the M14 content
// (git show <M14 commit>), never to "refresh" the baselines after adding nodes. Usage: tsx tools/validate/genBaselines.ts
import { writeFileSync } from 'node:fs';
import { gameData } from '../../src/data';
import { stackProfile } from './stack';

const q = (ids: string[]): string => ids.map((id) => `  '${id}',`).join('\n');
const header = (what: string): string =>
  `// ${what}\n// Generated once from the M14 content (tech-tree-v2.md §5). Do not regenerate after M15 content lands.\n`;

writeFileSync(
  new URL('./frozenIds.ts', import.meta.url),
  `${header('Ids that existed in the M14 content: none may be renamed or removed (ID_FREEZE).')}
export const FROZEN_NODE_IDS: readonly string[] = [\n${q(gameData.techTree.map((n) => n.id))}\n];
export const FROZEN_COMPONENT_IDS: readonly string[] = [\n${q(gameData.components.map((c) => c.id))}\n];
export const FROZEN_CATEGORY_IDS: readonly string[] = [\n${q(gameData.categories.map((c) => c.id))}\n];
export const FROZEN_GROUP_IDS: readonly string[] = [\n${q(gameData.doctrineGroups.map((g) => g.id))}\n];
`,
);

const profile = stackProfile(gameData.techTree, gameData.doctrineGroups);
const rows = Object.entries(profile)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([k, v]) => `  '${k}': ${Number(v).toFixed(4)},`)
  .join('\n');
writeFileSync(
  new URL('./stackBaseline.ts', import.meta.url),
  `${header('Best-case modifier stack per key in the M14 content (STACK_CAP baseline): |ln s| for mul keys, sum of |beneficial adds| for add keys.')}
import type { ModifierKey } from '../../src/sim/types/modifiers';

export const STACK_BASELINE: Readonly<Partial<Record<ModifierKey, number>>> = {\n${rows}\n};
`,
);
console.log('wrote frozenIds.ts and stackBaseline.ts');
