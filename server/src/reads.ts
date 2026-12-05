// GET /boards/:board, GET /daily, GET /seasons (§8.3).
import { CONFIG } from './config';
import { boardRowOfPlayer, boardTop, currentSeason, listSeasons, seasonByNumber, type BoardKey, type BoardRow } from './db';
import type { Env } from './env';
import { error, json, withHeaders } from './http';
import { dailyClosesAt, dailySeed, isDateLabel, isWeekLabel, isoWeek, utcDate } from './periods';
import { isRankedDifficulty } from './schema';

const PLAYER_ID_RE = /^[A-Za-z0-9_-]{22}$/;

function rowView(r: BoardRow) {
  return {
    rank: r.rank,
    playerId: r.player_id,
    name: r.name,
    total: r.total,
    outcome: r.outcome,
    endTick: r.end_tick,
    runId: r.run_id,
    verifiedAt: r.verified_at,
  };
}

interface BoardPage {
  board: string;
  season: number | null;
  difficulty: string;
  period: string | null;
  rows: ReturnType<typeof rowView>[];
  players: number;
}

/** The Cache API exists in Workers but not in Node tests; boards just skip caching there. */
function defaultCache(): Cache | null {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return c?.default ?? null;
}

export async function getBoard(
  board: string,
  url: URL,
  env: Env,
  now: number,
  waitUntil: (p: Promise<unknown>) => void,
): Promise<Response> {
  if (board !== 'alltime' && board !== 'weekly' && board !== 'daily') return error(400, 'bad_query', 'Unknown board');
  const q = url.searchParams;
  const difficulty = q.get('difficulty') ?? '';
  if (!isRankedDifficulty(difficulty)) return error(400, 'bad_query', 'difficulty must be normal, hard or brutal');
  const seasonParam = q.get('season');
  if (seasonParam !== null && !/^[1-9][0-9]{0,5}$/.test(seasonParam)) return error(400, 'bad_query', 'Bad season');
  const player = q.get('player');
  if (player !== null && !PLAYER_ID_RE.test(player)) return error(400, 'bad_query', 'Bad player id');
  const periodParam = q.get('period');

  let key: BoardKey;
  let season: number | null = null;
  let period: string | null = null;
  if (board === 'daily') {
    period = periodParam ?? utcDate(now);
    if (!isDateLabel(period)) return error(400, 'bad_query', 'period must be YYYY-MM-DD');
    key = { board, difficulty, date: period };
  } else {
    const s = seasonParam !== null ? await seasonByNumber(env.DB, Number(seasonParam)) : await currentSeason(env.DB, now);
    if (s === null) return error(404, 'unknown_season', 'No such season');
    season = s.number;
    if (board === 'weekly') {
      period = periodParam ?? isoWeek(now);
      if (!isWeekLabel(period)) return error(400, 'bad_query', 'period must be YYYY-Www');
      key = { board, season, difficulty, week: period };
    } else {
      key = { board, season, difficulty };
    }
  }

  // Cached part: everything except `you`, keyed by the URL without `player`.
  const cacheUrl = new URL(url.toString());
  cacheUrl.searchParams.delete('player');
  cacheUrl.searchParams.sort();
  const cache = defaultCache();
  let page: BoardPage | null = null;
  const hit = cache === null ? undefined : await cache.match(cacheUrl.toString());
  if (hit !== undefined) page = await hit.json<BoardPage>();
  if (page === null) {
    const top = await boardTop(env.DB, key, CONFIG.boardPageSize);
    page = { board, season, difficulty, period, rows: top.rows.map(rowView), players: top.players };
    if (cache !== null) {
      const toCache = withHeaders(json(200, page), { 'Cache-Control': `public, max-age=${CONFIG.boardCacheSeconds}` });
      waitUntil(cache.put(cacheUrl.toString(), toCache));
    }
  }

  const youRow = player === null ? null : await boardRowOfPlayer(env.DB, key, player);
  return json(200, { ...page, you: youRow === null ? null : rowView(youRow) });
}

export async function getDaily(env: Env, now: number): Promise<Response> {
  const date = utcDate(now);
  return json(200, { date, seed: await dailySeed(env.DAILY_SECRET, date), closesAt: dailyClosesAt(date) });
}

export async function getSeasons(env: Env): Promise<Response> {
  const seasons = await listSeasons(env.DB);
  return json(
    200,
    seasons.map((s) => ({ number: s.number, rulesHash: s.rules_hash, startedAt: s.started_at, closesAt: s.closes_at })),
  );
}
