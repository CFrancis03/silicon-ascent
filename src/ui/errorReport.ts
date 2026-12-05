import { GAME_VERSION } from '../sim/version';

/**
 * The text copied by "Copy error report": error, component stack, version, user agent and current screen.
 * Deliberately never includes save data, the game state or the leaderboard player secret.
 */
export function buildErrorReport(error: Error, componentStack: string | null, screen: string, inGame: boolean): string {
  return [
    'Silicon Ascent error report',
    `Version: ${GAME_VERSION}`,
    `Screen: ${inGame ? screen : 'start menu'}`,
    `User agent: ${typeof navigator === 'undefined' ? 'unknown' : navigator.userAgent}`,
    '',
    `Error: ${error.name}: ${error.message}`,
    error.stack ?? '(no stack)',
    '',
    `Component stack:${componentStack ?? ' (none)'}`,
  ].join('\n');
}
