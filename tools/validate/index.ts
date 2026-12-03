// Data validator entry point (`npm run validate:data`): exits non-zero with readable errors.
import { gameData } from '../../src/data';
import { summarize, validateGameData } from './validate';

const { errors, warnings } = validateGameData(gameData);
const s = summarize(gameData);

console.log(
  `validate:data — ${s.nodes} nodes | ${Object.entries(s.byType).map(([k, v]) => `${k} ${v}`).join(', ')} | ` +
    `${s.doctrineGroups} doctrine groups (${s.doctrineOptions} options) | ${s.moonshots} moonshots | ` +
    `${s.categories} categories | ${s.components} components | ${s.segments} segments | ${s.archetypes} archetypes`,
);
console.log(`  by discipline: ${Object.entries(s.byDiscipline).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`  by era: ${Object.entries(s.byEra).map(([k, v]) => `E${k} ${v}`).join(', ')}`);

console.log(
  `  events: ${s.events.total} (${Object.entries(s.events.byMode).map(([k, v]) => `${k} ${v}`).join(', ')}; major ${s.events.major}) | ` +
    `by category: ${Object.entries(s.events.byCategory).map(([k, v]) => `${k} ${v}`).join(', ')}`,
);
console.log(`  events by earliest era: ${Object.entries(s.events.byEra).map(([k, v]) => `${k} ${v}`).join(', ')} | rival archetypes ${s.rivalArchetypes} (${s.rivalNames} names)`);

const m = s.meta;
console.log(
  `  meta: founder tree ${m.founderNodes} nodes (${Object.entries(m.founderByKind).map(([k, v]) => `${k} ${v}`).join(', ')}) | ` +
    `worst loadout ${m.worstLoadout.total.toFixed(3)} (${m.worstLoadout.traitId} + ${m.worstLoadout.passiveIds.join(', ')}) | ` +
    `${m.scenarios} scenarios (eras ${m.scenarioEras.join(',')}) | ` +
    `${m.achievements} achievements (${Object.entries(m.achievementsByTiming).map(([k, v]) => `${k} ${v}`).join(', ')}; hidden ${m.hiddenAchievements}, story ${m.storyAchievements}; ${m.lpAvailable} LP)`,
);

for (const w of warnings) console.warn(`  warning [${w.code}] ${w.message}`);
if (errors.length > 0) {
  console.error(`\n${errors.length} validation error(s):`);
  for (const e of errors) console.error(`  [${e.code}] ${e.message}`);
  process.exit(1);
}
console.log('  OK: all checks passed');
