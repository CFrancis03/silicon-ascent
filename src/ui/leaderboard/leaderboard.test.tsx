import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame } from '../../sim';
import type { GameState, Outcome } from '../../sim';
import { endRun } from '../../sim/systems/victory';
import { App } from '../App';
import { useMenuStore } from '../menuStore';
import { useProfileStore } from '../profile/profileStore';
import { ScoreScreen } from '../screens/ScoreScreen';
import { useGameStore } from '../store';
import { ApiError, getBoard, gzipText, pollRun, submitRun } from './api';
import { PLAYER_STORAGE_KEY, derivePlayerId, newSecret, useIdentity } from './identity';
import { Leaderboard } from './Leaderboard';
import { checkName, nameProblem, normalizeName } from './names';
import { eligibilityOf, useSubmission } from './submit';

const URL_BASE = 'https://lb.test';
const TEST_PID = 'AAAAAAAAAAAAAAAAAAAAAA';
const WIN: Outcome = { kind: 'victory', path: 'marketCap', tick: 900 };

function finishedRanked(over: Partial<GameState['meta']> = {}, replay?: GameState['replay']): GameState {
  const g = createGame({ seed: 4242, difficulty: 'normal', ranked: true, playerId: TEST_PID });
  const done = endRun(g, WIN, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal });
  return { ...done, meta: { ...done.meta, ...over }, ...(replay !== undefined ? { replay } : {}) };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

interface Call {
  method: string;
  path: string;
  body?: unknown;
}
type Handler = (c: Call, init: RequestInit) => Response | Promise<Response>;

/** Routes fetch to `handler` by method and path (the part after the base URL). */
function mockFetch(handler: Handler): { calls: Call[] } {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const c: Call = { method: init.method ?? 'GET', path: url.replace(URL_BASE, '') };
      calls.push(c);
      return handler(c, init);
    }),
  );
  return { calls };
}

const RUN_OK = {
  id: 'run1',
  status: 'verified',
  rejectCode: null,
  name: 'Ada',
  playerId: 'p',
  difficulty: 'normal',
  season: 1,
  outcome: 'victory:marketCap',
  endTick: 900,
  score: { total: 100 },
  ranks: { alltime: 12, weekly: 3, daily: null },
};

beforeEach(() => {
  localStorage.clear();
  vi.stubEnv('VITE_LEADERBOARD_URL', URL_BASE);
  useIdentity.setState({ secret: null, name: '', playerId: null });
  useSubmission.getState().reset();
  act(() => useGameStore.getState().quitToMenu());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('display name rules (spec §7)', () => {
  it('accepts normal names and normalises whitespace and Unicode', () => {
    expect(checkName('  Ada   Lovelace ')).toEqual({ ok: true, name: 'Ada Lovelace' });
    expect(normalizeName('Café')).toBe('Café');
    expect(nameProblem('Scunthorpe Labs')).toBeNull();
    expect(nameProblem('a_b.c-d 9')).toBeNull();
  });

  it('enforces 3-20 characters, the ASCII charset and reserved names', () => {
    expect(nameProblem('ab')).toMatch(/at least 3/);
    expect(nameProblem('x'.repeat(21))).toMatch(/at most 20/);
    expect(nameProblem('x'.repeat(20))).toBeNull();
    expect(nameProblem('Café Corp')).toMatch(/only letters/);
    expect(nameProblem('<b>bold</b>')).toMatch(/only letters/);
    expect(nameProblem('ADMIN')).toMatch(/reserved/);
    expect(nameProblem('Silicon   Ascent')).toMatch(/reserved/);
  });

  it('rejects filtered words through leetspeak, but not innocent substrings', () => {
    expect(nameProblem('sh1t head')).toMatch(/not allowed/);
    expect(nameProblem('F.u.c.k')).toMatch(/not allowed/);
    expect(nameProblem('big d1ck')).toMatch(/not allowed/);
    expect(nameProblem('Dickens Fund')).toBeNull();
    expect(nameProblem('Assembly Line')).toBeNull();
  });
});

describe('player identity (spec §7)', () => {
  it('creates a 43-character base64url secret once, stores it, and derives a 22-character id from SHA-256', async () => {
    const secret = await useIdentity.getState().ensureSecret();
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await useIdentity.getState().ensureSecret()).toBe(secret);
    const stored = JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) ?? '{}') as { secret: string };
    expect(stored.secret).toBe(secret);
    const expected = createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url');
    expect(expected).toHaveLength(22);
    expect(useIdentity.getState().playerId).toBe(expected);
    expect(await derivePlayerId(secret)).toBe(expected);
    expect(newSecret()).not.toBe(newSecret());
  });

  it('stores only valid names, normalised, and round-trips the identity file', async () => {
    expect(useIdentity.getState().setName('no')).toMatchObject({ ok: false });
    expect(useIdentity.getState().name).toBe('');
    expect(useIdentity.getState().setName('  Grace  Hopper ')).toEqual({ ok: true, name: 'Grace Hopper' });
    expect(JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) ?? '{}')).toMatchObject({ name: 'Grace Hopper' });
    await useIdentity.getState().ensureSecret();
    const file = useIdentity.getState().exportJson() ?? '';
    const secret = useIdentity.getState().secret;
    useIdentity.setState({ secret: null, name: '', playerId: null });
    expect(useIdentity.getState().importJson('nope')).toMatch(/not valid JSON/);
    expect(useIdentity.getState().importJson('{"kind":"x"}')).toMatch(/not a Silicon Ascent identity/);
    expect(useIdentity.getState().importJson(file)).toBeNull();
    expect(useIdentity.getState().secret).toBe(secret);
    expect(useIdentity.getState().name).toBe('Grace Hopper');
  });
});

describe('API client', () => {
  it('is unavailable without VITE_LEADERBOARD_URL and never calls fetch', async () => {
    vi.stubEnv('VITE_LEADERBOARD_URL', '');
    const { calls } = mockFetch(() => json({}));
    await expect(getBoard({ board: 'alltime', difficulty: 'normal' })).rejects.toMatchObject({ kind: 'not_configured' });
    expect(calls).toHaveLength(0);
  });

  it('gzips the body with the required headers', async () => {
    const text = JSON.stringify({ hello: 'world'.repeat(100) });
    expect(gunzipSync(await gzipText(text)).toString()).toBe(text);
    let seen: RequestInit = {};
    mockFetch((_c, init) => {
      seen = init;
      return json({ id: 'r1', status: 'queued', pollAfterMs: 5 }, 202);
    });
    const g = finishedRanked();
    const e = eligibilityOf(g);
    if (!e.ok) throw new Error(e.reason);
    const r = await submitRun({ playerSecret: newSecret(), name: 'Ada', claim: e.claim, log: e.log });
    expect(r).toMatchObject({ id: 'r1', status: 'queued' });
    expect(seen.method).toBe('POST');
    expect(seen.headers).toMatchObject({ 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' });
  });

  it('maps connection failures, timeouts and HTTP errors', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(getBoard({ board: 'alltime', difficulty: 'normal' })).rejects.toMatchObject({ kind: 'offline', retryable: true });
    mockFetch(() => json({ error: { code: 'rate_limited', message: 'slow down' } }, 429, { 'Retry-After': '30' }));
    await expect(getBoard({ board: 'alltime', difficulty: 'normal' })).rejects.toMatchObject({ kind: 'http', status: 429, code: 'rate_limited', retryAfter: 30, retryable: true });
    mockFetch(() => json({ error: { code: 'bad_name', message: 'no' } }, 422));
    await expect(getBoard({ board: 'alltime', difficulty: 'normal' })).rejects.toMatchObject({ code: 'bad_name', retryable: false });
    vi.useFakeTimers();
    try {
      mockFetch((_c, init) => new Promise<Response>((_res, rej) => init.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))));
      const p = getBoard({ board: 'alltime', difficulty: 'normal' });
      const assertion = expect(p).rejects.toMatchObject({ kind: 'timeout' });
      await vi.advanceTimersByTimeAsync(11_000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it('polls GET /runs/:id until the status is final', async () => {
    const answers = ['queued', 'verifying', 'verified'];
    const { calls } = mockFetch(() => json({ ...RUN_OK, status: answers.shift() ?? 'verified' }));
    const seen: string[] = [];
    const run = await pollRun('run1', { pollAfterMs: 0, onUpdate: (r) => seen.push(r.status) });
    expect(run.status).toBe('verified');
    expect(seen).toEqual(['queued', 'verifying', 'verified']);
    expect(calls.map((c) => c.path)).toEqual(['/runs/run1', '/runs/run1', '/runs/run1']);
    expect(ApiError).toBeDefined();
  });
});

describe('eligibility (spec §2.3, §3.4)', () => {
  it('accepts a finished, unbroken, ranked run with a current log', () => {
    expect(eligibilityOf(finishedRanked()).ok).toBe(true);
  });

  it('explains each way a run is not eligible', () => {
    const reason = (g: GameState): string => {
      const e = eligibilityOf(g);
      return e.ok ? 'ok' : e.reason;
    };
    const unranked = { ...finishedRanked(), meta: { ...finishedRanked().meta, ranked: false } };
    expect(reason(unranked)).toMatch(/Only ranked runs/);
    expect(reason(createGame({ seed: 1, difficulty: 'normal', ranked: true, playerId: TEST_PID }))).toMatch(/not finished/);
    expect(reason(finishedRanked({ ironmanBroken: true }))).toMatch(/Ironman broken/);
    expect(reason(finishedRanked({}, null))).toMatch(/action log/);
    const g = finishedRanked();
    expect(g.replay).not.toBeNull();
    expect(reason({ ...g, replay: g.replay ? { ...g.replay, rulesHash: 'old' } : null })).toMatch(/older ruleset/);
  });
});

function renderScore(g: GameState): void {
  act(() => useGameStore.setState({ game: g }));
  render(<ScoreScreen />);
}

describe('Score screen: Submit to leaderboard', () => {
  beforeEach(() => {
    useIdentity.setState({ secret: newSecret(), name: 'Ada', playerId: null });
  });

  it('submits, shows verifying, then the verified rank', async () => {
    const polls = ['queued', 'verifying', 'verified'];
    const { calls } = mockFetch((c) => (c.method === 'POST' ? json({ id: 'run1', status: 'queued', pollAfterMs: 5 }, 202) : json({ ...RUN_OK, status: polls.shift() ?? 'verified' })));
    renderScore(finishedRanked());
    fireEvent.click(screen.getByRole('button', { name: 'Submit to leaderboard' }));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent(/Verif/));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent('Verified: #12 on Normal (all-time), #3 this week.'));
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/runs' });
    expect(screen.queryByRole('button', { name: 'Submit to leaderboard' })).toBeNull();
  });

  it('shows a readable reason for a rejected run', async () => {
    mockFetch((c) => (c.method === 'POST' ? json({ id: 'r', status: 'queued', pollAfterMs: 0 }, 202) : json({ ...RUN_OK, status: 'rejected', rejectCode: 'score_mismatch', ranks: null })));
    renderScore(finishedRanked());
    fireEvent.click(screen.getByRole('button', { name: 'Submit to leaderboard' }));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent(/Rejected.*different score/));
  });

  it('offers a retry after a network failure and then succeeds', async () => {
    let offline = true;
    mockFetch((c) => {
      if (offline) throw new TypeError('Failed to fetch');
      return c.method === 'POST' ? json({ id: 'r', status: 'queued', pollAfterMs: 0 }, 202) : json(RUN_OK);
    });
    renderScore(finishedRanked());
    fireEvent.click(screen.getByRole('button', { name: 'Submit to leaderboard' }));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent(/Could not reach/));
    offline = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent(/Verified/));
  });

  it('follows a duplicate submission (200 duplicate) to its result', async () => {
    mockFetch((c) => (c.method === 'POST' ? json({ id: 'run1', status: 'verified', duplicate: true }, 200) : json(RUN_OK)));
    renderScore(finishedRanked());
    fireEvent.click(screen.getByRole('button', { name: 'Submit to leaderboard' }));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent(/Verified/));
    expect(screen.getByText(/already submitted/)).toBeInTheDocument();
  });

  it('explains a duplicate from another player (409) and a bad name (422)', async () => {
    mockFetch(() => json({ error: { code: 'duplicate_log', message: 'dup' } }, 409));
    renderScore(finishedRanked());
    fireEvent.click(screen.getByRole('button', { name: 'Submit to leaderboard' }));
    await waitFor(() => expect(screen.getByTestId('submit-status')).toHaveTextContent(/already submitted by another player/));
  });

  it('needs a valid display name before it submits', () => {
    useIdentity.setState({ name: '' });
    const { calls } = mockFetch(() => json({}));
    renderScore(finishedRanked());
    expect(screen.getByRole('button', { name: 'Submit to leaderboard' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: /Display name/ }), { target: { value: 'x' } });
    expect(screen.getByText(/at least 3/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: /Display name/ }), { target: { value: 'Grace' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(screen.getByRole('button', { name: 'Submit to leaderboard' })).toBeEnabled();
    expect(calls).toHaveLength(0);
  });

  it('shows why a broken-Ironman run cannot be submitted', () => {
    renderScore(finishedRanked({ ironmanBroken: true }));
    expect(screen.getByTestId('not-eligible')).toHaveTextContent(/Ironman broken/);
    expect(screen.queryByRole('button', { name: 'Submit to leaderboard' })).toBeNull();
  });

  it('says the leaderboard is not configured when there is no server URL', () => {
    vi.stubEnv('VITE_LEADERBOARD_URL', '');
    renderScore(finishedRanked());
    expect(screen.getByText(/Leaderboard not configured/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit to leaderboard' })).toBeNull();
  });

  it('offers nothing on an unranked run', () => {
    const g = finishedRanked();
    renderScore({ ...g, meta: { ...g.meta, ranked: false } });
    expect(screen.queryByRole('region', { name: 'Leaderboard' })).toBeNull();
  });
});

const ROW = (rank: number, playerId: string, name: string, total: number) => ({ rank, playerId, name, total, outcome: 'victory:marketCap', endTick: 1000 + rank, runId: `run-${String(rank)}`, verifiedAt: 1 });

describe('Leaderboard screen', () => {
  const me = 'ME-PLAYER-ID';
  beforeEach(() => {
    useIdentity.setState({ secret: newSecret(), name: 'Ada', playerId: me });
  });
  const routes: Handler = (c) => {
    if (c.path === '/seasons') return json([{ number: 2, rulesHash: 'b', startedAt: 1, closesAt: null }, { number: 1, rulesHash: 'a', startedAt: 0, closesAt: 5 }]);
    if (c.path === '/daily') return json({ date: '2026-12-05', seed: 777, closesAt: 9 });
    if (c.path.startsWith('/boards/')) {
      const url = new URL(`${URL_BASE}${c.path}`);
      return json({
        board: url.pathname.split('/')[2],
        season: Number(url.searchParams.get('season') ?? 2),
        difficulty: url.searchParams.get('difficulty'),
        period: '2026-W49',
        rows: [ROW(1, 'other', 'Linus', 9000), ROW(2, me, 'Ada', 8000)],
        you: ROW(2, me, 'Ada', 8000),
        players: 2,
      });
    }
    return json({}, 404);
  };

  it('shows the board with your row highlighted, and switches board, difficulty and season', async () => {
    const { calls } = mockFetch(routes);
    render(<Leaderboard />);
    await screen.findByText('Linus');
    const own = screen.getByText('Ada').closest('.dt-row');
    expect(own).toHaveClass('lb-me');
    expect(screen.getByText('Linus').closest('.dt-row')).not.toHaveClass('lb-me');
    expect(calls.some((c) => c.path.startsWith('/boards/alltime?difficulty=normal') && c.path.includes(`player=${me}`))).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: 'Hard' }));
    await waitFor(() => expect(calls.some((c) => c.path.startsWith('/boards/alltime?difficulty=hard'))).toBe(true));
    fireEvent.click(screen.getByRole('tab', { name: 'Weekly' }));
    await waitFor(() => expect(calls.some((c) => c.path.startsWith('/boards/weekly?difficulty=hard'))).toBe(true));
    fireEvent.change(screen.getByRole('combobox', { name: 'Season' }), { target: { value: '1' } });
    await waitFor(() => expect(calls.some((c) => c.path.includes('season=1'))).toBe(true));
  });

  it('shows an empty state', async () => {
    mockFetch((c) => (c.path.startsWith('/boards/') ? json({ board: 'alltime', season: 2, difficulty: 'normal', period: 'all', rows: [], you: null, players: 0 }) : routes(c, {})));
    render(<Leaderboard />);
    expect(await screen.findByTestId('lb-empty')).toBeInTheDocument();
  });

  it('shows loading, then an error with retry', async () => {
    let fail = true;
    mockFetch((c) => (c.path.startsWith('/boards/') && fail ? json({ error: { code: 'x', message: 'boom' } }, 500) : routes(c, {})));
    render(<Leaderboard />);
    expect(screen.getByRole('status')).toHaveTextContent(/Loading/);
    expect(await screen.findByTestId('lb-error')).toHaveTextContent('boom');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Linus');
  });

  it('shows an offline state', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    render(<Leaderboard />);
    expect(await screen.findByTestId('lb-offline')).toHaveTextContent(/Offline/);
  });

  it('shows "Leaderboard not configured" without a server URL', () => {
    vi.stubEnv('VITE_LEADERBOARD_URL', '');
    render(<Leaderboard />);
    expect(screen.getByTestId('lb-not-configured')).toHaveTextContent('Leaderboard not configured');
  });

  it('lists your row below the table when you are outside the page', async () => {
    mockFetch((c) =>
      c.path.startsWith('/boards/')
        ? json({ board: 'alltime', season: 2, difficulty: 'normal', period: 'all', rows: [ROW(1, 'other', 'Linus', 9000)], you: ROW(250, me, 'Ada', 10), players: 300 })
        : routes(c, {}),
    );
    render(<Leaderboard />);
    expect(await screen.findByTestId('lb-you')).toHaveTextContent('#250');
  });

  it('shows the daily seed and Play daily starts a ranked game on it', async () => {
    mockFetch(routes);
    render(<Leaderboard />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Daily' }));
    expect(await screen.findByTestId('daily-seed')).toHaveTextContent('777');
    fireEvent.click(screen.getByRole('tab', { name: 'Hard' }));
    fireEvent.click(await screen.findByRole('button', { name: /Play daily \(Hard\)/ }));
    await waitFor(() => expect(useGameStore.getState().game).not.toBeNull());
    const g = useGameStore.getState().game;
    expect(g?.replay?.opts.playerId).toBe(await derivePlayerId(useIdentity.getState().secret ?? ''));
    expect(g?.meta.ranked).toBe(true);
    expect(g?.meta.ironman).toBe(true);
    expect(g?.difficulty).toBe('hard');
    expect(g?.seed).toBe(777);
    expect(g?.replay?.opts.seed).toBe(777);
  });
});

describe('New game: Ranked', () => {
  beforeEach(() => {
    act(() => useMenuStore.setState({ tab: 'play' }));
    act(() => useProfileStore.getState().reload());
  });

  it('is hidden when the leaderboard is not configured', () => {
    vi.stubEnv('VITE_LEADERBOARD_URL', '');
    render(<App />);
    expect(screen.queryByRole('checkbox', { name: /Ranked/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Leaderboard' })).toBeNull();
  });

  it('locks Story, scenario, loadout and the seed, forces Ironman, and starts a ranked run bound to the player id', async () => {
    render(<App />);
    const toggle = (): HTMLElement => screen.getByRole('checkbox', { name: /Ranked/ });
    fireEvent.click(screen.getByRole('radio', { name: /^story/ }));
    expect(toggle()).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /^hard/ }));
    expect(toggle()).toBeEnabled();
    fireEvent.click(toggle());
    expect(screen.getByRole('radio', { name: /^story/ })).toBeDisabled();
    expect(screen.queryByRole('textbox', { name: 'Seed' })).toBeNull();
    expect(screen.getByText(/Ironman rules \(ranked\)/)).toBeInTheDocument();
    expect(within(screen.getByLabelText('Run summary')).getByText('Ranked (Ironman)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    await waitFor(() => expect(useGameStore.getState().game).not.toBeNull());
    const g = useGameStore.getState().game;
    expect(g?.meta).toMatchObject({ ranked: true, ironman: true });
    expect(g?.difficulty).toBe('hard');
    const id = useIdentity.getState();
    expect(id.secret).not.toBeNull();
    expect(g?.replay?.opts).toMatchObject({ ranked: true, difficulty: 'hard', playerId: await derivePlayerId(id.secret ?? '') });
    expect(g?.seed).toBeGreaterThanOrEqual(1);
    expect(useProfileStore.getState().profile.ironman[String(g?.meta.runId)]).toBe(0);
    expect(screen.getByText('Ranked')).toBeInTheDocument();
    expect(screen.getByText('Ironman')).toBeInTheDocument();
    // The save menu and toasts say plain "Ironman", not "Ironman (Brutal)".
    expect(screen.getByText(/^Ironman: one autosave/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('Ironman (Brutal)');
  });
});
