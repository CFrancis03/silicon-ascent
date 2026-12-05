// Leaderboard screen (docs/specs/leaderboard.md §6, §8.3): board tabs (all-time / weekly / daily), difficulty tabs,
// a season picker, your row highlighted, and loading / empty / error / offline states.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { Tabs } from '../components/Tabs';
import { useSeasonStore } from './seasonStore';
import { fmtNum, formatDate } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { ApiError, BOARD_KINDS, RANKED_DIFFICULTIES, errorText, getBoard, getDaily, getSeasons } from './api';
import type { BoardKind, BoardResponse, BoardRow, DailyInfo, RankedDifficulty, SeasonInfo } from './api';
import { NOT_CONFIGURED, leaderboardConfigured } from './config';
import { useIdentity } from './identity';
import { NameField } from './NameField';
import { startRankedRun } from './startRanked';

const BOARD_LABEL: Record<BoardKind, string> = { alltime: 'All-time', weekly: 'Weekly', daily: 'Daily' };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** `victory:marketCap` -> "Victory: Market cap"; `defeat:bankruptcy` -> "Defeat: bankruptcy". */
function outcomeLabel(key: string): string {
  const [kind, rest = ''] = key.split(':');
  if (kind === 'victory') return `Victory: ${(PATH_LABEL as Record<string, string>)[rest] ?? rest}`;
  return `Defeat: ${rest}`;
}

type Load<T> = { status: 'loading' } | { status: 'error'; error: unknown } | { status: 'ready'; data: T };

/** Runs `fn` whenever `deps` (serialisable) change or reload is called; answers of stale requests are ignored. */
function useLoad<T>(fn: () => Promise<T>, deps: readonly unknown[]): [Load<T>, () => void] {
  const [done, setDone] = useState<{ key: string; result: Exclude<Load<T>, { status: 'loading' }> } | null>(null);
  const [n, setN] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const key = `${JSON.stringify(deps)}#${String(n)}`;
  useEffect(() => {
    let live = true;
    fnRef.current().then(
      (data) => {
        if (live) setDone({ key, result: { status: 'ready', data } });
      },
      (error: unknown) => {
        if (live) setDone({ key, result: { status: 'error', error } });
      },
    );
    return () => {
      live = false;
    };
  }, [key]);
  const state: Load<T> = done !== null && done.key === key ? done.result : { status: 'loading' };
  return [state, useCallback(() => setN((v) => v + 1), [])];
}

function ErrorBox({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = error instanceof ApiError && (error.kind === 'offline' || error.kind === 'timeout');
  return (
    <div role="alert" className="alert alert-bad lb-error" data-testid={offline ? 'lb-offline' : 'lb-error'}>
      <strong>{offline ? 'Offline.' : 'The leaderboard had a problem.'}</strong> {errorText(error)}
      <p>
        <button type="button" onClick={onRetry}>Retry</button>
      </p>
    </div>
  );
}

function columns(): Column<BoardRow>[] {
  return [
    { id: 'rank', header: '#', label: 'Rank', width: '56px', align: 'right', cell: (r) => r.rank, sortValue: (r) => r.rank },
    {
      id: 'name',
      header: 'Player',
      width: 'minmax(0, 2fr)',
      cell: (r) => r.name,
      sortValue: (r) => r.name.toLowerCase(),
    },
    {
      id: 'total',
      header: 'Score',
      width: '110px',
      align: 'right',
      headerTip: 'Verified by the server, which replays the run. Score = outcome + wealth + tech + market + speed, times the difficulty multiplier.',
      cell: (r) => (
        <Tooltip content={<Breakdown rows={[['Verified score', Math.round(r.total).toLocaleString('en-US')], ['Run', r.runId]]} />}>
          <span className="num">{fmtNum(r.total, 0)}</span>
        </Tooltip>
      ),
      sortValue: (r) => r.total,
    },
    { id: 'outcome', header: 'Result', width: 'minmax(0, 1.4fr)', cell: (r) => outcomeLabel(r.outcome), sortValue: (r) => r.outcome },
    {
      id: 'end',
      header: 'Finished',
      width: '110px',
      headerTip: 'The in-game date the run ended. Ties on score go to the run that finished sooner.',
      cell: (r) => formatDate(r.endTick),
      sortValue: (r) => r.endTick,
    },
  ];
}

const COLUMNS = columns();

function BoardView({ board, difficulty, season }: { board: BoardKind; difficulty: RankedDifficulty; season: number | null }) {
  const playerId = useIdentity((s) => s.playerId);
  const [state, reload] = useLoad<BoardResponse>(() => getBoard({ board, difficulty, season, player: playerId }), [board, difficulty, season, playerId]);
  const rows = useMemo(() => (state.status === 'ready' ? state.data.rows : []), [state]);
  const you = state.status === 'ready' ? state.data.you : null;
  const youOutside = you !== null && !rows.some((r) => r.playerId === you.playerId);
  const rowClassName = useCallback((r: BoardRow) => (playerId !== null && r.playerId === playerId ? 'is-me lb-me' : undefined), [playerId]);
  const rowKey = useCallback((r: BoardRow) => r.runId, []);

  if (state.status === 'loading') return <p role="status" className="muted lb-state">Loading the {BOARD_LABEL[board].toLowerCase()} board...</p>;
  if (state.status === 'error') return <ErrorBox error={state.error} onRetry={reload} />;
  const d = state.data;
  return (
    <div className="lb-board">
      <p className="hint">
        <span className="num">{d.players}</span> {d.players === 1 ? 'player' : 'players'} on {BOARD_LABEL[board].toLowerCase()} {cap(difficulty)}, season {d.season}
        {board !== 'alltime' ? `, ${d.period}` : ''}.
      </p>
      {rows.length === 0 ? (
        <p className="muted lb-state" data-testid="lb-empty">No verified runs on this board yet. Be the first.</p>
      ) : (
        <div className="lb-table">
          <DataTable<BoardRow>
            rows={rows}
            columns={COLUMNS}
            rowKey={rowKey}
            label={`${BOARD_LABEL[board]} ${difficulty} leaderboard`}
            defaultSort={[{ id: 'rank', dir: 'asc' }]}
            rowClassName={rowClassName}
          />
        </div>
      )}
      {youOutside && (
        <div className="lb-you panel is-me lb-me" data-testid="lb-you" aria-label="Your best run">
          <span>
            <strong>You:</strong> #{you.rank} {you.name}
          </span>
          <span className="num">{fmtNum(you.total, 0)}</span>
          <span>{outcomeLabel(you.outcome)}</span>
        </div>
      )}
    </div>
  );
}

function DailyBar({ difficulty, daily, error, onRetry }: { difficulty: RankedDifficulty; daily: DailyInfo | null; error: unknown; onRetry: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="lb-daily panel" aria-label="Daily seed">
      {daily !== null ? (
        <>
          <span>
            Daily seed for <strong className="num">{daily.date}</strong> (UTC):{' '}
            <Tooltip content="Everyone plays this seed: the same start for everyone, but the luck after that (events, market swings, rival moves) is your own. It is revealed at 00:00 UTC. Your best run on it lands on the Daily board.">
              <strong className="num" data-testid="daily-seed">{daily.seed}</strong>
            </Tooltip>
          </span>
          <button
            type="button"
            className="primary"
            onClick={() => void startRankedRun(difficulty, daily.seed).then(setErr)}
          >
            Play daily ({cap(difficulty)})
          </button>
        </>
      ) : error !== null ? (
        <span role="alert">
          {errorText(error)} <button type="button" className="link" onClick={onRetry}>Retry</button>
        </span>
      ) : (
        <span role="status" className="muted">Loading today's seed...</span>
      )}
      {err !== null && <p role="alert" className="alert alert-bad">{err}</p>}
    </div>
  );
}

function SeasonPicker({ seasons, value, onChange }: { seasons: readonly SeasonInfo[]; value: number | null; onChange: (n: number | null) => void }) {
  const sorted = [...seasons].sort((a, b) => b.number - a.number);
  return (
    <label className="lb-season">
      <Tooltip content="A new season starts whenever the game rules change, so scores in one season are always comparable. Older seasons are kept for a while." variant="control">
        <span>Season</span>
      </Tooltip>{' '}
      <select aria-label="Season" value={value === null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
        <option value="">Current</option>
        {sorted.map((s) => (
          <option key={s.number} value={s.number}>
            Season {s.number}{s.closesAt !== null ? ' (closing)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

function IdentityPanel() {
  const playerId = useIdentity((s) => s.playerId);
  const secret = useIdentity((s) => s.secret);
  const refreshId = useIdentity((s) => s.refreshId);
  const exportJson = useIdentity((s) => s.exportJson);
  const importJson = useIdentity((s) => s.importJson);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    void refreshId();
  }, [refreshId]);
  return (
    <section className="panel lb-identity" aria-label="Your leaderboard identity">
      <h3 className="panel-title">You</h3>
      <NameField />
      <p className="hint">
        Anonymous id:{' '}
        <Tooltip content="Derived from a secret kept in this browser. No account, no email. Export it to use the same identity elsewhere.">
          <span className="num">{playerId ?? (secret === null ? 'created when you first submit' : '...')}</span>
        </Tooltip>
      </p>
      <div className="action-row">
        <button
          type="button"
          disabled={secret === null}
          onClick={() => {
            const text = exportJson();
            if (text === null) return;
            const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'silicon-ascent-identity.json';
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Export identity
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>Import identity...</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Import identity file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void file.text().then((t) => setMsg(importJson(t) ?? 'Identity imported.'));
          }}
        />
      </div>
      {msg !== null && <p role="status" className="hint">{msg}</p>}
    </section>
  );
}

export function Leaderboard() {
  const [board, setBoard] = useState<BoardKind>('alltime');
  const [difficulty, setDifficulty] = useState<RankedDifficulty>('normal');
  const [season, setSeason] = useState<number | null>(null);
  const [seasons] = useLoad<SeasonInfo[]>(() => (leaderboardConfigured() ? getSeasons() : Promise.resolve([])), []);
  const [daily, reloadDaily] = useLoad<DailyInfo | null>(() => (board === 'daily' ? getDaily() : Promise.resolve(null)), [board]);
  const refreshId = useIdentity((s) => s.refreshId);
  useEffect(() => {
    void refreshId();
  }, [refreshId]);
  const seasonList = seasons.status === 'ready' ? seasons.data : null;
  useEffect(() => {
    if (seasonList) useSeasonStore.getState().setFrom(seasonList);
  }, [seasonList]);

  if (!leaderboardConfigured()) {
    return (
      <section className="panel" aria-label="Leaderboard" data-testid="lb-not-configured">
        <h3 className="panel-title">Leaderboard</h3>
        <p className="muted">{NOT_CONFIGURED}. The game works fully offline; this build has no leaderboard server.</p>
      </section>
    );
  }
  const body = (
    <>
      <Tabs
        label="Difficulty"
        value={difficulty}
        onChange={(id) => setDifficulty(id as RankedDifficulty)}
        items={RANKED_DIFFICULTIES.map((d) => ({
          id: d,
          label: cap(d),
          content: (
            <>
              {board === 'daily' && (
                <DailyBar
                  difficulty={d}
                  daily={daily.status === 'ready' ? daily.data : null}
                  error={daily.status === 'error' ? daily.error : null}
                  onRetry={reloadDaily}
                />
              )}
              <BoardView board={board} difficulty={d} season={season} />
            </>
          ),
        }))}
      />
    </>
  );
  return (
    <div className="lb">
      <div className="lb-main panel" aria-label="Leaderboard">
        <header className="lb-head">
          <h3 className="panel-title">Leaderboard</h3>
          <SeasonPicker seasons={seasons.status === 'ready' ? seasons.data : []} value={season} onChange={setSeason} />
        </header>
        <Tabs
          label="Board"
          value={board}
          onChange={(id) => setBoard(id as BoardKind)}
          items={BOARD_KINDS.map((b) => ({ id: b, label: BOARD_LABEL[b], content: body }))}
        />
      </div>
      <IdentityPanel />
    </div>
  );
}
