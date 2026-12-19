// Data validator entry point (`npm run validate:data`): exits non-zero with readable errors.
import { readFileSync } from 'node:fs';
import { gameData, glossary, LEARN_SCREEN_IDS, LEARN_VALUES, screenGuides } from '../../src/data';
import { checkScreenIdsMatch, summarizeLearn, uiScreenIdsFromSource, validateLearn } from './learn';
import { summarize, validateGameData } from './validate';
import { summarizeWeekly } from './weekly';

const { errors, warnings } = validateGameData(gameData);

// Help → Learn content (not part of gameData). Screen ids must match the UI's SCREENS, read from source.
const learn = { glossary, screenGuides, values: LEARN_VALUES, screenIds: LEARN_SCREEN_IDS };
const learnErr = (code: string, message: string): void => void errors.push({ code, message });
validateLearn(learn, learnErr);
const storeSource = readFileSync(new URL('../../src/ui/store.ts', import.meta.url), 'utf8');
checkScreenIdsMatch(LEARN_SCREEN_IDS, uiScreenIdsFromSource(storeSource), learnErr);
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

const wk = summarizeWeekly(gameData);
console.log(`  weekly: ${wk.mutators} mutators, ${wk.bannedPairs} banned pairs, ${wk.pool} pool scenarios (≥ ${wk.minEligible} eligible each)`);

const l = summarizeLearn(learn);
console.log(
  `  learn: glossary ${l.glossary} entries (longest ${l.maxGlossaryWords} words) | ` +
    `screen guides ${l.screenGuides}/${LEARN_SCREEN_IDS.length} (longest ${l.maxGuideWords} words) | ${l.totalWords} words in all`,
);

for (const w of warnings) console.warn(`  warning [${w.code}] ${w.message}`);
if (errors.length > 0) {
  console.error(`\n${errors.length} validation error(s):`);
  for (const e of errors) console.error(`  [${e.code}] ${e.message}`);
  process.exit(1);
}
console.log('  OK: all checks passed');
