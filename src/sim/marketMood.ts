// M28 C15 (held-fixes.md): the market mood chip, display only. Shown when |macro valuation − 1| ≥ ALERTS.mood.showAt
// or a boom or bust is running. Pure; `data` and `knobs` default to the shipped content.
import { gameData } from '../data';
import { ALERTS } from '../data/balance';
import type { AlertKnobs } from '../data/balance';
import type { DeepReadonly, GameData, GameState } from './types';

export interface MarketMoodView {
  /** Show the chip. */
  shown: boolean;
  /** Follows the valuation multiplier, not the phase: boom above 1 + showAt, bust below 1 - showAt, else calm. */
  tone: 'boom' | 'bust' | 'calm';
  /** The chip word: Boom / Bust follow the multiplier; the phase names the in-between weeks (Bubble, Slump, Peak, Dip). */
  word: string;
  /** world.macro.valuation: what company values are multiplied by now. */
  mult: number;
  /** Short chip text: "Boom ×1.62". */
  label: string;
  /** "Boom: valuations ×1.62. Rounds, IPOs and acquisitions price higher". */
  text: string;
  /** The running episode ("The Dot-Com Mania"; "Crash after The Dot-Com Mania" in its bust), null for a random recession or calm drift. */
  episode: string | null;
  /** "bubble building", "crash under way", "recession under way" or null in normal times. */
  phaseNote: string | null;
  /** Weeks left in the boom or bust (0 in normal times). */
  weeksLeft: number;
  /** Every macro effect, for the tooltip: [what, how much]. */
  effects: [string, string][];
}

/** ×1.62, ×1.9, ×1 (two decimals, trailing zeros dropped). */
const multText = (m: number): string => `×${String(Math.round(m * 100) / 100)}`;

const finite = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function marketMood(state: GameState, data: GameData = gameData, knobs: DeepReadonly<Pick<AlertKnobs, 'mood'>> = ALERTS): MarketMoodView {
  const macro = state.world.macro;
  const mult = finite(macro.valuation, 1);
  const phase = macro.phase;
  const band = knobs.mood.showAt;
  // M29 D7: the multiplier decides the tone. It ramps between phases, so the first weeks of a bubble can sit below 1.
  const tone: MarketMoodView['tone'] = mult >= 1 + band ? 'boom' : mult <= 1 - band ? 'bust' : 'calm';
  const shown = Math.abs(mult - 1) >= band || phase !== 'normal';
  const name = macro.episodeId === null ? null : (data.macroEpisodes.find((e) => e.id === macro.episodeId)?.name ?? macro.episodeId);
  const word =
    tone === 'boom' ? (phase === 'recession' ? 'Peak' : 'Boom') : tone === 'bust' ? (phase === 'bubble' ? 'Dip' : 'Bust') : phase === 'bubble' ? 'Bubble' : phase === 'recession' ? 'Slump' : 'Calm';
  const phaseNote = phase === 'bubble' ? 'bubble building' : phase === 'recession' ? (name === null ? 'recession under way' : 'crash under way') : null;
  const episode = name === null ? null : phase === 'recession' ? `Crash after ${name}` : name;
  const effect =
    mult > 1 ? 'Rounds, IPOs and acquisitions price higher' : mult < 1 ? 'Rounds, IPOs and acquisitions price lower' : 'Rounds, IPOs and acquisitions price at normal levels';
  const demand = finite(macro.demand, 1);
  const demandNow = finite(state.world.macroDemand, demand);
  const rate = finite(macro.rateAdd, 0) * 100;
  const rateText = Math.abs(rate) < 0.05 ? 'no change' : `${rate > 0 ? '+' : '-'}${String(Math.round(Math.abs(rate) * 10) / 10)} pt${Math.abs(rate) === 1 ? '' : 's'}`;
  const effects: [string, string][] = [
    ['Sales demand', `${multText(demand)}${Math.abs(demandNow - demand) >= 0.005 ? ` (${multText(demandNow)} with difficulty and market noise)` : ''}`],
    ['Loan rates', rateText],
    ['Credit limit', multText(finite(macro.credit, 1))],
    ['Company values', `${multText(mult)} (${effect.replace('Rounds, IPOs and acquisitions ', 'rounds, IPOs, acquisitions ')})`],
  ];
  return {
    shown,
    tone,
    word,
    mult,
    label: `${word} ${multText(mult)}`,
    text: `${word}: valuations ${multText(mult)}. ${effect}`,
    episode,
    phaseNote,
    weeksLeft: phase === 'normal' ? 0 : Math.max(0, macro.weeksLeft),
    effects,
  };
}
