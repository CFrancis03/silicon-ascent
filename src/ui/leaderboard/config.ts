// Leaderboard configuration. The server base URL comes from the Vite env var VITE_LEADERBOARD_URL; without it
// the leaderboard UI is hidden or says "Leaderboard not configured", and the game works fully offline.

/** Base URL without a trailing slash, or null when the leaderboard is not configured. */
export function leaderboardBaseUrl(): string | null {
  const raw: unknown = import.meta.env['VITE_LEADERBOARD_URL'];
  if (typeof raw !== 'string') return null;
  const url = raw.trim().replace(/\/+$/, '');
  return url === '' ? null : url;
}

export const leaderboardConfigured = (): boolean => leaderboardBaseUrl() !== null;

export const NOT_CONFIGURED = 'Leaderboard not configured';
