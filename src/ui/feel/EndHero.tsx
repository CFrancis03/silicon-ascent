import { useGameStore } from '../store';
import { formatMonthYear } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { CountUp } from './CountUp';
import { FEEL } from './config';
import { EraArt } from './eraArt';

const LOSS_LINE: Record<string, string> = {
  bankruptcy: 'The company went under',
  fired: 'Ousted by the board',
  timeout: 'Out of time',
  sold: 'Sold',
  retired: 'Retired early',
};
const pts = (n: number): string => Math.round(n).toLocaleString('en-US');
const year = (tick: number): string => formatMonthYear(tick).slice(-4);

/** Hero band at the top of the end-of-run screen: win with sun rays, loss in grey with smoke. */
export function EndHero() {
  const g = useGameStore((s) => s.game);
  if (!g?.outcome) return null;
  const o = g.outcome;
  const won = o.kind === 'victory';
  const y0 = Number(year(g.meta.startTick));
  const y1 = Number(year(g.tick));
  const years = Math.max(1, y1 - y0);
  const total = g.victory.score?.total ?? 0;
  return (
    <section className={`end-hero ${won ? 'is-win' : 'is-loss'}`} aria-label={won ? 'Victory' : 'Defeat'} data-testid="end-hero">
      <div className="end-hero-art" aria-hidden="true">
        {won && <i className="end-hero-rays" />}
        <EraArt era={g.world.era} />
        {!won && (
          <span className="end-hero-smoke">
            <i /><i /><i />
          </span>
        )}
      </div>
      <div className="end-hero-text">
        <h2 className="end-hero-title">{won ? `${PATH_LABEL[o.path]} victory` : (LOSS_LINE[o.reason] ?? 'Defeat')}</h2>
        <p className="end-hero-sub">
          {g.company.name}, {String(y0)}-{String(y1)} ({String(years)} {years === 1 ? 'year' : 'years'})
        </p>
        <p className="end-hero-score">
          <span className="muted">Score</span> <Tooltip content={<Breakdown rows={[['Final score (see the breakdown below)', pts(total)], ['Difficulty', g.difficulty]]} />}>
            <span><CountUp className="num" value={total} format={pts} fromZero ms={FEEL.scoreCountMs} /></span>
          </Tooltip>
        </p>
      </div>
    </section>
  );
}
