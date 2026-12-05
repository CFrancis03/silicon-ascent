// Anonymous player identity (docs/specs/leaderboard.md §7): a 32-byte secret generated on first opt-in and kept in
// localStorage, a public id derived from it, and a display name. No account, no email, no personal data.
import { create } from 'zustand';
import { readJson, writeJson } from '../localSettings';
import { checkName } from './names';
import type { NameCheck } from './names';

export const PLAYER_STORAGE_KEY = 'silicon-ascent:player';

interface Stored {
  secret?: string;
  name?: string;
}

export function base64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A fresh secret: 32 random bytes as 43 base64url characters. */
export function newSecret(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export const isSecret = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v);

/** playerId = base64url(SHA-256(secret)[0..16]): 22 characters. The server derives the same id. */
export async function derivePlayerId(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return base64url(new Uint8Array(digest).subarray(0, 16));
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
