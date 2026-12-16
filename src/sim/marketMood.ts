// M28 C15 (held-fixes.md): the market mood chip, display only. Shown when |macro valuation − 1| ≥ ALERTS.mood.showAt
// or a boom or bust is running. Pure; `data` and `knobs` default to the shipped content.
import { gameData } from '../data';
import { ALERTS } from '../data/balance';
import type { AlertKnobs } from '../data/balance';
import type { DeepReadonly, GameData, GameState } from './types';

export interface MarketMoodView {
  /** Show the chip. */
  shown: boolean;
  tone: 'boom' | 'bust' | 'calm';
  /** world.macro.valuation: what company values are multiplied by now. */
  mult: number;
  /** Short chip text: "Boom ×1.62". */
  label: string;
  /** "Boom: valuations ×1.62. Rounds, IPOs and acquisitions price higher". */
  text: string;
  /** The running episode ("Dot-com bubble"), null for a random recession or calm drift. */
  episode: string | null;
  /** Weeks left in the boom or bust (0 in normal times). */
  weeksLeft: number;
}

/** ×1.62, ×1.9, ×1 (two decimals, trailing zeros dropped). */
const multText = (m: number): string => `×${String(Math.round(m * 100) / 100)}`;

export function marketMood(state: GameState, data: GameData = gameData, knobs: DeepReadonly<Pick<AlertKnobs, 'mood'>> = ALERTS): MarketMoodView {
  const macro = state.world.macro;
  const mult = typeof macro.valuation === 'number' && Number.isFinite(macro.valuation) ? macro.valuation : 1;
  const phase = macro.phase;
  const tone: MarketMoodView['tone'] = phase === 'bubble' ? 'boom' : phase === 'recession' ? 'bust' : mult >= 1 + knobs.mood.showAt ? 'boom' : mult <= 1 - knobs.mood.showAt ? 'bust' : 'calm';
  const shown = Math.abs(mult - 1) >= knobs.mood.showAt || phase !== 'normal';
  const episode = macro.episodeId === null ? null : (data.macroEpisodes.find((e) => e.id === macro.episodeId)?.name ?? macro.episodeId);
  const head = tone === 'boom' ? 'Boom' : tone === 'bust' ? 'Bust' : 'Calm';
  const effect =
    mult > 1 ? 'Rounds, IPOs and acquisitions price higher' : mult < 1 ? 'Rounds, IPOs and acquisitions price lower' : 'Rounds, IPOs and acquisitions price at normal levels';
  return {
    shown,
    tone,
    mult,
    label: `${head} ${multText(mult)}`,
    text: `${head}: valuations ${multText(mult)}. ${effect}`,
    episode,
    weeksLeft: phase === 'normal' ? 0 : Math.max(0, macro.weeksLeft),
  };
}
