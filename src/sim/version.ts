// The game's release version (package.json), stamped into replay logs (informational; seasons use the rules hash).
// The import attribute keeps this loadable by plain Node ESM (Playwright specs and tools import the sim directly).
import pkg from '../../package.json' with { type: 'json' };

export const GAME_VERSION: string = pkg.version;
