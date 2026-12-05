// Player identity (docs/specs/leaderboard.md §7), shared by the server and the client (src/ui/leaderboard/identity.ts).
// Dependency-free: only Web Crypto, TextEncoder and btoa, which browsers, Workers and Node >= 20 all provide.
//
// playerId = base64url(SHA-256(playerSecret)[0..16]), 22 characters. No server key is involved, so the client can
// compute its own id and bind a ranked run to it (`opts.playerId`); the server derives the id from the secret it
// receives and rejects a log bound to a different id (`player_mismatch`). Knowing an id does not reveal the secret.

/** A player secret: 32 random bytes as 43 base64url characters. */
export const PLAYER_SECRET_RE = /^[A-Za-z0-9_-]{43}$/;
/** A public player id: 16 bytes as 22 base64url characters. */
export const PLAYER_ID_RE = /^[A-Za-z0-9_-]{22}$/;

export function base64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** playerId = base64url(SHA-256(secret)[0..16]). */
export async function derivePlayerId(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return base64url(new Uint8Array(digest).subarray(0, 16));
}
