// Anonymous player identity (docs/specs/leaderboard.md §7): a 32-byte secret generated on first opt-in and kept in
// localStorage, a public id derived from it, and a display name. No account, no email, no personal data.
import { create } from 'zustand';
import { PLAYER_SECRET_RE, base64url, derivePlayerId } from '../../../server/src/identity';
import { readJson, writeJson } from '../localSettings';
import { checkName } from './names';
import type { NameCheck } from './names';

export const PLAYER_STORAGE_KEY = 'silicon-ascent:player';

interface Stored {
  secret?: string;
  name?: string;
}

// The id derivation is shared with the server (server/src/identity.ts), so both always agree.
export { base64url, derivePlayerId };

/** A fresh secret: 32 random bytes as 43 base64url characters. */
export function newSecret(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export const isSecret = (v: unknown): v is string => typeof v === 'string' && PLAYER_SECRET_RE.test(v);

/**
 * The player id of this browser's identity, creating the secret on first use. A ranked run records it in
 * `opts.playerId` (leaderboard.md §7), and the server only accepts the run from the same identity.
 */
export async function ensurePlayerId(): Promise<string> {
  return derivePlayerId(await useIdentity.getState().ensureSecret());
}

interface IdentityStore {
  secret: string | null;
  name: string;
  playerId: string | null;
  /** Sets the display name when valid (stored normalised); returns the check. */
  setName: (raw: string) => NameCheck;
  /** The secret, created and stored on first use; also derives the player id. */
  ensureSecret: () => Promise<string>;
  /** Derives the player id of an existing secret (no secret is created). */
  refreshId: () => Promise<void>;
  exportJson: () => string | null;
  /** Returns an error message, or null when the identity was imported. */
  importJson: (text: string) => string | null;
}

export const useIdentity = create<IdentityStore>((set, get) => {
  const persist = (): void => {
    const { secret, name } = get();
    writeJson(PLAYER_STORAGE_KEY, { ...(secret ? { secret } : {}), name });
  };
  const start = readJson<Stored>(PLAYER_STORAGE_KEY, {});
  return {
    secret: isSecret(start.secret) ? start.secret : null,
    name: typeof start.name === 'string' ? start.name : '',
    playerId: null,
    setName: (raw) => {
      const c = checkName(raw);
      if (c.ok) {
        set({ name: c.name });
        persist();
      }
      return c;
    },
    ensureSecret: async () => {
      let secret = get().secret;
      if (secret === null) {
        secret = newSecret();
        set({ secret });
        persist();
      }
      if (get().playerId === null) set({ playerId: await derivePlayerId(secret) });
      return secret;
    },
    refreshId: async () => {
      const { secret } = get();
      if (secret !== null && get().playerId === null) set({ playerId: await derivePlayerId(secret) });
    },
    exportJson: () => {
      const { secret, name } = get();
      return secret === null ? null : JSON.stringify({ kind: 'silicon-ascent-player', secret, name }, null, 2);
    },
    importJson: (text) => {
      let v: unknown;
      try {
        v = JSON.parse(text);
      } catch {
        return 'That file is not valid JSON.';
      }
      const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
      const secret = o['secret'];
      if (o['kind'] !== 'silicon-ascent-player' || !isSecret(secret)) return 'That is not a Silicon Ascent identity file.';
      const nm = typeof o['name'] === 'string' ? checkName(o['name']) : null;
      set({ secret, playerId: null, name: nm?.ok ? nm.name : get().name });
      persist();
      void get().refreshId();
      return null;
    },
  };
});
